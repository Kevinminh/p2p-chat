import {
  isAction,
  type Option,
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

const OPTIONS: Record<Option, string> = {
  create_document:
    "The writer says that they will write or create a document, notes, a report or a similar text, or wants to do that now.",
  make_list:
    "The writer wants to collect several things in a list, such as for shopping, packing or ideas.",
  open_whiteboard:
    "The writer wants to draw, sketch or explain something with a drawing.",
  start_call: "The writer wants to talk right now, by phone, voice or video.",
  schedule_meeting:
    "The writer wants to plan a meeting, a call or something else to do together at a later time that is not planned yet.",
  share_screen:
    "The writer wants to show their screen, or something on it, to the others.",
  share_file:
    "The writer wants to send or share a file, a photo, slides or something else that already exists.",
  share_location:
    "The writer wants to tell or show the others where they are, so that they can find each other.",
  invite_person: "The writer wants another person to join this chat.",
  create_task:
    "The writer promises to do a piece of work, or asks someone to do it, and it is not one of the other options.",
  set_reminder:
    "The writer wants to be reminded of something, or to come back to it later.",
  start_timer:
    "The writer wants to do something for a fixed number of minutes from now, such as a break.",
  start_poll:
    "The writer wants the group to vote, or to choose between several options.",
  save_decision: "The writer says what the group has now decided or agreed on.",
  summarize_chat:
    "The writer wants a summary of this chat or meeting, or asks what they missed.",
  translate:
    "The writer wants something translated, or asks how to say it in another language.",
  send_email: "The writer wants to send an email to someone.",
  report_problem:
    "The writer says that something technical is broken, fails or doesn't work now.",
  set_away:
    "The writer says that they are leaving for a while, such as for lunch, or can't answer for some time.",
  order_food: "The writer wants to order or get food or drinks for the group.",
  split_bill:
    "The writer wants to share a cost, or to pay or get back money between people.",
  only_a_message:
    "Anything else: a greeting, an answer, an opinion, a question, small talk, or something that already happened.",
}

/** Which action fits an unfinished message? Often none. */
export async function suggestAction(
  text: string,
  key: string
): Promise<Suggestion> {
  const start = performance.now()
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

  const { model, answers, usage } = await response.json()
  const { choice, probabilities } = answers.action
  const isLikely = probabilities[choice] >= MIN_PROBABILITY
  return {
    action: isAction(choice) && isLikely ? choice : undefined,
    why: {
      model,
      probabilities,
      minProbability: MIN_PROBABILITY,
      tokens: usage.input_tokens,
      ms: Math.round(performance.now() - start),
    },
  }
}
