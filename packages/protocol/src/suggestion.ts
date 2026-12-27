/** What someone may want to do while they write a message. */
export const ACTIONS = [
  "create_document",
  "make_list",
  "open_whiteboard",
  "start_call",
  "schedule_meeting",
  "share_screen",
  "share_file",
  "share_location",
  "invite_person",
  "create_task",
  "set_reminder",
  "start_timer",
  "start_poll",
  "save_decision",
  "summarize_chat",
  "translate",
  "send_email",
  "report_problem",
  "set_away",
  "order_food",
  "split_bill",
] as const
export type Action = (typeof ACTIONS)[number]

/** Everything Jev can choose from. */
export type Option = Action | "only_a_message"

/** What our server answers. Without an action, there is nothing to suggest. */
export type Suggestion = { action?: Action; why: Why }

/** Where the answer comes from, for the dev panel. */
export type Why = {
  model: string
  /** From 0 to 1, for each option. */
  probabilities: Partial<Record<Option, number>>
  /** An action needs at least this much to be suggested. */
  minProbability: number
  tokens: number
  /** How long Jev took, measured by our server. */
  ms: number
}

export const isAction = (value: unknown): value is Action =>
  ACTIONS.includes(value as Action)
