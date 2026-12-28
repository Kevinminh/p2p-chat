import { z } from "zod"
import { previewSchema } from "./link-preview.ts"

/**
 * What browsers say to each other: JSON over a WebRTC data channel.
 *
 *   message  a new message
 *   edit     new text for a message. The highest `rev` wins.
 *   delete   the message is gone. A delete always wins over an edit.
 *   history  every message the sender knows, in parts. Sent once, first thing
 *            when a channel opens.
 *   receipt  "I have these messages of yours, with this `rev`". The answer to a
 *            message, an edit or a history, only to the person who wrote them.
 *   preview  what is behind the first link in a message. It follows a moment after
 *            the message, and belongs to the text with this `rev`.
 *   connected  who the sender has an open channel to. Sent to everyone when that
 *            changes, and never stored. DEV mode uses it.
 *   typing   the sender is writing something. Repeated while they go on, and
 *            never stored.
 *   compare  "which messages do you have?", for DEV mode.
 *   fingerprint
 *            the answer: a short text that only matches if the messages do.
 *
 * Only `history` names authors. For the others, the receiver knows who sent them
 * from the channel they arrived on, so nobody can pretend to be someone else.
 */
export const MAX_TEXT = 2000

const text = z.string().min(1).max(MAX_TEXT)
const count = z.int().nonnegative()
/** A later time than this is not a valid `Date`, and showing it would fail. */
const time = count.max(8.64e15)

const messageSchema = z.object({
  id: z.string(),
  author: z.object({ id: z.string(), name: z.string() }),
  text: z.string().max(MAX_TEXT),
  /** Goes up by one for every message, so everyone sorts them the same way. */
  clock: count,
  /** Only shown to people. Computer clocks disagree, so never sort by it. */
  sentAt: time,
  /** How many times the text was edited. */
  rev: count,
  deleted: z.boolean(),
  preview: previewSchema.optional(),
})

const eventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("message"),
    id: z.string(),
    text,
    clock: count,
    sentAt: time,
  }),
  z.object({ type: z.literal("edit"), id: z.string(), text, rev: count }),
  z.object({ type: z.literal("delete"), id: z.string() }),
  z.object({
    type: z.literal("preview"),
    id: z.string(),
    rev: count,
    preview: previewSchema,
  }),
  z.object({ type: z.literal("history"), messages: z.array(messageSchema) }),
  z.object({
    type: z.literal("receipt"),
    messages: z.array(z.object({ id: z.string(), rev: count })),
  }),
  z.object({ type: z.literal("connected"), to: z.array(z.string()) }),
  z.object({ type: z.literal("typing") }),
  z.object({ type: z.literal("compare") }),
  z.object({
    type: z.literal("fingerprint"),
    value: z.string().max(100),
    count,
  }),
])

export type Message = z.infer<typeof messageSchema>
export type ChatEvent = z.infer<typeof eventSchema>

export const encode = (event: ChatEvent) => JSON.stringify(event)

/** Another browser can send anything, so check it before using it. */
export function decode(data: string): ChatEvent | undefined {
  try {
    return eventSchema.safeParse(JSON.parse(data)).data
  } catch {
    return undefined
  }
}
