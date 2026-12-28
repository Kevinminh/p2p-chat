import type { Peer } from "@workspace/protocol/room"
import { previewSchema, type Preview } from "@workspace/protocol/link-preview"
import type { JoinRoom } from "../rtc/room"
import { warn } from "../log"
import { newId } from "../new-id"
import { firstLink } from "./links"
import { fingerprint } from "./fingerprint"
import { logEvent } from "./log"
import { createSyncCheck } from "./sync-check"
import {
  decode,
  encode,
  MAX_TEXT,
  type ChatEvent,
  type Message,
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
  /** Did the server ever let us in? Until then, we are a newcomer. */
  hasJoined: boolean
  /** Did the last attempt to reach the server fail? */
  isUnreachable: boolean
  /** Is the signaling server down for a demo? */
  isDemoOutage: boolean
  /** Did DEV mode cut all connections of this tab? */
  isOffline: boolean
  /** Does DEV mode act as if there is a strict firewall? */
  isBehindFirewall: boolean
  /** The people we have an open channel to. We are not in this list. */
  others: Peer[]
  /** Who each of the others is connected to, as they say themselves: ids. */
  connectedTo: Record<string, string[] | undefined>
  /** The others who are writing something right now. */
  typing: Peer[]
}
export type Chat = ReturnType<typeof createChat>

/** In bytes. Chrome refuses to send more than 256 kB at once. */
const HISTORY_PART = 100_000
const bytes = new TextEncoder()

/** Say that you are typing at most this often. */
const TYPING_EVERY_MS = 2000
/** Someone who is silent for this long has stopped typing. */
const TYPING_ENDS_MS = 4000

/**
 * One person in one room: ties the chat rules to the connections. It gets
 * `joinRoom` as an argument, so the tests can use a network without WebRTC. Without
 * `getPreview`, links have no preview.
 */
export function createChat(
  name: string,
  roomName: string,
  joinRoom: JoinRoom,
  getPreview?: (url: string) => Promise<Preview | undefined>
) {
  const me: Peer = { id: newId(), name }
  const listeners = new Set<() => void>()
  /** People who left. With the same id again, they only lost the connection. */
  const gone = new Set<string>()
  let snapshot: ChatSnapshot = {
    ...emptyChat,
    online: false,
    hasJoined: false,
    isUnreachable: false,
    isDemoOutage: false,
    isOffline: false,
    isBehindFirewall: false,
    others: [],
    connectedTo: {},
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
    onOnline: (online, isDemoOutage) =>
      update({
        online,
        hasJoined: snapshot.hasJoined || online,
        isUnreachable: !online,
        isDemoOutage,
      }),
    onJoin: (peer, wasHereFirst) => {
      sendHistory(peer)
      update({ others: [...snapshot.others, peer] })
      sendConnected()
      if (gone.delete(peer.id)) notice(`${peer.name} is back`)
      else if (!wasHereFirst) notice(`${peer.name} joined`)
    },
    onLeave: (peer) => {
      stopTyping(peer)
      syncCheck.forget(peer)
      update({
        others: snapshot.others.filter((p) => p.id !== peer.id),
        // From now on we don't hear it when this changes.
        connectedTo: { ...snapshot.connectedTo, [peer.id]: undefined },
      })
      sendConnected()
      gone.add(peer.id)
      notice(`${peer.name} left`)
    },
    onData: (peer, data) => {
      const event = decode(data)
      logEvent("received from", peer.name, event)
      if (!event) return
      if (event.type === "typing") return startTyping(peer)
      if (event.type === "compare") return answerCompare(peer)
      if (event.type === "fingerprint") return syncCheck.receive(peer, event)
      if (event.type === "connected")
        return update({
          connectedTo: { ...snapshot.connectedTo, [peer.id]: event.to },
        })
      if (event.type === "message") stopTyping(peer)
      update(applyEvent(snapshot, peer, event))

      const received = receiptFor(snapshot, peer, event)
      if (received.length > 0)
        sendTo(peer, { type: "receipt", messages: received })
    },
  })

  const { demo } = room

  const syncCheck = createSyncCheck({
    getOthers: () => snapshot.others,
    getMessages: () => snapshot.messages,
    ask: (peer) => sendTo(peer, { type: "compare" }),
  })

  function answerCompare(peer: Peer) {
    const { messages } = snapshot
    sendTo(peer, {
      type: "fingerprint",
      value: fingerprint(messages),
      count: Object.keys(messages).length,
    })
  }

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

  /** So that everyone's DEV mode knows which connections exist in the room. */
  const sendConnected = () => {
    if (snapshot.others.length > 0)
      broadcast({ type: "connected", to: snapshot.others.map((p) => p.id) })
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
    let part: Message[] = []
    let size = 0
    for (const message of Object.values(snapshot.messages)) {
      const { length } = bytes.encode(JSON.stringify(message))
      if (part.length > 0 && size + length > HISTORY_PART) {
        sendTo(peer, { type: "history", messages: part })
        part = []
        size = 0
      }
      part.push(message)
      size += length
    }
    if (part.length > 0) sendTo(peer, { type: "history", messages: part })
  }

  /** The message doesn't wait for this. The preview follows when it is there. */
  async function addPreview(id: string) {
    const { text, rev, preview: current } = snapshot.messages[id]
    const link = firstLink(text)
    if (!link || current || !getPreview) return
    const preview = await getPreview(link).catch(() => undefined)
    if (!preview) return
    // The others check it too, and then only we would see the card.
    if (!previewSchema.safeParse(preview).success)
      return warn("data channel", "ignored a preview that is not valid")
    publish({ type: "preview", id, rev, preview })
  }

  /** You can only change your own messages, and not after deleting them. */
  function findOwn(id: string) {
    const message = snapshot.messages[id] as Message | undefined
    if (message?.author.id === me.id && !message.deleted) return message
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
      const id = newId()
      publish({ type: "message", id, text, clock, sentAt: Date.now() })
      void addPreview(id)
    },
    edit(id: string, input: string) {
      const text = clean(input)
      const current = findOwn(id)
      if (!current || !text || text === current.text) return
      publish({ type: "edit", id, text, rev: current.rev + 1 })
      void addPreview(id)
    },
    remove(id: string) {
      if (findOwn(id)) publish({ type: "delete", id })
    },
    /** Call it on every change of the text. It only sends now and then. */
    typing() {
      if (Date.now() - lastTyping < TYPING_EVERY_MS) return
      lastTyping = Date.now()
      broadcast({ type: "typing" })
    },
    /** For DEV mode: does everyone have the same messages? */
    syncCheck,
    /** For DEV mode. Not every network has it. */
    demo: demo && {
      ...demo,
      /** As if this tab loses its network. You keep your id and the messages. */
      setOffline(isOffline: boolean) {
        if (isOffline === snapshot.isOffline) return
        update({ isOffline })
        demo.setOffline(isOffline)
      },
      setFirewall(isBehindFirewall: boolean) {
        if (isBehindFirewall === snapshot.isBehindFirewall) return
        update({ isBehindFirewall })
        demo.setFirewall(isBehindFirewall)
      },
    },
    leave() {
      for (const timer of typingTimers.values()) clearTimeout(timer)
      syncCheck.stop()
      room.leave()
    },
  }
}

const clean = (input: string) => input.trim().slice(0, MAX_TEXT)
