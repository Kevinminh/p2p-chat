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
  // Every few seconds, so they would push the rest out of the log.
  if (event.type === "compare" || event.type === "fingerprint") return
  log(
    "data channel",
    `${event.type} ${direction} ${who}`,
    withoutPictures(event)
  )
}

/** A picture is a very long text that nobody can read. */
const withoutPictures = (event: ChatEvent) =>
  JSON.parse(JSON.stringify(event), (key, value) =>
    key === "src" ? `(a picture, ${Math.round(value.length / 1000)} kB)` : value
  )
