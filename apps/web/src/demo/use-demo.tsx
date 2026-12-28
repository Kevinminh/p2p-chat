import { useState } from "react"
import type { ChatRoomProps, Message } from "@workspace/chat"
import { DemoBar } from "./demo-bar"
import { makeDemoMessages } from "./demo-messages"

const DEMO_COUNT = 10_000

type DemoProps = Pick<
  ChatRoomProps,
  "localMessages" | "devSwitches" | "renderListHeader"
>

/** Adds a switch to DEV mode that fills the chat, to show how it copes with a lot. */
export function useDemo(): DemoProps {
  const [messages, setMessages] = useState<Message[]>()

  const remove = () => setMessages(undefined)

  return {
    localMessages: messages,
    devSwitches: [
      {
        label: "Add 10,000 demo messages",
        note: "Only you see them. A bar above the messages shows how few rows are in the page.",
        isOn: messages !== undefined,
        onChange: (isOn) =>
          isOn
            ? setMessages(makeDemoMessages(DEMO_COUNT, Date.now()))
            : remove(),
      },
    ],
    renderListHeader: messages
      ? (rows) => <DemoBar {...rows} onRemove={remove} />
      : undefined,
  }
}
