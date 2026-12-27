import { useState, useSyncExternalStore } from "react"
import { XIcon } from "lucide-react"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert"
import { Button } from "@workspace/ui/components/button"
import { Spinner } from "@workspace/ui/components/spinner"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@workspace/ui/components/tabs"
import type { Chat } from "../state/chat"
import { makeDemoMessages } from "../state/demo-messages"
import type { Message } from "@workspace/protocol/chat"
import { Composer } from "./composer"
import { MessageList } from "./message-list"
import { NoMessages } from "./no-messages"
import { PanelHeader } from "./panel-header"
import { ParticipantList } from "./participant-list"
import { TypingLine } from "./typing-line"
import { useIsWide } from "./use-is-wide"

/** Without tabs, the chat is a region of the page and not a tab panel. */
const regionProps = {
  role: "region",
  "aria-label": "Chat",
  "aria-labelledby": undefined,
}

const DEMO_COUNT = 10_000

const tabStyle =
  "h-full text-base font-semibold text-foreground data-active:text-primary!"

export type ChatPanelProps = { chat: Chat; onLeave: () => void }

/**
 * Narrow: the tabs of the mockup. Wide: participants in a sidebar next to the
 * chat. The chat keeps its place in the tree, so resizing the window doesn't
 * lose a half-written message.
 */
export function ChatPanel({ chat, onLeave }: ChatPanelProps) {
  const snapshot = useSyncExternalStore(chat.subscribe, chat.getSnapshot)
  // These live here and not in the chat, so they can't reach anyone else.
  const [demoMessages, setDemoMessages] = useState<Message[]>([])
  const addDemo = () =>
    setDemoMessages(makeDemoMessages(DEMO_COUNT, Date.now()))

  const [tab, setTab] = useState("chat")
  const isWide = useIsWide()
  const people = [chat.me, ...snapshot.others]
  const isEmpty =
    demoMessages.length === 0 &&
    snapshot.notices.length === 0 &&
    Object.keys(snapshot.messages).length === 0
  const participants = `Participants (${people.length})`

  return (
    <>
      <PanelHeader title={chat.roomName}>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Leave the chat"
          title="Leave the chat"
          onClick={onLeave}
        >
          <XIcon className="size-6" />
        </Button>
      </PanelHeader>

      {!snapshot.online && (
        <Alert role="status" className="rounded-none border-x-0 border-t-0">
          <Spinner />
          <AlertTitle>Connecting to the server…</AlertTitle>
          {people.length > 1 && (
            <AlertDescription>
              You can still chat with the people here.
            </AlertDescription>
          )}
        </Alert>
      )}

      <Tabs
        value={isWide ? "chat" : tab}
        onValueChange={setTab}
        className="min-h-0 flex-1 gap-0 max-md:pt-3.5 md:flex-row!"
      >
        {isWide ? (
          <aside
            aria-label="Participants"
            className="flex w-72 shrink-0 flex-col border-r bg-sidebar pt-5"
          >
            <h2 className="px-5 text-sm font-semibold text-muted-foreground">
              {participants}
            </h2>
            <ParticipantList people={people} me={chat.me} />
          </aside>
        ) : (
          <TabsList className="mx-3.5 h-12! w-auto shrink-0 p-1">
            <TabsTrigger value="participants" className={tabStyle}>
              {participants}
            </TabsTrigger>
            <TabsTrigger value="chat" className={tabStyle}>
              Chat
            </TabsTrigger>
          </TabsList>
        )}

        <TabsContent value="participants" className="flex min-h-0 flex-col">
          <ParticipantList people={people} me={chat.me} />
        </TabsContent>

        {/* Stays mounted, so a half-written message survives a tab switch. */}
        <TabsContent
          value="chat"
          keepMounted
          className="flex min-h-0 min-w-0 flex-col data-hidden:hidden"
          {...(isWide && regionProps)}
        >
          {isEmpty ? (
            <NoMessages isAlone={people.length === 1} />
          ) : (
            <MessageList
              state={snapshot}
              chat={chat}
              demoMessages={demoMessages}
              onRemoveDemo={() => setDemoMessages([])}
            />
          )}
          <TypingLine people={snapshot.typing} />
          <Composer
            onSend={chat.send}
            onTyping={chat.typing}
            onAddDemo={addDemo}
          />
        </TabsContent>
      </Tabs>
    </>
  )
}
