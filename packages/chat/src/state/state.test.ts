import { describe, expect, test } from "vitest"
import type { Message } from "@workspace/protocol/chat"
import {
  addNotice,
  applyEvent,
  describeDelivery,
  emptyChat,
  timeline,
  type ChatState,
} from "./state"

type ChatEvent = Parameters<typeof applyEvent>[2]

const ann = { id: "a", name: "Ann" }
const bob = { id: "b", name: "Bob" }

const message = (id: string, clock = 1): ChatEvent => ({
  type: "message",
  id,
  text: `text of ${id}`,
  clock,
  sentAt: 0,
})
const edit = (id: string, text: string, rev: number): ChatEvent => ({
  type: "edit",
  id,
  text,
  rev,
})
const remove = (id: string): ChatEvent => ({ type: "delete", id })

const run = (from: typeof ann, events: ChatEvent[], state = emptyChat) =>
  events.reduce((s, event) => applyEvent(s, from, event), state)

const history = (state: ChatState): ChatEvent => ({
  type: "history",
  messages: Object.values(state.messages),
})

describe("messages", () => {
  test("the author is the person the message came from", () => {
    const state = run(ann, [message("m1")])
    expect(state.messages.m1).toMatchObject({
      author: ann,
      text: "text of m1",
      rev: 0,
      deleted: false,
    })
  })

  test("the same id can't be used to replace a message", () => {
    const state = run(ann, [message("m1")])
    expect(run(bob, [message("m1")], state)).toBe(state)
  })
})

describe("edits and deletes", () => {
  test("an edit changes the text and is visible as an edit", () => {
    const state = run(ann, [message("m1"), edit("m1", "new", 1)])
    expect(state.messages.m1).toMatchObject({ text: "new", rev: 1 })
  })

  test("an older edit never replaces a newer one", () => {
    const newest = run(ann, [message("m1"), edit("m1", "second", 2)])
    expect(run(ann, [edit("m1", "first", 1)], newest)).toBe(newest)
  })

  test("a delete removes the text but keeps the row", () => {
    const state = run(ann, [message("m1"), remove("m1")])
    expect(state.messages.m1).toMatchObject({ text: "", deleted: true })
  })

  test("a deleted message can't be edited back", () => {
    const state = run(ann, [message("m1"), remove("m1")])
    expect(run(ann, [edit("m1", "back", 9)], state)).toBe(state)
  })

  test("nobody can edit or delete another person's message", () => {
    const state = run(ann, [message("m1")])
    expect(run(bob, [edit("m1", "hacked", 1)], state)).toBe(state)
    expect(run(bob, [remove("m1")], state)).toBe(state)
  })

  test("a change to an unknown message is ignored", () => {
    expect(run(ann, [edit("m1", "new", 1), remove("m1")])).toBe(emptyChat)
  })
})

describe("history", () => {
  test("a newcomer gets every message, edits and deletes included", () => {
    const old = run(ann, [
      message("m1", 1),
      message("m2", 2),
      edit("m1", "new", 1),
      remove("m2"),
    ])
    const newcomer = run(ann, [history(old)])
    expect(newcomer.messages).toEqual(old.messages)
    expect(newcomer.clock).toBe(2)
  })

  test("the result doesn't depend on the order or on repeats", () => {
    const before = run(ann, [message("m1")])
    const edited = run(ann, [edit("m1", "new", 1)], before)
    const deleted = run(ann, [remove("m1")], edited)
    const parts = [before, edited, deleted].map(history)

    const forwards = run(bob, parts)
    const backwards = run(bob, [...parts.toReversed(), ...parts])
    expect(forwards.messages).toEqual(deleted.messages)
    expect(backwards.messages).toEqual(deleted.messages)
  })
})

describe("timeline", () => {
  const ids = (state: ChatState) => timeline(state).map((item) => item.id)

  test("sorts by clock, and by id when two people sent at once", () => {
    const one = run(ann, [message("b", 2), message("c", 1), message("a", 2)])
    const other = run(ann, [message("a", 2), message("b", 2), message("c", 1)])
    expect(ids(one)).toEqual(["c", "a", "b"])
    expect(ids(other)).toEqual(ids(one))
  })

  test("a notice stays between the messages it happened between", () => {
    let state = run(ann, [message("m1", 1)])
    state = addNotice(state, { id: "n1", text: "Bob joined", at: 0 })
    state = run(bob, [message("m2", 2)], state)
    expect(ids(state)).toEqual(["m1", "n1", "m2"])
  })

  test("handles 10,000 messages", () => {
    const messages = Array.from({ length: 10_000 }, (_, i): Message => ({
      id: `m${i}`,
      author: ann,
      text: "hello",
      clock: 10_000 - i,
      sentAt: 0,
      rev: 0,
      deleted: false,
    }))
    const state = run(ann, [{ type: "history", messages }])
    expect(timeline(state)[0].id).toBe("m9999")
  })
})

describe("delivery", () => {
  const cat = { id: "c", name: "Cat" }
  const receipt: ChatEvent = {
    type: "receipt",
    messages: [{ id: "m1", rev: 0 }],
  }
  const written = run(ann, [message("m1")])
  const received = run(bob, [receipt], written)

  const delivery = (
    state: ChatState,
    others: (typeof ann)[],
    { online = true, isLatest = true } = {}
  ) =>
    describeDelivery({ ...state, others, online }, state.messages.m1, isLatest)

  test("says what an unconfirmed message is waiting for", () => {
    expect(delivery(written, [bob])).toBe("Sending…")
    expect(delivery(written, [bob], { online: false })).toBe("Sending…")
    expect(delivery(written, [], { online: false })).toMatch(/back online/)
    expect(delivery(written, [])).toBe("Waiting for someone to connect")
    expect(delivery(written, [], { isLatest: false })).toBeUndefined()
  })

  test("counts who has the newest text", () => {
    expect(delivery(received, [bob])).toBe("Delivered")
    expect(delivery(received, [bob, cat])).toBe("Delivered to 1 of 2")
    // Bob left after confirming it.
    expect(delivery(received, [])).toBe("Delivered")
    const edited = run(ann, [edit("m1", "new", 1)], received)
    expect(delivery(edited, [bob])).toBe("Sending…")
  })
})
