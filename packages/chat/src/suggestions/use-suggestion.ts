import { useEffect, useState } from "react"
import {
  isAction,
  type Action,
  type Suggestion,
} from "@workspace/protocol/suggestion"
import { log, warn } from "../log"
import { setProgress, type Check } from "./progress"

/** Ask when someone stops writing for a moment, and not for every letter. */
const PAUSE_MS = 600
/** Shorter texts, such as "ok", say too little. */
export const MIN_TEXT = 8

/**
 * The action that fits the text, if there is one. Without a `url`, nothing is ever
 * sent. When the server is slow or down, there is no suggestion, and nothing else
 * changes.
 */
export function useSuggestion(url: string | undefined, draft: string) {
  const [action, setAction] = useState<Action>()
  const text = draft.trim()

  useEffect(() => {
    if (!url || text.length < MIN_TEXT) {
      setProgress(text ? "too short" : "empty")
      return setAction(undefined)
    }
    setProgress("writing")
    const controller = new AbortController()
    const { signal } = controller
    const timer = setTimeout(async () => {
      setProgress("asking")
      const check = await ask(url, text, signal)
      if (signal.aborted) return
      setAction(check.answer?.action)
      setProgress("done", check)
      if (check.answer)
        log("jev", check.answer.action ?? "nothing to suggest", check)
      else warn("jev", check.error, check)
    }, PAUSE_MS)
    // The text changed, so an answer to the old one is no longer welcome.
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [url, text])

  return action
}

const ERRORS: Record<number, string> = {
  429: "Too many questions this minute",
  502: "Jev didn't answer the server",
  503: "The server has no key for Jev",
}

async function ask(
  url: string,
  text: string,
  signal: AbortSignal
): Promise<Check> {
  const start = performance.now()
  const ms = () => Math.round(performance.now() - start)
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal,
    })
    if (!response.ok) {
      const { status } = response
      const error = ERRORS[status] ?? `The server answered ${status}`
      return { text, ms: ms(), error }
    }
    const answer: Suggestion = await response.json()
    // After an update, the server can know more than a tab that is still open.
    if (answer.action && !isAction(answer.action)) {
      const error = "The server sent a suggestion this chat doesn't know"
      return { text, ms: ms(), error }
    }
    return { text, ms: ms(), answer }
  } catch {
    return { text, ms: ms(), error: "The server didn't answer" }
  }
}
