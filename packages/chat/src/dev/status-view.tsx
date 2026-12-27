import { useSyncExternalStore, type ReactNode } from "react"
import type { LinkInfo, RoomInfo } from "../rtc/inspect"
import type { Chat } from "../state/chat"
import { describeState, isRelayed } from "./describe-link"
import { Facts } from "./facts"
import { StateLabel } from "./state-label"

/** Does everything work? The connection to each person has its own tab. */
export function StatusView({ chat, info }: { chat: Chat; info?: RoomInfo }) {
  const { online, messages, clock } = useSyncExternalStore(
    chat.subscribe,
    chat.getSnapshot
  )
  const all = Object.values(messages)
  const deleted = all.filter((message) => message.deleted).length

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="grid gap-2 sm:grid-cols-3">
        <Tile title="Signaling server" note="Introduces people to each other">
          <StateLabel tone={online ? "good" : "bad"}>
            {online ? "Connected" : "Not connected"}
          </StateLabel>
        </Tile>
        <PeopleTile links={info?.links ?? []} />
        <Tile title="TURN server" note="For when there is no direct path">
          {info && (
            <StateLabel tone={info.server.hasTurn ? "good" : "waiting"}>
              {info.server.hasTurn ? "Available" : "Not set up"}
            </StateLabel>
          )}
        </Tile>
      </div>
      <Facts
        facts={{
          Room: chat.roomName,
          "Your name": chat.me.name,
          Messages: `${all.length}, ${deleted} deleted`,
          "Message clock": clock,
          "Signaling address": info?.server.url,
          "Your id": chat.me.id,
        }}
      />
    </div>
  )
}

function PeopleTile({ links }: { links: LinkInfo[] }) {
  const connected = links.filter((link) => describeState(link).tone === "good")
  const relayed = connected.filter(isRelayed).length
  const isComplete = connected.length === links.length

  return (
    <Tile
      title="Participants"
      note={`${connected.length - relayed} direct, ${relayed} through TURN`}
    >
      {links.length === 0 ? (
        <span className="font-medium">Nobody else yet</span>
      ) : (
        <StateLabel tone={isComplete ? "good" : "waiting"}>
          {connected.length} of {links.length} connected
        </StateLabel>
      )}
    </Tile>
  )
}

type TileProps = { title: string; note: string; children: ReactNode }

function Tile({ title, note, children }: TileProps) {
  return (
    <div
      role="group"
      aria-label={title}
      className="flex items-center justify-between gap-x-3 gap-y-1 rounded-md border px-3 py-2 sm:flex-col sm:items-start"
    >
      <div className="sm:contents">
        <p className="text-xs text-muted-foreground">{title}</p>
        <p className="text-xs text-muted-foreground sm:order-last">{note}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}
