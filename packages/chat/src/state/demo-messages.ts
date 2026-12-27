import type { Message } from "@workspace/protocol/chat"

const PEOPLE = [
  "Marcus Vetrovs",
  "Hanna Lubin",
  "Omar Siphron",
  "Lydia Workman",
]

/** Short and long ones, because rows of different heights are the hard part. */
const TEXTS = [
  "Good morning!",
  "Can everyone see my screen?",
  "👍",
  "Yes, it works. The text is a bit small, could you zoom in a little?",
  "I finished the first part yesterday. Today I will write the tests, and after that I would like someone to look at it with me before we show it to the others.",
  "The notes are here: https://example.com/notes",
  "Sounds good to me 🎉",
  "One question about the plan for next week.\nDo we start with the design, or do we first talk to the people who are going to use it?",
  "I have to leave a little earlier today.",
]

/**
 * Made-up older messages, to see how the list copes with a lot of them. They
 * are not part of the chat itself, so nobody else ever gets them.
 */
export function makeDemoMessages(count: number, now: number): Message[] {
  return Array.from({ length: count }, (_, i) => {
    // Three messages for each person, so that some of them follow up.
    const name = PEOPLE[Math.floor(i / 3) % PEOPLE.length]
    return {
      id: `demo-${String(i).padStart(6, "0")}`,
      author: { id: `demo-${name}`, name },
      text: `${i + 1}. ${TEXTS[i % TEXTS.length]}`,
      clock: 0, // Before every real message.
      sentAt: now - (count - i) * 60_000,
      rev: 0,
      deleted: false,
    }
  })
}
