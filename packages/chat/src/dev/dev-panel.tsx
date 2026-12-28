import { useSyncExternalStore } from "react"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@workspace/ui/components/tabs"
import { getLog, subscribeToLog } from "../log"
import type { DevSwitch } from "../extras"
import type { Chat } from "../state/chat"
import { JevView } from "./jev-view"
import { LogView } from "./log-view"
import { ParticipantsView } from "./participants-view"
import { StatusView } from "./status-view"
import { useRoomInfo } from "./use-room-info"
import { useSyncs } from "./use-syncs"

export type DevPanelProps = {
  chat?: Chat
  hasSuggestions: boolean
  switches?: DevSwitch[]
}

/** Its layout follows its own width, because it can be at the bottom or on the right. */
export function DevPanel({ chat, hasSuggestions, switches }: DevPanelProps) {
  const entries = useSyncExternalStore(subscribeToLog, getLog)
  const info = useRoomInfo(chat)
  const syncs = useSyncs(chat)

  return (
    <Tabs defaultValue="status" className="@container h-full gap-0">
      {/* On the right, it is as high as the header of the chat next to it. */}
      <div className="h-9 shrink-0 border-b px-2 lg:in-data-[dock=right]:h-15.5">
        <TabsList
          variant="line"
          className="h-full!"
          aria-label="Developer tools"
        >
          <TabsTrigger value="status">Status</TabsTrigger>
          <TabsTrigger value="participants">Participants</TabsTrigger>
          {hasSuggestions && <TabsTrigger value="jev">Jev</TabsTrigger>}
          <TabsTrigger value="log">
            Log{" "}
            <span className="text-xs text-muted-foreground tabular-nums">
              {entries.length}
            </span>
          </TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="status" className="min-h-0 overflow-y-auto">
        {chat ? (
          <StatusView
            chat={chat}
            info={info}
            syncs={syncs}
            switches={switches}
          />
        ) : (
          <NotJoined />
        )}
      </TabsContent>
      <TabsContent value="participants" className="min-h-0 overflow-y-auto">
        {chat ? (
          <ParticipantsView chat={chat} info={info} syncs={syncs} />
        ) : (
          <NotJoined />
        )}
      </TabsContent>
      {hasSuggestions && (
        <TabsContent value="jev" className="min-h-0 overflow-y-auto">
          {chat ? <JevView /> : <NotJoined />}
        </TabsContent>
      )}
      <TabsContent value="log" className="min-h-0 overflow-y-auto">
        <LogView entries={entries} />
      </TabsContent>
    </Tabs>
  )
}

const NotJoined = () => (
  <p className="p-4 text-muted-foreground">Join the chat to see this.</p>
)
