import { createFileRoute } from "@tanstack/react-router"
import { ChatRoom } from "@workspace/chat"
import { useDemo } from "@/demo/use-demo"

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
  const demo = useDemo()

  return (
    <main className="h-dvh">
      <ChatRoom
        roomName={room}
        signalingUrl={signalingUrl()}
        linkPreviewUrl="/api/link-preview"
        suggestionsUrl="/api/suggest-action"
        devTools
        themes
        {...demo}
      />
    </main>
  )
}

/** The same computer that serves this page, unless told otherwise. */
const signalingUrl = () =>
  import.meta.env.VITE_SIGNALING_URL ?? `ws://${location.hostname}:8787`
