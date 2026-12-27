import type { ChatEvent } from "@workspace/protocol/chat"
import { log, warn } from "../log"

/**
 * Logs every chat event. This is the only place to see them, because messages
 * don't pass through any server.
 */
export function logEvent(
  direction: "sent to" | "received from",
  who: string,
  event: ChatEvent | undefined
) {
  if (!event) return warn("data channel", `ignored data from ${who}`)
  log("data channel", `${event.type} ${direction} ${who}`, event)
}
