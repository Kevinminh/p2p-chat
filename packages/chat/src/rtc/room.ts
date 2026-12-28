import { log, warn } from "../log"
import { newId } from "../new-id"
import type { Peer } from "@workspace/protocol/room"
import {
  DEMO_OUTAGE,
  type FromServer,
  type Signal,
  type ToServer,
} from "@workspace/protocol/signaling"
import {
  addCandidate,
  addServerError,
  createHistories,
  end,
  reach,
  type Attempt,
  type EndReason,
} from "./attempts"
import { onPort443 } from "./firewall"
import { inspectLink, type RoomInfo } from "./inspect"
import { createTurnTest } from "./turn-test"
import { watchLayers } from "./watch-layers"

type RoomOptions = {
  roomName: string
  me: Peer
  /** Is there a connection to the server? If not, is that only a demo? */
  onOnline: (online: boolean, isDemoOutage: boolean) => void
  /** The channel to this person is open. Were they in the room before us? */
  onJoin: (peer: Peer, wasHereFirst: boolean) => void
  onLeave: (peer: Peer) => void
  onData: (peer: Peer, data: string) => void
}
export type Room = {
  /** To one person, or to everyone. */
  send: (data: string, to?: string) => void
  leave: () => void
  /** Another network can leave this out. The chat works without it. */
  demo?: DemoControls
}
/** What DEV mode uses, to look inside the connections and to break them. */
export type DemoControls = {
  /** Takes the signaling server down for everyone, or back up. */
  setOutage: (isOn: boolean) => void
  /** Cuts all connections of this tab, or makes them again. */
  setOffline: (isOn: boolean) => void
  /** Only the TURN server on port 443 can still be reached. */
  setFirewall: (isOn: boolean) => void
  /** How every connection is doing right now. */
  inspect: () => Promise<RoomInfo>
}
export type JoinRoom = (options: RoomOptions) => Room

/** Our direct connection to one other person. */
type Link = {
  peer: Peer
  pc: RTCPeerConnection
  channel: RTCDataChannel
  /** The id of this attempt. The other side uses the same one. */
  call: string
  /** What happened so far, for the dev panel. It outlives the link. */
  attempt: Attempt
  /** The newcomer calls. They also call again if the connection breaks. */
  weCalled: boolean
  /** Calls again if the channel doesn't open in time. */
  retry?: ReturnType<typeof setTimeout>
  /** Did the channel open, so that we told the app about this person? */
  joined: boolean
  /** Setup steps are async. This runs them one at a time, in order. */
  queue: Promise<void>
}

