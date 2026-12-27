import { useId, useSyncExternalStore, type ReactNode } from "react"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@workspace/ui/components/field"
import { Switch } from "@workspace/ui/components/switch"
import type { LinkInfo, RoomInfo } from "../rtc/inspect"
import type { Chat } from "../state/chat"
import { describeState, isRelayed } from "./describe-link"
import { Facts } from "./facts"
import { StateLabel } from "./state-label"

/** Does everything work? The connection to each person has its own tab. */
export function StatusView({ chat, info }: { chat: Chat; info?: RoomInfo }) {
  const { online, isDemoOutage, isOffline, messages, clock } =
    useSyncExternalStore(chat.subscribe, chat.getSnapshot)
  const serverState = online
    ? "Connected"
    : isDemoOutage
      ? "Down for a demo"
      : "Not connected"
  const all = Object.values(messages)
  const deleted = all.filter((message) => message.deleted).length

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Tile title="Signaling server" note="Introduces people to each other">
          <StateLabel tone={online ? "good" : "bad"}>{serverState}</StateLabel>
        </Tile>
        <PeopleTile links={info?.links ?? []} />
        <MeshTile links={info?.links ?? []} />
        <Tile title="TURN server" note="For when there is no direct path">
          {info && (
            <StateLabel tone={info.server.hasTurn ? "good" : "waiting"}>
              {info.server.hasTurn ? "Available" : "Not set up"}
            </StateLabel>
          )}
        </Tile>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <DemoSwitch
          label="Take this tab offline"
          note="As if you lose your Wi-Fi. Write something, and the others get it when you are back."
          isOn={isOffline}
          onChange={chat.setOffline}
        />
        <DemoSwitch
          label="Take the signaling server down"
          note="For everyone on this site, for two minutes at most. Newcomers can't join, but people who are connected can keep chatting."
          isOn={isDemoOutage}
          onChange={chat.setOutage}
          disabled={isOffline}
        />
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

type DemoSwitchProps = {
  label: string
  note: string
  isOn: boolean
  onChange: (isOn: boolean) => void
  disabled?: boolean
}

function DemoSwitch(props: DemoSwitchProps) {
  const { label, note, isOn, onChange, disabled } = props
  const id = useId()
  return (
    <Field orientation="horizontal" data-disabled={disabled}>
      <Switch
        id={id}
        aria-describedby={`${id}-note`}
        checked={isOn}
        onCheckedChange={(checked) => onChange(checked)}
        disabled={disabled}
      />
      <FieldContent>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <FieldDescription id={`${id}-note`}>{note}</FieldDescription>
      </FieldContent>
    </Field>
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

/** This app always uses a mesh, so only the numbers change. */
function MeshTile({ links }: { links: LinkInfo[] }) {
  const ours = links.filter((link) => describeState(link).tone === "good")
  // Everyone has a connection to everyone else, and two people share each one.
  const people = ours.length + 1
  const inRoom = (people * (people - 1)) / 2

  return (
    <Tile
      title="Connection type"
      note={`Connections: ${ours.length} yours, ${inRoom} in the room`}
    >
      <span className="font-medium">Full mesh (P2P)</span>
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
