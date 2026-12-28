import type { Message } from "@workspace/protocol/chat"

/**
 * A short text that is the same in two browsers when they have the same messages, with
 * the same edits, deletes and previews. It only finds mistakes: someone who wants to
 * could make two different chats look the same.
 */
export function fingerprint(messages: Record<string, Message>) {
  // Everyone received them in another order, so sort first.
  const all = Object.values(messages).map(hashMessage).sort()
  return hash(all.join())
}

/** A message never changes: an edit makes a new object. So each is read only once. */
const known = new WeakMap<Message, string>()

function hashMessage(message: Message) {
  const { id, author, text, clock, sentAt, rev, deleted, preview } = message
  const image = preview?.image
  const result =
    known.get(message) ??
    // A list, because the fields of an object can be in another order over there.
    hash(
      JSON.stringify([
        [id, author.id, author.name, text, clock, sentAt, rev, deleted],
        preview && [preview.title, preview.description],
        image && [image.src, image.width, image.height],
      ])
    )
  known.set(message, result)
  return result
}

/**
 * Two simple 32-bit hashes side by side, so that a chance match is unlikely. The browser's own SHA-256
 * is async, and is missing on a page without HTTPS.
 */
function hash(text: string) {
  let a = 0x811c9dc5
  let b = 0x01000193
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    a = Math.imul(a ^ code, 0x01000193)
    b = Math.imul(b ^ code, 0x5bd1e995)
    b ^= b >>> 15
  }
  return [a, b].map((n) => (n >>> 0).toString(16).padStart(8, "0")).join("")
}
