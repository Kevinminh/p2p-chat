import { useState } from "react"
import { ListPlusIcon } from "lucide-react"
import type { ChatExtras, Message } from "@workspace/chat"
import { DemoBar } from "./demo-bar"
import { makeDemoMessages } from "./demo-messages"

const DEMO_COUNT = 10_000

/** Adds a menu item that fills the chat, to show how it copes with a lot. */
export function useDemo(): ChatExtras {
  const [messages, setMessages] = useState<Message[]>()

  return {
    localMessages: messages,
    menuItems: [
      {
        label: "Add 10,000 demo messages",
        icon: <ListPlusIcon />,
        onClick: () => setMessages(makeDemoMessages(DEMO_COUNT, Date.now())),
      },
    ],
    renderListHeader: messages
      ? (rows) => <DemoBar {...rows} onRemove={() => setMessages(undefined)} />
      : undefined,
  }
}
