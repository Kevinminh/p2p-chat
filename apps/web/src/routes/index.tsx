import { createFileRoute } from "@tanstack/react-router"
import { ChatRoom } from "@workspace/chat"

const DEFAULT_ROOM = "Status meeting standup"

export const Route = createFileRoute("/")({
  // WebRTC only exists in the browser, so there is nothing to render before.
  ssr: false,
  validateSearch: (search): { room?: string } =>
    search.room ? { room: String(search.room) } : {},
  component: App,
})

function App() {
  const { room = DEFAULT_ROOM } = Route.useSearch()

  return (
    <main className="h-dvh">
      <ChatRoom roomName={room} signalingUrl={signalingUrl()} />
    </main>
  )
}

/** The same computer that serves this page, unless told otherwise. */
const signalingUrl = () =>
  import.meta.env.VITE_SIGNALING_URL ?? `ws://${location.hostname}:8787`
