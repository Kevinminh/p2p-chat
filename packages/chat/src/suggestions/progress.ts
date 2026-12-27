import type { Suggestion } from "@workspace/protocol/suggestion"

/** One question to our server, and its answer or what went wrong. */
export type Check = { text: string; ms: number } & (
  | { answer: Suggestion; error?: undefined }
  | { answer?: undefined; error: string }
)

export type Step = "empty" | "too short" | "writing" | "asking" | "done"

/** Where the check of the current draft is, and the last one that finished. */
export type Progress = { step: Step; last?: Check }

let progress: Progress = { step: "empty" }
const listeners = new Set<() => void>()

/** Only for the dev panel. The chat itself doesn't read it. */
export const getProgress = () => progress
export function subscribeToProgress(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** The last check stays on screen until the next one is done. */
export function setProgress(step: Step, last = progress.last) {
  progress = { step, last }
  for (const listener of listeners) listener()
}
