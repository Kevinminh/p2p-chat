import {
  lazy,
  Suspense,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react"
import { cn } from "@workspace/ui/lib/utils"
import { JoinForm } from "./components/join-form"
import { WaitingScreen } from "./components/waiting-screen"
import { DevTools } from "./dev/dev-tools"
import type { ChatExtras, DevSwitch } from "./extras"
import { previewsFrom } from "./previews/get-preview"
import { joinRoom } from "./rtc/room"
import { createChat, type Chat } from "./state/chat"

/** The panel is most of the code, and the join screen doesn't need it. */
const loadPanel = () => import("./components/chat-panel")
const ChatPanel = lazy(async () => ({ default: (await loadPanel()).ChatPanel }))

export type ChatRoomProps = ChatExtras & {
  /** Everyone who gives the same name ends up in the same chat. */
  roomName: string
  /** The WebSocket address of the signaling server. */
  signalingUrl: string
  /** Where to ask what is behind a link. Without it, links have no preview. */
  linkPreviewUrl?: string
  /** A button in the corner that opens the connection details and the log. */
  devTools?: boolean
  /** Your own switches in the panel of `devTools`. */
  devSwitches?: DevSwitch[]
}

/** Before there is a chat, nothing can change. */
const noChanges = () => () => {}

/**
 * The join screen, and then the chat. Who can't get in yet waits on a screen in
 * between. It fills the element around it. It only
 * works in a browser, so don't render it on a server.
 */
export function ChatRoom(props: ChatRoomProps) {
  // Another room or server is another chat, so start again.
  return <Room key={`${props.signalingUrl} ${props.roomName}`} {...props} />
}

function Room(props: ChatRoomProps) {
  const { roomName, signalingUrl, linkPreviewUrl, ...rest } = props
  const { devTools, devSwitches, ...extras } = rest

  // The tab remembers who joined, so a refresh goes straight back into the room.
  // Other tabs have their own storage, so they can join with another name.
  const storageKey = `joined:${roomName}`
  const [name, setName] = useState(() => sessionStorage.getItem(storageKey))
  const [chat, setChat] = useState<Chat>()
  // This stays true, so whoever was in the chat keeps it when the server goes down.
  const hasJoined = useSyncExternalStore(
    chat?.subscribe ?? noChanges,
    () => chat?.getSnapshot().hasJoined ?? false
  )

  // Get the panel while someone types their name, so joining is instant.
  useEffect(() => {
    loadPanel().catch(() => {}) // Joining tries again.
  }, [])

  useEffect(() => {
    if (!name) return
    const getPreview = linkPreviewUrl ? previewsFrom(linkPreviewUrl) : undefined
    const joined = createChat(
      name,
      roomName,
      joinRoom(signalingUrl),
      getPreview
    )
    setChat(joined)
    return () => {
      joined.leave()
      setChat(undefined)
    }
  }, [name, roomName, signalingUrl, linkPreviewUrl])

  const join = (newName: string) => {
    sessionStorage.setItem(storageKey, newName)
    setName(newName)
  }

  const leave = () => {
    sessionStorage.removeItem(storageKey)
    setName(null)
  }

  return (
    <div className="flex size-full flex-col lg:has-data-[dock=right]:flex-row">
      <div
        className={cn(
          "bg-backdrop flex min-h-0 w-full min-w-0 flex-1 items-center justify-center",
          hasJoined ? "sm:max-md:p-6" : "overflow-y-auto p-4"
        )}
      >
        {chat && hasJoined ? (
          <div className="flex size-full flex-col overflow-hidden bg-card text-card-foreground sm:max-md:h-196 sm:max-md:max-h-full sm:max-md:w-96 sm:max-md:rounded-[10px] sm:max-md:shadow-lg">
            <Suspense>
              <ChatPanel chat={chat} onLeave={leave} {...extras} />
            </Suspense>
          </div>
        ) : chat ? (
          <WaitingScreen chat={chat} onCancel={leave} />
        ) : (
          !name && (
            <JoinForm
              roomName={roomName}
              hasLinkPreviews={linkPreviewUrl !== undefined}
              hasSuggestions={extras.suggestionsUrl !== undefined}
              onJoin={join}
            />
          )
        )}
      </div>
      {devTools && (
        <DevTools
          chat={chat}
          hasSuggestions={extras.suggestionsUrl !== undefined}
          switches={devSwitches}
        />
      )}
    </div>
  )
}
