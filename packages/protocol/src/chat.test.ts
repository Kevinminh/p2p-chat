import { expect, test } from "vitest"
import { decode, encode, MAX_TEXT, type ChatEvent } from "./chat.ts"

test("an event survives the trip", () => {
  const event: ChatEvent = { type: "edit", id: "m1", text: "new 🤩", rev: 1 }
  expect(decode(encode(event))).toEqual(event)
})

test.each([
  ["not JSON", "hello"],
  ["an unknown type", '{"type":"dance"}'],
  ["a missing field", '{"type":"edit","id":"m1","text":"new"}'],
  ["a wrong type", '{"type":"delete","id":1}'],
  ["an empty text", '{"type":"edit","id":"m1","text":"","rev":1}'],
  [
    "a text that is too long",
    encode({ type: "edit", id: "m1", text: "x".repeat(MAX_TEXT + 1), rev: 1 }),
  ],
])("rejects %s", (_, data) => {
  expect(decode(data)).toBeUndefined()
})
