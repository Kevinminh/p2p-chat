import type { ChatEvent } from "@workspace/protocol/chat"

/**
 * Shows every chat event in the console of this browser. This is the only place
 * to see them, because messages don't pass through any server.
 */
export function logEvent(
  direction: "sent to" | "received from",
  who: string,
  event: ChatEvent | undefined
) {
  if (!event) return console.warn(`[data channel] ignored data from ${who}`)
  console.log(`[data channel] ${event.type} ${direction} ${who}`, event)
}
