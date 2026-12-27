import type { Peer } from "@workspace/protocol/room"
import type {
  FromServer,
  Signal,
  ToServer,
} from "@workspace/protocol/signaling"

type RoomOptions = {
  roomName: string
  me: Peer
  onOnline: (online: boolean) => void
  /** The channel to this person is open. Were they in the room before us? */
  onJoin: (peer: Peer, wasHereFirst: boolean) => void
  onLeave: (peer: Peer) => void
  onData: (peer: Peer, data: string) => void
}
export type Room = {
  /** To one person, or to everyone. */
  send: (data: string, to?: string) => void
  leave: () => void
}
export type JoinRoom = (options: RoomOptions) => Room

/** Our direct connection to one other person. */
type Link = {
  peer: Peer
  pc: RTCPeerConnection
  channel: RTCDataChannel
  /** The newcomer calls. They also call again if the connection breaks. */
  weCalled: boolean
  /** Did the channel open, so that we told the app about this person? */
  joined: boolean
  /** Setup steps are async. This runs them one at a time, in order. */
  queue: Promise<void>
}

const RECONNECT_MS = 2000

/** STUN tells a browser its own public address. It never sees a message. */
const iceServers = [{ urls: "stun:stun.l.google.com:19302" }]

/**
 * Connects to everyone in a room, each with their own WebRTC connection.
 *
 * 1. We join on the signaling server, and hear who is already there.
 * 2. We send each of them an offer, and each sends back an answer.
 * 3. Both sides also send the addresses they can be reached on (candidates).
 * 4. The data channel opens. From here the server is no longer needed.
 */
export const joinRoom =
  (url: string): JoinRoom =>
  ({ roomName, me, onOnline, onJoin, onLeave, onData }) => {
    const links = new Map<string, Link>()
    let socket: WebSocket
    let retry: ReturnType<typeof setTimeout>

    function connectToServer() {
      socket = new WebSocket(url)
      socket.onopen = () => tell({ type: "join", room: roomName, peer: me })
      socket.onmessage = (event) => onServerMessage(JSON.parse(event.data))
      socket.onclose = () => {
        console.log("[signaling] no connection, trying again soon")
        onOnline(false)
        retry = setTimeout(connectToServer, RECONNECT_MS)
      }
    }

    function tell(message: ToServer) {
      if (socket.readyState === WebSocket.OPEN)
        socket.send(JSON.stringify(message))
    }

    function onServerMessage(message: FromServer) {
      if (message.type === "welcome") {
        onOnline(true)
        console.log(
          `[signaling] joined ${roomName}, others here: ${message.peers.length}`
        )
        for (const peer of message.peers) {
          // After a reconnect we may still have working connections.
          const state = links.get(peer.id)?.pc.connectionState
          if (state !== "connected") call(peer)
        }
        return
      }

      const { from, data } = message
      const isOffer = "description" in data && data.description.type === "offer"
      // An offer always starts a new connection.
      const link = isOffer ? open(from, false) : links.get(from.id)
      if (!link) return
      console.log(`[signaling] ${kindOf(data)} received from ${from.name}`)
      inOrder(link, () => receive(link, data))
    }

    /** The newcomer calls, so two people never call each other at once. */
    function call(peer: Peer) {
      const link = open(peer, true)
      inOrder(link, () => describe(link))
    }

    function open(peer: Peer, weCalled: boolean): Link {
      const old = links.get(peer.id)
      if (old) close(old)

      const pc = new RTCPeerConnection({ iceServers })
      // Both sides agree on channel 0, so neither has to announce it.
      const channel = pc.createDataChannel("chat", { negotiated: true, id: 0 })
      const link: Link = {
        peer,
        pc,
        channel,
        weCalled,
        joined: false,
        queue: Promise.resolve(),
      }
      links.set(peer.id, link)

      pc.onicecandidate = ({ candidate }) => {
        if (candidate) signal(peer, { candidate: candidate.toJSON() })
      }
      pc.onconnectionstatechange = () => {
        console.log(`[webrtc] ${peer.name}: ${pc.connectionState}`)
        if (pc.connectionState !== "failed") return
        close(link)
        if (weCalled) call(peer)
      }
      channel.onopen = () => {
        link.joined = true
        console.log(`[webrtc] ${peer.name}: data channel open`)
        onJoin(peer, weCalled)
      }
      channel.onmessage = (event) => onData(peer, String(event.data))
      channel.onclose = () => close(link)
      return link
    }

    async function receive(link: Link, data: Signal) {
      if ("candidate" in data) return link.pc.addIceCandidate(data.candidate)
      await link.pc.setRemoteDescription(data.description)
      if (data.description.type === "offer") await describe(link)
    }

    /** Makes an offer, or an answer if we have just received an offer. */
    async function describe({ pc, peer }: Link) {
      await pc.setLocalDescription()
      if (pc.localDescription)
        signal(peer, { description: pc.localDescription })
    }

    function signal(peer: Peer, data: Signal) {
      console.log(`[signaling] ${kindOf(data)} sent to ${peer.name}`)
      tell({ type: "signal", to: peer.id, data })
    }

    function inOrder(link: Link, step: () => Promise<void>) {
      link.queue = link.queue.then(step).catch((error) => {
        // Expected when the connection was closed or replaced during setup.
        console.warn(`Setup with ${link.peer.name}:`, error)
      })
    }

    function close(link: Link) {
      if (links.get(link.peer.id) !== link) return
      links.delete(link.peer.id)
      link.pc.close()
      if (link.joined) onLeave(link.peer)
    }

    function leave() {
      window.removeEventListener("pagehide", leave)
      clearTimeout(retry)
      socket.onclose = null
      socket.close()
      for (const { pc } of links.values()) pc.close()
      links.clear()
    }

    // Say goodbye when the tab closes, so others don't wait for a timeout.
    window.addEventListener("pagehide", leave)
    connectToServer()

    return {
      send(data, to) {
        for (const { peer, channel } of links.values())
          if (channel.readyState === "open" && (!to || to === peer.id))
            channel.send(data)
      },
      leave,
    }
  }

const kindOf = (data: Signal) =>
  "candidate" in data ? "ICE candidate" : data.description.type
