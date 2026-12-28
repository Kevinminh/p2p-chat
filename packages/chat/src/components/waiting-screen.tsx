import { useSyncExternalStore } from "react"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Spinner } from "@workspace/ui/components/spinner"
import type { Chat, ChatSnapshot } from "../state/chat"

/**
 * For a newcomer, until the signaling server lets them in. That is usually so quick
 * that the screen would only flash, so it appears after a moment.
 */
export function WaitingScreen({
  chat,
  onCancel,
}: {
  chat: Chat
  onCancel: () => void
}) {
  const snapshot = useSyncExternalStore(chat.subscribe, chat.getSnapshot)
  const { title, description } = describe(snapshot, chat.roomName)

  return (
    <Card className="w-full max-w-sm animate-in shadow-lg delay-300 fill-mode-backwards [--card-spacing:--spacing(7)] fade-in">
      <CardHeader
        role="status"
        className="justify-items-center text-center wrap-anywhere"
      >
        <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Spinner aria-hidden className="size-6" />
        </div>
        <CardTitle className="max-w-full text-xl font-semibold">
          <h1>{title}</h1>
        </CardTitle>
        <CardDescription className="text-balance">
          {description}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button
          variant="outline"
          className="h-11 w-full text-base"
          onClick={onCancel}
        >
          Cancel
        </Button>
      </CardContent>
    </Card>
  )
}

function describe(snapshot: ChatSnapshot, roomName: string) {
  if (snapshot.isOffline)
    return {
      title: "This tab is offline",
      description: `You will join ${roomName} when DEV mode puts it back online.`,
    }
  if (!snapshot.isUnreachable)
    return {
      title: "Connecting…",
      description: `You are about to join ${roomName}.`,
    }
  return {
    title: "Waiting to join",
    description: `${
      snapshot.isDemoOutage
        ? "The server is down for a demo, for two minutes at most."
        : "We can't reach the server right now."
    } Keep this page open, and you will join ${roomName} as soon as it is back.`,
  }
}
