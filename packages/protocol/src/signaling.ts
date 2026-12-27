import type { Join, Peer, Welcome } from "./room.ts"

/**
 * What a browser and the signaling server say to each other, as JSON over a
 * WebSocket. Chat messages are not part of this: they never reach the server.
 */
export type ToServer = Join | { type: "signal"; to: string; data: Signal }
export type FromServer = Welcome | { type: "signal"; from: Peer; data: Signal }

/** WebRTC setup data. The server passes it on without looking inside. */
export type Signal =
  | { description: RTCSessionDescriptionInit }
  | { candidate: RTCIceCandidateInit }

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
    if (isJoin || isSignal) return message
  } catch {
    // Not JSON.
  }
}
