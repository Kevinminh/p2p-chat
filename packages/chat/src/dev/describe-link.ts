import type { LinkInfo } from "../rtc/inspect"
import { describeBytes } from "../rtc/describe-layers"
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

/** Such as "3 events, 1.2 kB". Leaves out what the browser doesn't count. */
export function describeTraffic(unit: string, count?: number, bytes?: number) {
  const parts = [
    count !== undefined && `${count} ${count === 1 ? unit : `${unit}s`}`,
    bytes !== undefined && describeBytes(bytes),
  ].filter(Boolean)
  return parts.length > 0 ? parts.join(", ") : undefined
}
