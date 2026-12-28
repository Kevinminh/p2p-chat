import type { ReactNode } from "react"
import type { Message } from "@workspace/protocol/chat"

/** What an app can add to the chat. */
export type ChatExtras = {
  /**
   * Shown before the messages of the chat, sorted by the app. They stay in this
   * window: nobody else ever gets them. Keep the same array between renders.
   */
  localMessages?: Message[]
  /** For the menu of the plus button. Without them, the button is off. */
  menuItems?: MenuItem[]
  /** Shown above the messages. */
  renderListHeader?: (rows: RowCount) => ReactNode
  /** Where to ask which action fits a draft. Each person can turn it off. */
  suggestionsUrl?: string
  /** A menu to choose a theme. It needs a `ThemeProvider` around the app. */
  themes?: boolean
}

export type MenuItem = { label: string; icon?: ReactNode; onClick: () => void }

/** Something to try out, in the Status tab of the dev panel. */
export type DevSwitch = {
  label: string
  note: string
  isOn: boolean
  onChange: (isOn: boolean) => void
}

/** `drawn` rows are in the page right now. The others are only in memory. */
export type RowCount = { drawn: number; total: number }
