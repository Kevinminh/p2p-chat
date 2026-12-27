import { useEffect, useState } from "react"
import { isAction, type Action } from "@workspace/protocol/suggestion"

/** Ask when someone stops writing for a moment, and not for every letter. */
const PAUSE_MS = 600
/** Shorter texts, such as "ok", say too little. */
const MIN_TEXT = 8

/**
 * The action that fits the text, if there is one. Without a `url`, nothing is ever
 * sent. When the server is slow or down, there is no suggestion, and nothing else
 * changes.
 */
export function useSuggestion(url: string | undefined, draft: string) {
  const [action, setAction] = useState<Action>()
  const text = draft.trim()

  useEffect(() => {
    if (!url || text.length < MIN_TEXT) return setAction(undefined)
    const controller = new AbortController()
    const { signal } = controller
    const timer = setTimeout(async () => {
      const answer = await ask(url, text, signal).catch(() => undefined)
      if (!signal.aborted) setAction(answer)
    }, PAUSE_MS)
    // The text changed, so an answer to the old one is no longer welcome.
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [url, text])

  return action
}

async function ask(url: string, text: string, signal: AbortSignal) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
    signal,
  })
  if (!response.ok) return undefined
  const { action } = await response.json()
  return isAction(action) ? action : undefined
}
