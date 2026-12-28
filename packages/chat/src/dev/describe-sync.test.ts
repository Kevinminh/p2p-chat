import { expect, test } from "vitest"
import { describeSync, describeSyncs } from "./describe-sync"

const bob = { id: "b", name: "Bob" }
const cat = { id: "c", name: "Cat" }

test("names who has a different chat", () => {
  const syncs = {
    b: { state: "same" as const },
    c: { state: "different" as const },
  }
  expect(describeSyncs([bob, cat], syncs)).toEqual({
    tone: "bad",
    text: "Different from Cat",
  })
  // Someone who left doesn't count anymore.
  expect(describeSyncs([bob], syncs).tone).toBe("good")
})

test("someone who doesn't answer is not called different", () => {
  const syncs = {
    b: { state: "same" as const },
    c: { state: "no answer" as const },
  }
  expect(describeSyncs([bob, cat], syncs)).toEqual({
    tone: "waiting",
    text: "Same as 1 of 2",
  })
  expect(describeSync(syncs.c, 3).tone).toBe("waiting")
})

test("says how many messages each side has", () => {
  const different = { state: "different" as const, theirCount: 12 }
  expect(describeSync(different, 13).text).toBe(
    "Different chat: 13 messages here, 12 there"
  )
  expect(describeSync(different, 12).text).toMatch(/as many/)
})
