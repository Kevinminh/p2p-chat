import type { LinkInfo } from "../rtc/inspect"
import type { Tone } from "./state-label"

type State = { tone: Tone; text: string }

/** Can we talk to this person? The channel opens last, so both have to be ready. */
export function describeState({ connection, channel }: LinkInfo): State {
  if (connection === "connected" && channel === "open")
    return { tone: "good", text: "Connected" }
  if (["disconnected", "failed", "closed"].includes(connection))
    return { tone: "bad", text: "Connection lost" }
  return { tone: "waiting", text: "Connecting" }
}

/** One side with a relay is enough to send everything through the TURN server. */
export const isRelayed = ({ path }: LinkInfo) =>
  path?.local === "relay" || path?.remote === "relay"

/** The kind of ICE candidate. The address itself stays hidden. */
export function describeCandidate(type?: string) {
  const meaning: Record<string, string | undefined> = {
    host: "Own network",
    srflx: "Public, from STUN",
    prflx: "Found while connecting",
    relay: "TURN server",
  }
  return type && `${meaning[type] ?? "Unknown"} (${type})`
}

export function describeTraffic(events?: number, bytes?: number) {
  if (events === undefined || bytes === undefined) return
  const size = bytes < 1000 ? `${bytes} B` : `${(bytes / 1000).toFixed(1)} kB`
  return `${events} ${events === 1 ? "event" : "events"}, ${size}`
}
