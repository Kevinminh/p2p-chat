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

/** What our server answers. Without an action, it is only a message. */
export type Suggestion = { action?: Action }

export const isAction = (value: unknown): value is Action =>
  ACTIONS.includes(value as Action)
