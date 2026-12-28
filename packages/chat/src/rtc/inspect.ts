import type { Peer } from "@workspace/protocol/room"
import type { History } from "./attempts"
import type { TurnState } from "./turn-test"

/** The connection to one person, for the dev panel. */
export type LinkInfo = {
  peer: Peer
  weCalled: boolean
  connection: RTCPeerConnectionState
  ice: RTCIceConnectionState
  channel: RTCDataChannelState
  /** Bytes that the app has sent, but SCTP hasn't passed on yet. */
  waitingBytes?: number
  /** Resends what gets lost and keeps the order. Exists once we have an offer. */
  sctp?: { state: RTCSctpTransportState; maxMessageSize: number }
  /** Encrypts everything that SCTP sends. */
  dtls?: RTCDtlsTransportState
} & LinkStats

/** What the browser has measured. Empty until there is a connection. */
export type LinkStats = {
  /** How the data travels. No addresses, because people share their screens. */
  /** `protocol` is ours: to the other person, or to our TURN server. */
  path?: { local: string; remote: string; protocol: string }
  roundTripMs?: number
  messagesSent?: number
  messagesReceived?: number
  bytesSent?: number
  bytesReceived?: number
  /** Everything on the network, so also what the layers in between add. */
  packets?: {
    sent?: number
    received?: number
    bytesSent?: number
    bytesReceived?: number
  }
  /** How it is encrypted. No fingerprints, because they identify a browser. */
  encryption?: {
    /** Four hex digits, such as "FEFD". */
    version?: string
    cipher?: string
    /** The client starts the handshake. */
    role?: string
  }
}

export type RoomInfo = {
  server: {
    url: string
    state: "connecting" | "open" | "closed"
    /** Can we use a TURN server when there is no direct path? */
    turn: TurnState
    /** Is there one for behind a strict firewall? This is not tested. */
    hasTurn443: boolean
  }
  /**
   * Everyone else in the room, as the signaling server last said. Some may have no
   * link, because their connection failed.
   */
  members: Peer[]
  links: LinkInfo[]
  /** Every attempt to connect to someone, also when there is no link now. */
  histories: History[]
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
    waitingBytes: channel.bufferedAmount,
    sctp: pc.sctp
      ? { state: pc.sctp.state, maxMessageSize: pc.sctp.maxMessageSize }
      : undefined,
    dtls: pc.sctp?.transport.state,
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
    // Firefox before version 153 has no transport, and marks the pair itself.
    stats.find((stat) => stat.type === "candidate-pair" && stat.selected)
  const local = byId(pair?.localCandidateId)
  const remote = byId(pair?.remoteCandidateId)
  const channel = stats.find((stat) => stat.type === "data-channel")

  return {
    path: local &&
      remote && {
        local: local.candidateType,
        remote: remote.candidateType,
        protocol: local.relayProtocol ?? local.protocol,
      },
    roundTripMs:
      pair?.currentRoundTripTime === undefined
        ? undefined
        : pair.currentRoundTripTime * 1000,
    messagesSent: channel?.messagesSent,
    messagesReceived: channel?.messagesReceived,
    bytesSent: channel?.bytesSent,
    bytesReceived: channel?.bytesReceived,
    // Safari counts the bytes, but not the packets.
    packets: (transport ?? pair) && {
      sent: transport?.packetsSent ?? pair?.packetsSent,
      received: transport?.packetsReceived ?? pair?.packetsReceived,
      bytesSent: transport?.bytesSent ?? pair?.bytesSent,
      bytesReceived: transport?.bytesReceived ?? pair?.bytesReceived,
    },
    encryption: transport?.dtlsCipher && {
      version: transport.tlsVersion,
      cipher: transport.dtlsCipher,
      role: transport.dtlsRole,
    },
  }
}
