import { DEMO_OUTAGE } from "@workspace/protocol/signaling"
import type { WebSocketServer } from "ws"
import type { Log } from "./log.ts"

/** Anyone can start an outage, so it always ends by itself. */
const OUTAGE_MS = 2 * 60 * 1000

/**
 * A demo of the server going down. The process keeps running, so that it can come
 * back, but it closes every connection and serves nobody until the outage is over.
 */
export function createOutage(server: WebSocketServer, log: Log) {
  let timer: ReturnType<typeof setTimeout> | undefined

  function end() {
    if (!timer) return
    clearTimeout(timer)
    timer = undefined
    log("[signaling] demo outage is over")
  }

  function start() {
    // Starting it again doesn't make it longer.
    if (timer) return
    timer = setTimeout(end, OUTAGE_MS)
    log("[signaling] demo outage: everyone is refused for two minutes")
    for (const client of server.clients) client.close(DEMO_OUTAGE)
  }

  return {
    isOn: () => timer !== undefined,
    set: (isOn: boolean) => (isOn ? start() : end()),
  }
}
