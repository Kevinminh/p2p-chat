import type { Peer } from "@workspace/protocol/room"

/** The connection to one person, for the dev panel. */
export type LinkInfo = {
  peer: Peer
  weCalled: boolean
  connection: RTCPeerConnectionState
  ice: RTCIceConnectionState
  channel: RTCDataChannelState
} & LinkStats

/** What the browser has measured. Empty until there is a connection. */
export type LinkStats = {
  /** How the data travels. No addresses, because people share their screens. */
  path?: { local: string; remote: string; protocol: string }
  roundTripMs?: number
  messagesSent?: number
  messagesReceived?: number
  bytesSent?: number
  bytesReceived?: number
}

export type RoomInfo = {
  server: {
    url: string
    state: "connecting" | "open" | "closed"
    /** Can we use a TURN server when there is no direct path? */
    hasTurn: boolean
  }
  links: LinkInfo[]
}

type Inspected = {
  peer: Peer
  weCalled: boolean
  pc: RTCPeerConnection
  channel: RTCDataChannel
}

export async function inspectLink(link: Inspected): Promise<LinkInfo> {
  const { peer, weCalled, pc, channel } = link
  const stats = readStats([...(await pc.getStats()).values()])
  return {
    peer,
    weCalled,
    connection: pc.connectionState,
    ice: pc.iceConnectionState,
    channel: channel.readyState,
    ...stats,
  }
}

/** `RTCStatsReport` has no types for its values. */
type Stat = Record<string, any>

export function readStats(stats: Stat[]): LinkStats {
  const byId = (id: unknown) => stats.find((stat) => stat.id === id)
  const transport = stats.find((stat) => stat.type === "transport")
  const pair =
    byId(transport?.selectedCandidatePairId) ??
    // Firefox marks the pair itself.
    stats.find((stat) => stat.type === "candidate-pair" && stat.selected)
  const local = byId(pair?.localCandidateId)
  const remote = byId(pair?.remoteCandidateId)
  const channel = stats.find((stat) => stat.type === "data-channel")

  return {
    path: local &&
      remote && {
        local: local.candidateType,
        remote: remote.candidateType,
        protocol: local.protocol,
      },
    roundTripMs:
      pair?.currentRoundTripTime === undefined
        ? undefined
        : pair.currentRoundTripTime * 1000,
    messagesSent: channel?.messagesSent,
    messagesReceived: channel?.messagesReceived,
    bytesSent: channel?.bytesSent,
    bytesReceived: channel?.bytesReceived,
  }
}
