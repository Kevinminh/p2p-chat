import type { Peer } from "@workspace/protocol/room"
import type { JoinRoom } from "../rtc/room"
import { newId } from "../new-id"
import { logEvent } from "./log"
import {
  decode,
  encode,
  MAX_TEXT,
  type ChatEvent,
} from "@workspace/protocol/chat"
import {
  addNotice,
  applyEvent,
  emptyChat,
  receiptFor,
  type ChatState,
} from "./state"

export type ChatSnapshot = ChatState & {
  /** Is there a connection to the signaling server? */
  online: boolean
  /** Is the signaling server down for a demo? */
  isDemoOutage: boolean
  /** Did DEV mode cut all connections of this tab? */
  isOffline: boolean
  /** Does DEV mode act as if there is a strict firewall? */
  isBehindFirewall: boolean
  /** The people we have an open channel to. We are not in this list. */
  others: Peer[]
  /** The others who are writing something right now. */
  typing: Peer[]
}
export type Chat = ReturnType<typeof createChat>

/** Keeps one part of the history below the size limit of a data channel. */
const HISTORY_PART = 20

/** Say that you are typing at most this often. */
const TYPING_EVERY_MS = 2000
/** Someone who is silent for this long has stopped typing. */
const TYPING_ENDS_MS = 4000

/**
 * One person in one room: ties the chat rules to the connections. It gets
 * `joinRoom` as an argument, so the tests can use a network without WebRTC.
 */
export function createChat(name: string, roomName: string, joinRoom: JoinRoom) {
  const me: Peer = { id: newId(), name }
  const listeners = new Set<() => void>()
  /** People who left. With the same id again, they only lost the connection. */
  const gone = new Set<string>()
  let snapshot: ChatSnapshot = {
    ...emptyChat,
    online: false,
    isDemoOutage: false,
    isOffline: false,
    isBehindFirewall: false,
    others: [],
    typing: [],
  }

  const update = (change: Partial<ChatSnapshot>) => {
    snapshot = { ...snapshot, ...change }
    for (const listener of listeners) listener()
  }
  const notice = (text: string) =>
    update(addNotice(snapshot, { id: newId(), text, at: Date.now() }))

  const room = joinRoom({
    roomName,
    me,
    onOnline: (online, isDemoOutage) => update({ online, isDemoOutage }),
    onJoin: (peer, wasHereFirst) => {
      sendHistory(peer)
      update({ others: [...snapshot.others, peer] })
      if (gone.delete(peer.id)) notice(`${peer.name} is back`)
      else if (!wasHereFirst) notice(`${peer.name} joined`)
    },
    onLeave: (peer) => {
      stopTyping(peer)
      update({ others: snapshot.others.filter((p) => p.id !== peer.id) })
      gone.add(peer.id)
      notice(`${peer.name} left`)
    },
    onData: (peer, data) => {
      const event = decode(data)
      logEvent("received from", peer.name, event)
      if (!event) return
      if (event.type === "typing") return startTyping(peer)
      if (event.type === "message") stopTyping(peer)
      update(applyEvent(snapshot, peer, event))

      const received = receiptFor(snapshot, peer, event)
      if (received.length > 0)
        sendTo(peer, { type: "receipt", messages: received })
    },
  })

  /** Your own events follow the same rules as everyone else's. */
  const publish = (event: Parameters<typeof applyEvent>[2]) => {
    update(applyEvent(snapshot, me, event))
    broadcast(event)
  }
  const broadcast = (event: ChatEvent) => {
    logEvent("sent to", "everyone", event)
    room.send(encode(event))
  }

  const sendTo = (peer: Peer, event: ChatEvent) => {
    logEvent("sent to", peer.name, event)
    room.send(encode(event), peer.id)
  }

  const typingTimers = new Map<string, ReturnType<typeof setTimeout>>()
  let lastTyping = 0

  function startTyping(peer: Peer) {
    clearTimeout(typingTimers.get(peer.id))
    const timer = setTimeout(() => stopTyping(peer), TYPING_ENDS_MS)
    typingTimers.set(peer.id, timer)
    if (!snapshot.typing.some((p) => p.id === peer.id))
      update({ typing: [...snapshot.typing, peer] })
  }
  function stopTyping(peer: Peer) {
    clearTimeout(typingTimers.get(peer.id))
    if (typingTimers.delete(peer.id))
      update({ typing: snapshot.typing.filter((p) => p.id !== peer.id) })
  }

  const sendHistory = (peer: Peer) => {
    const messages = Object.values(snapshot.messages)
    for (let i = 0; i < messages.length; i += HISTORY_PART) {
      const part = messages.slice(i, i + HISTORY_PART)
      sendTo(peer, { type: "history", messages: part })
    }
  }

  return {
    me,
    roomName,
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    send(input: string) {
      const text = clean(input)
      if (!text) return
      lastTyping = 0
      const clock = snapshot.clock + 1
      publish({ type: "message", id: newId(), text, clock, sentAt: Date.now() })
    },
    edit(id: string, input: string) {
      const text = clean(input)
      const current = snapshot.messages[id]
      if (!text || text === current.text) return
      publish({ type: "edit", id, text, rev: current.rev + 1 })
    },
    remove: (id: string) => publish({ type: "delete", id }),
    /** Call it on every change of the text. It only sends now and then. */
    typing() {
      if (Date.now() - lastTyping < TYPING_EVERY_MS) return
      lastTyping = Date.now()
      broadcast({ type: "typing" })
    },
    /** The state of every connection, for the dev panel. */
    inspect: room.inspect,
    /** Takes the signaling server down for everyone, or back up. */
    setOutage: room.setOutage,
    /** As if this tab loses its network. You keep your id and the messages. */
    setOffline(isOffline: boolean) {
      if (isOffline === snapshot.isOffline) return
      update({ isOffline })
      room.setOffline(isOffline)
    },
    setFirewall(isBehindFirewall: boolean) {
      if (isBehindFirewall === snapshot.isBehindFirewall) return
      update({ isBehindFirewall })
      room.setFirewall(isBehindFirewall)
    },
    leave() {
      for (const timer of typingTimers.values()) clearTimeout(timer)
      room.leave()
    },
  }
}

const clean = (input: string) => input.trim().slice(0, MAX_TEXT)
