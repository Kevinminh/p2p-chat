import { useEffect, useState } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { cn } from "@workspace/ui/lib/utils"
import { createChat, type Chat } from "@/chat/chat"
import { ChatPanel } from "@/components/chat-panel"
import { JoinForm } from "@/components/join-form"
import { joinRoom } from "@/rtc/room"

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
  return <Room key={room} room={room} />
}

function Room({ room }: { room: string }) {
  // The tab remembers who joined, so a refresh goes straight back into the room.
  // Other tabs have their own storage, so they can join with another name.
  const storageKey = `joined:${room}`
  const [name, setName] = useState(() => sessionStorage.getItem(storageKey))
  const [chat, setChat] = useState<Chat>()

  useEffect(() => {
    if (!name) return
    const joined = createChat(name, room, joinRoom(signalingUrl()))
    setChat(joined)
    return () => {
      joined.leave()
      setChat(undefined)
    }
  }, [name, room])

  const join = (newName: string) => {
    sessionStorage.setItem(storageKey, newName)
    setName(newName)
  }

  const leave = () => {
    sessionStorage.removeItem(storageKey)
    setName(null)
  }

  if (name && !chat) return null

  return (
    <main
      className={cn(
        "bg-backdrop flex h-dvh items-center justify-center",
        chat ? "sm:max-md:p-6" : "overflow-y-auto p-4"
      )}
    >
      {chat ? (
        <div className="flex size-full flex-col overflow-hidden bg-card text-card-foreground sm:max-md:h-196 sm:max-md:max-h-full sm:max-md:w-96 sm:max-md:rounded-[10px] sm:max-md:shadow-lg">
          <ChatPanel chat={chat} onLeave={leave} />
        </div>
      ) : (
        <JoinForm roomName={room} onJoin={join} />
      )}
    </main>
  )
}

/** The same computer that serves this page, unless told otherwise. */
const signalingUrl = () =>
  import.meta.env.VITE_SIGNALING_URL ?? `ws://${location.hostname}:8787`
