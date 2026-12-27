import type { KeyboardEvent } from "react"

/** Enter sends and Shift+Enter makes a new line. Some languages also use Enter
 * to finish a character, and that must not send anything. */
export const isSubmitKey = (event: KeyboardEvent) =>
  event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing
