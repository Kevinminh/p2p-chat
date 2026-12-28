import { expect, test } from "vitest"
import type { Message } from "@workspace/protocol/chat"
import { fingerprint } from "./fingerprint"

const message: Message = {
  id: "m1",
  author: { id: "a", name: "Ann" },
  text: "hello",
  clock: 1,
  sentAt: 5,
  rev: 0,
  deleted: false,
  preview: { title: "Notes", description: "About notes" },
}
const other = { ...message, id: "m2", clock: 2 }

test("the order in which things arrived doesn't matter", () => {
  const moved = {
    ...message,
    preview: { description: "About notes", title: "Notes" },
  }
  expect(fingerprint({ m1: message, m2: other })).toBe(
    fingerprint({ m2: { ...other }, m1: moved })
  )
})

test.each<[string, Partial<Message>]>([
  ["an edit", { text: "hallo", rev: 1 }],
  ["a delete", { text: "", deleted: true }],
  ["no preview", { preview: undefined }],
  ["another preview", { preview: { title: "Other notes" } }],
])("%s makes it different", (_, change) => {
  expect(fingerprint({ m1: { ...message, ...change } })).not.toBe(
    fingerprint({ m1: message })
  )
})

test("a missing message makes it different", () => {
  expect(fingerprint({ m1: message })).not.toBe(
    fingerprint({ m1: message, m2: other })
  )
  expect(fingerprint({})).not.toBe(fingerprint({ m1: message }))
})