const RECONNECT_MS = 2000
/** The other person can disappear halfway, and then no answer ever comes. */
const CALL_AGAIN_MS = 10_000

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
    const histories = createHistories()
    let socket: WebSocket
    /** Helps to find a path. The signaling server sends it when we join. */
    let iceServers: RTCIceServer[] | undefined
    /** Who else is in the room, also when our connection to them failed. */
    let members: Peer[] = []
    const testTurn = createTurnTest()
    let isBehindFirewall = false
    let isOffline = false
    let retry: ReturnType<typeof setTimeout>

    function connectToServer() {
      socket = new WebSocket(url)
      socket.onopen = () => tell({ type: "join", room: roomName, peer: me })
      socket.onmessage = (event) => onServerMessage(JSON.parse(event.data))
      socket.onclose = ({ code }) => {
        const isDemo = code === DEMO_OUTAGE
        const reason = isDemo ? "demo outage" : "no connection"
        log("signaling", `${reason}, trying again soon`)
        onOnline(false, isDemo)
        retry = setTimeout(connectToServer, RECONNECT_MS)
      }
    }

    /** Uses its own connection, because during an outage we have no other. */
    function setOutage(isOn: boolean) {
      const message: ToServer = { type: "outage", isOn }
      const control = new WebSocket(url)
      control.onopen = () => {
        control.send(JSON.stringify(message))
        control.close()
      }
    }

    /** A page can't turn off the Wi-Fi, so this closes what goes through it. */
    function setOffline(isOn: boolean) {
      log("webrtc", isOn ? "this tab is offline" : "this tab is back")
      isOffline = isOn
      if (isOn) disconnect()
      else connectToServer()
    }

    function disconnect() {
      disconnectFromServer()
      onOnline(false, false)
      for (const link of links.values()) close(link, "offline")
    }

    /** The back button can show this page again as it was, but disconnected. */
    function onPageShow({ persisted }: PageTransitionEvent) {
      if (persisted && !isOffline) connectToServer()
    }

    /** A page can't block ports, so this only uses what would get through. */
    function setFirewall(isOn: boolean) {
      log("webrtc", isOn ? "strict firewall is on" : "strict firewall is off")
      isBehindFirewall = isOn
      // Connections keep their settings, so make new ones.
      for (const link of [...links.values()]) {
        close(link, "firewall")
        call(link.peer)
      }
    }

    function disconnectFromServer() {
      clearTimeout(retry)
      // The old socket may not report anything or reconnect anymore.
      socket.onmessage = socket.onclose = null
      socket.close()
    }

    function tell(message: ToServer) {
      if (socket.readyState === WebSocket.OPEN)
        socket.send(JSON.stringify(message))
    }

    function onServerMessage(message: FromServer) {
      if (message.type === "welcome") {
        iceServers = message.iceServers
        members = message.peers
        onOnline(true, false)
        log(
          "signaling",
          `joined ${roomName}, others here: ${message.peers.length}`
        )
        for (const peer of message.peers) {
          // After a reconnect we may still have working connections.
          const state = links.get(peer.id)?.pc.connectionState
          if (state !== "connected") call(peer)
        }
        return
      }

      if (message.type === "gone") {
        // They call us when they come back, so stop trying.
        const link = links.get(message.id)
        if (link && isWaiting(link)) close(link, "gone")
        return
      }

      if (message.type === "members") {
        members = message.peers
        return
      }

      const { from, data } = message
      const kind = kindOf(data)
      let link = links.get(from.id)
      if (kind === "offer") {
        // We called each other at the same moment. One of the two offers has to
        // win, and both sides pick the same one: from the lowest id.
        if (link && isWaiting(link) && me.id < from.id) {
          log("signaling", `offer from ${from.name} ignored, ours wins`)
          return
        }
        link = open(from, false, data.call)
      }
      // Something from an earlier attempt can still arrive. It is of no use now.
      if (link?.call !== data.call) return
      const current = link
      log("signaling", `${kind} received from ${from.name}`)
      inOrder(current, () => receive(current, data))
    }

    /** The newcomer calls everyone who is there. */
    function call(peer: Peer) {
      const link = open(peer, true, newId())
      inOrder(link, () => describe(link))
      link.retry = setTimeout(() => {
        log("webrtc", `${peer.name}: no connection yet, calling again`)
        close(link, "timeout")
        call(peer)
      }, CALL_AGAIN_MS)
    }

    function open(peer: Peer, weCalled: boolean, id: string): Link {
      const old = links.get(peer.id)
      if (old) close(old, "replaced")

      const pc = new RTCPeerConnection(
        isBehindFirewall
          ? {
              iceServers: onPort443(iceServers ?? []),
              iceTransportPolicy: "relay",
            }
          : { iceServers }
      )
      // Both sides agree on channel 0, so neither has to announce it.
      const channel = pc.createDataChannel("chat", { negotiated: true, id: 0 })
      const attempt = histories.start(peer, { weCalled, isBehindFirewall })
      const link: Link = {
        peer,
        pc,
        channel,
        call: id,
        attempt,
        weCalled,
        joined: false,
        queue: Promise.resolve(),
      }
      links.set(peer.id, link)

      pc.onicecandidate = ({ candidate }) => {
        if (!candidate) return
        addCandidate(attempt, "ourCandidate", candidate.candidate)
        signal(peer, { call: id, candidate: candidate.toJSON() })
      }
      pc.onicecandidateerror = (error) => addServerError(attempt, error)
      pc.onconnectionstatechange = () => {
        log("webrtc", `${peer.name}: ${pc.connectionState}`)
        if (pc.connectionState === "connected") reach(attempt, "connected")
        if (pc.connectionState !== "failed") return
        close(link, "failed")
        if (weCalled) call(peer)
      }
      channel.onopen = () => {
        link.joined = true
        reach(attempt, "open")
        clearTimeout(link.retry)
        log("webrtc", `${peer.name}: data channel open`)
        onJoin(peer, weCalled)
      }
      channel.onmessage = (event) => onData(peer, String(event.data))
      channel.onclose = () => close(link, "closed")
      return link
    }

    async function receive(link: Link, data: Signal) {
      const { attempt, pc } = link
      if ("candidate" in data) {
        addCandidate(attempt, "theirCandidate", data.candidate.candidate)
        return pc.addIceCandidate(data.candidate)
      }
      reach(attempt, data.description.type === "offer" ? "offer" : "answer")
      await pc.setRemoteDescription(data.description)
      if (data.description.type === "offer") await describe(link)
    }

    /** Makes an offer, or an answer if we have just received an offer. */
    async function describe({ pc, peer, call: id, attempt }: Link) {
      await pc.setLocalDescription()
      if (!pc.localDescription) return
      watchLayers(pc, peer.name)
      signal(peer, { call: id, description: pc.localDescription })
      reach(attempt, pc.localDescription.type === "offer" ? "offer" : "answer")
    }

    function signal(peer: Peer, data: Signal) {
      log("signaling", `${kindOf(data)} sent to ${peer.name}`)
      tell({ type: "signal", to: peer.id, data })
    }

    function inOrder(link: Link, step: () => Promise<void>) {
      link.queue = link.queue.then(step).catch((error) => {
        // Expected when the connection was closed or replaced during setup.
        warn("webrtc", `${link.peer.name}: setup stopped`, String(error))
        // One candidate that doesn't work is no reason for the whole to fail.
        const { attempt, pc } = link
        const isEssential = !pc.localDescription || !pc.remoteDescription
        if (isEssential && !attempt.ended && error instanceof Error)
          attempt.setupError ??= error.name
      })
    }

    function close(link: Link, reason: EndReason) {
      if (links.get(link.peer.id) !== link) return
      links.delete(link.peer.id)
      end(link.attempt, reason)
      clearTimeout(link.retry)
      link.pc.close()
      if (link.joined) onLeave(link.peer)
    }

    function leave() {
      window.removeEventListener("pagehide", disconnect)
      window.removeEventListener("pageshow", onPageShow)
      disconnectFromServer()
      for (const link of links.values()) {
        clearTimeout(link.retry)
        link.pc.close()
      }
      links.clear()
    }

    // Say goodbye when the tab closes, so others don't wait for a timeout.
    window.addEventListener("pagehide", disconnect)
    window.addEventListener("pageshow", onPageShow)
    connectToServer()

    return {
      send(data, to) {
        for (const { peer, channel } of links.values()) {
          if (channel.readyState !== "open" || (to && to !== peer.id)) continue
          try {
            channel.send(data)
          } catch (error) {
            // Such as a full queue. The others still have to get it.
            warn("webrtc", `${peer.name}: could not send`, String(error))
          }
        }
      },
      leave,
      demo: {
        setOutage,
        setOffline,
        setFirewall,
        async inspect() {
          const { OPEN, CONNECTING } = WebSocket
          const state =
            socket.readyState === OPEN
              ? "open"
              : socket.readyState === CONNECTING
                ? "connecting"
                : "closed"
          return {
            server: {
              url,
              state,
              // Offline, a test would still work, because this tab only pretends.
              turn:
                iceServers && !isOffline
                  ? testTurn(
                      isBehindFirewall ? onPort443(iceServers) : iceServers
                    )
                  : "unknown",
              hasTurn443: onPort443(iceServers ?? []).length > 0,
            },
            members,
            links: await Promise.all([...links.values()].map(inspectLink)),
            histories: histories.read(),
          }
        },
      },
    }
  }

/** We sent an offer, and there is no answer to it yet. */
const isWaiting = ({ weCalled, pc }: Link) => weCalled && !pc.remoteDescription

const kindOf = (data: Signal) =>
  "candidate" in data ? "ICE candidate" : data.description.type
