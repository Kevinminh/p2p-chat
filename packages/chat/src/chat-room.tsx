import { useEffect, useState } from "react"
import { cn } from "@workspace/ui/lib/utils"
import { ChatPanel } from "./components/chat-panel"
import { JoinForm } from "./components/join-form"
import { joinRoom } from "./rtc/room"
import { createChat, type Chat } from "./state/chat"

export type ChatRoomProps = {
  /** Everyone who gives the same name ends up in the same chat. */
  roomName: string
  /** The WebSocket address of the signaling server. */
  signalingUrl: string
}

/**
 * The join screen, and then the chat. It fills the element around it. It only
 * works in a browser, so don't render it on a server.
 */
export function ChatRoom(props: ChatRoomProps) {
  // Another room or server is another chat, so start again.
  return <Room key={`${props.signalingUrl} ${props.roomName}`} {...props} />
}

function Room({ roomName, signalingUrl }: ChatRoomProps) {
  // The tab remembers who joined, so a refresh goes straight back into the room.
  // Other tabs have their own storage, so they can join with another name.
  const storageKey = `joined:${roomName}`
  const [name, setName] = useState(() => sessionStorage.getItem(storageKey))
  const [chat, setChat] = useState<Chat>()

  useEffect(() => {
    if (!name) return
    const joined = createChat(name, roomName, joinRoom(signalingUrl))
    setChat(joined)
    return () => {
      joined.leave()
      setChat(undefined)
    }
  }, [name, roomName, signalingUrl])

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
    <div
      className={cn(
        "bg-backdrop flex size-full items-center justify-center",
        chat ? "sm:max-md:p-6" : "overflow-y-auto p-4"
      )}
    >
      {chat ? (
        <div className="flex size-full flex-col overflow-hidden bg-card text-card-foreground sm:max-md:h-196 sm:max-md:max-h-full sm:max-md:w-96 sm:max-md:rounded-[10px] sm:max-md:shadow-lg">
          <ChatPanel chat={chat} onLeave={leave} />
        </div>
      ) : (
        <JoinForm roomName={roomName} onJoin={join} />
      )}
    </div>
  )
}
