import { useId, useSyncExternalStore, type ReactNode } from "react"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@workspace/ui/components/field"
import { Switch } from "@workspace/ui/components/switch"
import type { Peer } from "@workspace/protocol/room"
import type { DevSwitch } from "../extras"
import type { RoomInfo } from "../rtc/inspect"
import type { TurnState } from "../rtc/turn-test"
import type { Chat, ChatSnapshot } from "../state/chat"
import type { Syncs } from "../state/sync-check"
import { CopyReport } from "./copy-report"
import { describeMesh, describePeople } from "./describe-room"
import { describeSyncs } from "./describe-sync"
import { Facts } from "./facts"
import { StateLabel, type Tone } from "./state-label"

type StatusViewProps = {
  chat: Chat
  info?: RoomInfo
  syncs: Syncs
  switches?: DevSwitch[]
}

/** Does everything work? The connection to each person has its own tab. */
export function StatusView({
  chat,
  info,
  syncs,
  switches = [],
}: StatusViewProps) {
  const snapshot = useSyncExternalStore(chat.subscribe, chat.getSnapshot)
  const { online, isDemoOutage, isOffline, isBehindFirewall } = snapshot
  const { messages, clock, others, connectedTo } = snapshot
  const serverState = online
    ? "Connected"
    : isDemoOutage
      ? "Down for a demo"
      : "Not connected"
  const sameChat = describeSyncs(others, syncs)
  const all = Object.values(messages)
  const deleted = all.filter((message) => message.deleted).length

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="grid gap-2 @2xl:grid-cols-2 @5xl:grid-cols-5">
        <Tile title="Signaling server" note="Introduces people to each other">
          <StateLabel tone={online ? "good" : "bad"}>{serverState}</StateLabel>
        </Tile>
        {info && (
          <>
            <PeopleTile info={info} />
            <MeshTile info={info} connectedTo={connectedTo} />
            <TurnTile state={info.server.turn} />
          </>
        )}
        <Tile title="Same chat" note="Your messages, compared with theirs">
          <StateLabel tone={sameChat.tone}>{sameChat.text}</StateLabel>
        </Tile>
      </div>
      <div className="grid gap-4 empty:hidden @2xl:grid-cols-2 @5xl:grid-cols-4">
        {chat.demo && (
          <>
            <DemoSwitch
              label="Take this tab offline"
              note="As if you lose your Wi-Fi. Write something, and the others get it when you are back."
              isOn={isOffline}
              onChange={chat.demo.setOffline}
            />
            <DemoSwitch
              label="Put this tab behind a strict firewall"
              note={
                info && !info.server.hasTurn443
                  ? "Only port 443 stays open. There is no TURN server on that port here, so you can't reach anyone."
                  : "Only port 443 stays open, so your connections go through the TURN server. Everyone connects again."
              }
              isOn={isBehindFirewall}
              onChange={chat.demo.setFirewall}
              disabled={!online}
            />
            <DemoSwitch
              label="Take the signaling server down"
              note="For everyone on this site, for two minutes at most. Newcomers can't join, but people who are connected can keep chatting."
              isOn={isDemoOutage}
              onChange={chat.demo.setOutage}
              disabled={isOffline}
            />
          </>
        )}
        {switches.map((props) => (
          <DemoSwitch key={props.label} {...props} />
        ))}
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
      <CopyReport chat={chat} info={info} />
    </div>
  )
}

function DemoSwitch(props: DevSwitch & { disabled?: boolean }) {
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

function PeopleTile({ info }: { info: RoomInfo }) {
  const { others, connected, notConnected, relayed } = describePeople(info)
  const paths = `${connected.length - relayed} direct, ${relayed} through TURN`
  const problem = `Not connected: ${names(notConnected)}`
  // Then nobody tells us who left, so they may not be here anymore.
  const isOld = info.server.state !== "open"

  return (
    <Tile
      title="Participants"
      note={
        notConnected.length === 0
          ? paths
          : `${paths}. ${problem}${isOld ? " (may have left)" : ""}`
      }
    >
      {others.length === 0 ? (
        <span className="font-medium">Nobody else yet</span>
      ) : (
        <StateLabel tone={notConnected.length === 0 ? "good" : "waiting"}>
          {connected.length} of {others.length} connected
        </StateLabel>
      )}
    </Tile>
  )
}

type MeshTileProps = {
  info: RoomInfo
  connectedTo: ChatSnapshot["connectedTo"]
}

/** This app always uses a mesh, but not everyone may reach everyone. */
function MeshTile({ info, connectedTo }: MeshTileProps) {
  const mesh = describeMesh(info, connectedTo)
  const note = [
    `Connections: ${mesh.ours} yours, ${mesh.connected} of ${mesh.total} in the room`,
    mesh.missing.length > 0 &&
      `Missing: ${mesh.missing.map((pair) => names(pair, " and ")).join(", ")}`,
    mesh.unknown > 0 && `Unknown: ${mesh.unknown}`,
  ]

  return (
    <Tile title="Connection type" note={note.filter(Boolean).join(". ")}>
      {mesh.hasGap ? (
        <StateLabel tone="waiting">Incomplete mesh (P2P)</StateLabel>
      ) : (
        <span className="font-medium">
          {mesh.isComplete ? "Full mesh (P2P)" : "Mesh (P2P)"}
        </span>
      )}
    </Tile>
  )
}

const names = (people: Peer[], separator = ", ") =>
  people.map((peer) => peer.name).join(separator)

const TURN: Record<TurnState, { tone: Tone; text: string; note: string }> = {
  unknown: {
    tone: "waiting",
    text: "Not tested",
    note: "Tested when this tab is online",
  },
  none: {
    tone: "waiting",
    text: "Not set up",
    note: "Without it, only direct connections work",
  },
  testing: {
    tone: "waiting",
    text: "Testing",
    note: "Sending a test message through it",
  },
  works: {
    tone: "good",
    text: "Works",
    note: "A test message got through. Tested every minute.",
  },
  fails: {
    tone: "bad",
    text: "Not working",
    note: "We have its address, but a test message didn't get through",
  },
}

function TurnTile({ state }: { state: TurnState }) {
  const { tone, text, note } = TURN[state]
  return (
    <Tile title="TURN server" note={note}>
      <StateLabel tone={tone}>{text}</StateLabel>
    </Tile>
  )
}

type TileProps = { title: string; note: string; children: ReactNode }

function Tile({ title, note, children }: TileProps) {
  return (
    <div
      role="group"
      aria-label={title}
      className="flex items-center justify-between gap-x-3 gap-y-1 rounded-md border px-3 py-2 @2xl:flex-col @2xl:items-start"
    >
      <div className="@2xl:contents">
        <p className="text-xs text-muted-foreground">{title}</p>
        <p className="text-xs text-muted-foreground @2xl:order-last">{note}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}
