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
  [
    "a time that is not a date",
    '{"type":"message","id":"m1","text":"hi","clock":1,"sentAt":9000000000000000}',
  ],
  ["an empty text", '{"type":"edit","id":"m1","text":"","rev":1}'],
  [
    "a text that is too long",
    encode({ type: "edit", id: "m1", text: "x".repeat(MAX_TEXT + 1), rev: 1 }),
  ],
])("rejects %s", (_, data) => {
  expect(decode(data)).toBeUndefined()
})

const withImage = (src: string) =>
  JSON.stringify({
    type: "preview",
    id: "m1",
    rev: 0,
    preview: { title: "Notes", image: { src, width: 2, height: 1 } },
  })

test("a picture in a preview has to be inside the message", () => {
  expect(decode(withImage("data:image/jpeg;base64,/9j/4AA="))).toBeDefined()
  for (const src of [
    "https://example.com/tracker.jpg",
    "data:image/svg+xml;base64,PHN2Zz4=",
    'data:image/jpeg;base64,/9j/"onload="',
  ])
    expect(decode(withImage(src))).toBeUndefined()
})
