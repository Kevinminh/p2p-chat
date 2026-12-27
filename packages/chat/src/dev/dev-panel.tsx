import { useSyncExternalStore } from "react"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@workspace/ui/components/tabs"
import { getLog, subscribeToLog } from "../log"
import type { Chat } from "../state/chat"
import { LogView } from "./log-view"
import { StatusView } from "./status-view"

export function DevPanel({ chat }: { chat?: Chat }) {
  const entries = useSyncExternalStore(subscribeToLog, getLog)

  return (
    <Tabs defaultValue="status" className="h-full gap-0">
      <TabsList className="mx-3 mt-2 shrink-0" aria-label="Developer tools">
        <TabsTrigger value="status">Status</TabsTrigger>
        <TabsTrigger value="log">Log ({entries.length})</TabsTrigger>
      </TabsList>
      <TabsContent value="status" className="min-h-0 overflow-y-auto p-3">
        {chat ? (
          <StatusView chat={chat} />
        ) : (
          <p className="text-muted-foreground">
            Join the chat to see the connections.
          </p>
        )}
      </TabsContent>
      <TabsContent value="log" className="min-h-0 overflow-y-auto">
        <LogView entries={entries} />
      </TabsContent>
    </Tabs>
  )
}
