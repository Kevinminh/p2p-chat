import type { Peer } from "@workspace/protocol/room"
import type { ChatEvent, Message } from "@workspace/protocol/chat"
import { firstLink } from "./links"

/**
 * The chat rules, as pure functions: old state + event = new state.
 * Nothing in here knows about WebRTC or React, so it is easy to test.
 */
export type Notice = { id: string; text: string; clock: number; at: number }

export type ChatState = {
  messages: Record<string, Message>
  /** "Marcus joined" and "Ann left". Everyone keeps their own. */
  notices: Notice[]
  /** The highest message clock seen so far. */
  clock: number
  /** Who confirmed which of our messages: message id, person id, their `rev`. */
  receipts: Record<string, Record<string, number> | undefined>
}

export type TimelineItem =
  | { kind: "message"; id: string; message: Message }
  | { kind: "notice"; id: string; notice: Notice }

export const emptyChat: ChatState = {
  messages: {},
  notices: [],
  clock: 0,
  receipts: {},
}

/** Not these, because they only say how things are at this moment. */
type StoredEvent = Exclude<
  ChatEvent,
  { type: "typing" | "connected" | "compare" | "fingerprint" }
>

/** `from` is the person on the other end of the channel the event came from. */
export function applyEvent(
  state: ChatState,
  from: Peer,
  event: StoredEvent
): ChatState {
  if (event.type === "history") return mergeHistory(state, event.messages)
  if (event.type === "receipt") return addReceipt(state, from, event.messages)

  const current = state.messages[event.id] as Message | undefined

  if (event.type === "message") {
    if (current) return state
    const { type: _, ...fields } = event
    return put(state, { ...fields, author: from, rev: 0, deleted: false })
  }

  // You can only change your own messages, and a deleted one stays deleted.
  if (!current || current.author.id !== from.id || current.deleted) return state

  if (event.type === "delete")
    return put(state, {
      ...current,
      text: "",
      preview: undefined,
      deleted: true,
    })

  if (event.type === "preview")
    return event.rev === current.rev
      ? put(state, { ...current, preview: event.preview })
      : state

  if (event.rev <= current.rev) return state
  const { text, rev } = event
  // The preview stays when the edit doesn't change the link.
  const isSameLink = firstLink(text) === firstLink(current.text)
  const preview = isSameLink ? current.preview : undefined
  return put(state, { ...current, text, rev, preview })
}

/** Safe to run twice and in any order, because everyone sends their history. */
function mergeHistory(state: ChatState, incoming: Message[]): ChatState {
  const messages = { ...state.messages }
  let { clock } = state
  for (const message of incoming) {
    const mine = messages[message.id] as Message | undefined
    if (!mine || isNewer(message, mine)) messages[message.id] = message
    clock = Math.max(clock, message.clock)
  }
  return { ...state, messages, clock }
}

type Receipt = Extract<ChatEvent, { type: "receipt" }>["messages"]

function addReceipt(state: ChatState, from: Peer, confirmed: Receipt) {
  const receipts = { ...state.receipts }
  for (const { id, rev } of confirmed)
    receipts[id] = { ...receipts[id], [from.id]: rev }
  return { ...state, receipts }
}

/** What to confirm to someone: their own messages, as we have them now. */
export function receiptFor(
  state: ChatState,
  author: Peer,
  event: StoredEvent
): Receipt {
  const ids =
    event.type === "history"
      ? event.messages.map((message) => message.id)
      : event.type === "message" || event.type === "edit"
        ? [event.id]
        : []
  return ids
    .map((id) => state.messages[id] as Message | undefined)
    .filter((message) => message?.author.id === author.id)
    .map((message) => ({ id: message!.id, rev: message!.rev }))
}

/**
 * Did the newest text of our message reach the people who are here now? Alone, every
 * message is waiting for the same thing, so only the latest one says it.
 */
export function describeDelivery(
  chat: Pick<ChatState, "receipts"> & { others: Peer[]; online: boolean },
  { id, rev }: Message,
  isLatest: boolean
) {
  const { receipts, others, online } = chat
  const confirmed = receipts[id] ?? {}
  const has = (person: string) => (confirmed[person] ?? -1) >= rev
  if (!Object.keys(confirmed).some(has)) {
    if (others.length > 0) return "Sending…"
    if (!online) return "Will send when you're back online"
    // Not "to join": someone can be in the room while we can't reach them.
    return isLatest ? "Waiting for someone to connect" : undefined
  }
  const reached = others.filter((person) => has(person.id)).length
  return reached === others.length
    ? "Delivered"
    : `Delivered to ${reached} of ${others.length}`
}

const isNewer = (a: Message, b: Message) =>
  !b.deleted &&
  (a.deleted ||
    a.rev > b.rev ||
    (a.rev === b.rev && a.preview !== undefined && b.preview === undefined))

const put = (state: ChatState, message: Message): ChatState => ({
  ...state,
  messages: { ...state.messages, [message.id]: message },
  clock: Math.max(state.clock, message.clock),
})

export const addNotice = (
  state: ChatState,
  notice: Omit<Notice, "clock">
): ChatState => ({
  ...state,
  notices: [...state.notices, { ...notice, clock: state.clock }],
})

export const messageItem = (message: Message) => ({
  kind: "message" as const,
  id: message.id,
  message,
})

/** Messages and notices together, in the order to show them. */
export function timeline(
  state: Pick<ChatState, "messages" | "notices">
): TimelineItem[] {
  const messages = Object.values(state.messages)
    .sort((a, b) => a.clock - b.clock || (a.id < b.id ? -1 : 1))
    .map(messageItem)

  const items: TimelineItem[] = []
  let next = 0
  for (const notice of state.notices) {
    while (
      next < messages.length &&
      messages[next].message.clock <= notice.clock
    )
      items.push(messages[next++])
    items.push({ kind: "notice", id: notice.id, notice })
  }
  return items.concat(messages.slice(next))
}
