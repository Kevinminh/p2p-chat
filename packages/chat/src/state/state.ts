import type { Peer } from "@workspace/protocol/room"
import type { ChatEvent, Message } from "@workspace/protocol/chat"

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
}

export type TimelineItem =
  | { kind: "message"; id: string; message: Message }
  | { kind: "notice"; id: string; notice: Notice }

export const emptyChat: ChatState = { messages: {}, notices: [], clock: 0 }

/** Typing is not here, because it is gone after a moment. */
type StoredEvent = Exclude<ChatEvent, { type: "typing" }>

/** `from` is the person on the other end of the channel the event came from. */
export function applyEvent(
  state: ChatState,
  from: Peer,
  event: StoredEvent
): ChatState {
  if (event.type === "history") return mergeHistory(state, event.messages)

  const current = state.messages[event.id] as Message | undefined

  if (event.type === "message") {
    if (current) return state
    const { type: _, ...fields } = event
    return put(state, { ...fields, author: from, rev: 0, deleted: false })
  }

  // You can only change your own messages, and a deleted one stays deleted.
  if (!current || current.author.id !== from.id || current.deleted) return state

  if (event.type === "delete")
    return put(state, { ...current, text: "", deleted: true })

  if (event.rev <= current.rev) return state
  return put(state, { ...current, text: event.text, rev: event.rev })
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

const isNewer = (a: Message, b: Message) =>
  !b.deleted && (a.deleted || a.rev > b.rev)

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
