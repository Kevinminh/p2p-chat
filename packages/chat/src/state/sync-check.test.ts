import { afterEach, beforeEach, expect, test, vi } from "vitest"
import type { Message } from "@workspace/protocol/chat"
import { fingerprint } from "./fingerprint"
import { createSyncCheck } from "./sync-check"

const bob = { id: "b", name: "Bob" }
const make = (...ids: string[]) =>
  Object.fromEntries(
    ids.map((id): [string, Message] => [
      id,
      {
        id,
        author: bob,
        text: id,
        clock: 1,
        sentAt: 0,
        rev: 0,
        deleted: false,
      },
    ])
  )

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

function setup() {
  let ours = make("m1")
  const ask = vi.fn()
  const check = createSyncCheck({
    getOthers: () => [bob],
    getMessages: () => ours,
    ask,
  })
  const stop = check.start()
  return {
    check,
    ask,
    stop,
    setOurs: (messages: typeof ours) => (ours = messages),
    state: () => check.getSnapshot().b?.state,
    /** Bob answers, and then it is time for the next question. */
    answer(theirs: typeof ours) {
      const count = Object.keys(theirs).length
      const value = fingerprint(theirs)
      check.receive(bob, { type: "fingerprint", value, count })
      vi.advanceTimersByTime(3000)
    },
  }
}

test("the same messages are the same chat", () => {
  const { answer, state } = setup()
  expect(state()).toBe("checking")
  answer(make("m1"))
  expect(state()).toBe("same")
})

test("only a difference that lasts is a difference", () => {
  const { answer, state, setOurs, check } = setup()
  answer(make("m1"))
  // Our new message is still on its way to Bob.
  setOurs(make("m1", "m2"))
  answer(make("m1"))
  expect(state()).toBe("same")
  answer(make("m1", "m2"))
  expect(state()).toBe("same")

  setOurs(make("m1", "m2", "m3"))
  answer(make("m1", "m2"))
  answer(make("m1", "m2"))
  expect(check.getSnapshot().b).toEqual({ state: "different", theirCount: 2 })
  answer(make("m1", "m2", "m3"))
  expect(state()).toBe("same")
})

test("no answer is not a difference, and is asked only once", () => {
  const { answer, state, ask } = setup()
  vi.advanceTimersByTime(30_000)
  expect(state()).toBe("no answer")
  expect(ask).toHaveBeenCalledTimes(1)
  answer(make("m1"))
  expect(state()).toBe("same")
  expect(ask).toHaveBeenCalledTimes(2)
})

test("an answer that nobody asked for is ignored", () => {
  const { answer, stop, state, ask } = setup()
  stop()
  answer(make("m1"))
  answer(make())
  answer(make())
  expect(state()).toBe("same")
  expect(ask).toHaveBeenCalledTimes(1)
})

test("someone whose connection is gone is forgotten, and asked again later", () => {
  const { check, state, ask } = setup()
  check.forget(bob)
  expect(state()).toBeUndefined()
  vi.advanceTimersByTime(3000)
  expect(state()).toBe("checking")
  expect(ask).toHaveBeenCalledTimes(2)
})
