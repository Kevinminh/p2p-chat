/** What someone may want to do while they write a message. */
export const ACTIONS = [
  "create_document",
  "schedule_meeting",
  "create_task",
  "set_reminder",
  "start_poll",
] as const
export type Action = (typeof ACTIONS)[number]

/** What our server answers. Without an action, it is only a message. */
export type Suggestion = { action?: Action }

export const isAction = (value: unknown): value is Action =>
  ACTIONS.includes(value as Action)
