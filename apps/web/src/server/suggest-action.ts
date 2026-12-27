import {
  isAction,
  type Action,
  type Suggestion,
} from "@workspace/protocol/suggestion"

/**
 * Jev is a model that picks from fixed answers and says how likely each one is. It
 * never writes text, so nothing in a draft can make it answer something else.
 */
const API = "https://api.typesafe.ai/v1/systemone"
/** A fixed version, so that the limit below keeps meaning the same. */
const MODEL = "jev-1.16.0"
/** A wrong suggestion is more annoying than a missing one. */
const MIN_PROBABILITY = 0.7
const TIMEOUT_MS = 3000

const OPTIONS: Record<Action | "only_a_message", string> = {
  create_document:
    "The writer says that they will write or create a document, notes, a report or a similar text, or wants to do that now.",
  schedule_meeting:
    "The writer wants to plan a meeting or a call that is not planned yet.",
  create_task:
    "The writer promises to do a piece of work, or asks someone to do it, and it is not one of the other options.",
  set_reminder:
    "The writer wants to be reminded of something, or to come back to it later.",
  start_poll:
    "The writer wants the group to vote, or to choose between several options.",
  only_a_message:
    "Anything else: a greeting, an answer, an opinion, a question, small talk, or something that already happened.",
}

/** Which action fits an unfinished message? Often none. */
export async function suggestAction(
  text: string,
  key: string
): Promise<Suggestion> {
  const response = await fetch(API, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      state: { chat_message_draft: text },
      questions: {
        action: {
          type: "choice",
          instructions:
            "What does the writer of this chat message want to do right after sending it?",
          criteria: OPTIONS,
        },
      },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`Jev answered ${response.status}`)

  const { choice, probabilities } = (await response.json()).answers.action
  const isLikely = probabilities[choice] >= MIN_PROBABILITY
  return isAction(choice) && isLikely ? { action: choice } : {}
}
