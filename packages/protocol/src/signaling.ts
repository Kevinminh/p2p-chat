import type { Join, Peer, Welcome } from "./room.ts"

/**
 * What a browser and the signaling server say to each other, as JSON over a
 * WebSocket. Chat messages are not part of this: they never reach the server.
 */
export type ToServer =
  | Join
  | { type: "signal"; to: string; data: Signal }
  /** For a demo: act as if the server is down for everyone, or stop that. */
  | { type: "outage"; isOn: boolean }

/** The WebSocket close code that says that an outage is only a demo. */
export const DEMO_OUTAGE = 4000

export type FromServer =
  | Welcome
  | { type: "signal"; from: Peer; data: Signal }
  /** Your signal could not be delivered, because this person is not here. */
  | { type: "gone"; id: string }
  /** Someone joined or left. This is everyone else who is in the room now. */
  | { type: "members"; peers: Peer[] }

/**
 * WebRTC setup data. The server passes it on without looking inside. `call` is
 * the id of the offer that it belongs to, so that data from an earlier attempt
 * can't end up in a newer one.
 */
export type Signal = { call: string } & (
  | { description: RTCSessionDescriptionInit }
  | { candidate: RTCIceCandidateInit }
)

/** Anyone can connect to the server, so check a message before using it. */
export function parseToServer(raw: string): ToServer | undefined {
  try {
    const message = JSON.parse(raw)
    const isJoin =
      message?.type === "join" &&
      typeof message.room === "string" &&
      typeof message.peer?.id === "string" &&
      typeof message.peer?.name === "string"
    const isSignal =
      message?.type === "signal" && typeof message.to === "string"
    const isOutage =
      message?.type === "outage" && typeof message.isOn === "boolean"
    if (isJoin || isSignal || isOutage) return message
  } catch {
    // Not JSON.
  }
}
