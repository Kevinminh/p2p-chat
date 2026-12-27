import { useSyncExternalStore, type ReactNode } from "react"
import { Badge } from "@workspace/ui/components/badge"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import type { LinkInfo } from "../rtc/inspect"
import type { Chat } from "../state/chat"
import { useRoomInfo } from "./use-room-info"

export function StatusView({ chat }: { chat: Chat }) {
  const snapshot = useSyncExternalStore(chat.subscribe, chat.getSnapshot)
  const info = useRoomInfo(chat)
  const messages = Object.values(snapshot.messages)

  return (
    <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
      <InfoCard
        title="Signaling server"
        state={snapshot.online ? "connected" : "not connected"}
        isGood={snapshot.online}
        facts={{
          Address: info?.server.url,
          WebSocket: info?.server.state,
          "TURN server": info && (info.server.hasTurn ? "available" : "none"),
          Task: "Introduces people. Never sees a message",
        }}
      />
      <InfoCard
        title="This browser"
        facts={{
          Room: chat.roomName,
          "Your name": chat.me.name,
          "Your id": chat.me.id,
          "Connected to": count(snapshot.others.length, "person", "people"),
          Messages: `${messages.length}, ${messages.filter((m) => m.deleted).length} deleted`,
          "Message clock": snapshot.clock,
        }}
      />
      {info?.links.map((link) => (
        <LinkCard key={link.peer.id} link={link} />
      ))}
    </div>
  )
}

function LinkCard({ link }: { link: LinkInfo }) {
  const { peer, path, roundTripMs } = link
  return (
    <InfoCard
      title={peer.name}
      state={link.connection}
      isGood={link.connection === "connected" && link.channel === "open"}
      facts={{
        "Data channel": link.channel,
        ICE: link.ice,
        "Called by": link.weCalled ? "you" : peer.name,
        Path:
          path &&
          `${isRelay(path) ? "through a TURN server" : "direct"}, ${path.protocol.toUpperCase()}`,
        "Your address": path && describeCandidate(path.local),
        "Their address": path && describeCandidate(path.remote),
        "Round trip":
          roundTripMs === undefined
            ? undefined
            : `${roundTripMs.toFixed(0)} ms`,
        Sent: traffic(link.messagesSent, link.bytesSent),
        Received: traffic(link.messagesReceived, link.bytesReceived),
      }}
    />
  )
}

type InfoCardProps = {
  title: string
  state?: string
  isGood?: boolean
  /** Facts without a value are not known yet. */
  facts: Record<string, ReactNode>
}

function InfoCard({ title, state, isGood, facts }: InfoCardProps) {
  return (
    <Card size="sm" role="group" aria-label={title}>
      <CardHeader>
        <CardTitle className="truncate">{title}</CardTitle>
        {state && (
          <CardAction>
            <Badge variant={isGood ? "default" : "destructive"}>{state}</Badge>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          {Object.entries(facts).map(([name, value]) => (
            <div key={name} className="contents">
              <dt className="text-muted-foreground">{name}</dt>
              <dd className="min-w-0 break-words tabular-nums">
                {value ?? "–"}
              </dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  )
}

const isRelay = ({ local, remote }: NonNullable<LinkInfo["path"]>) =>
  local === "relay" || remote === "relay"

/** The kind of ICE candidate. The address itself stays hidden. */
function describeCandidate(type: string) {
  const meaning: Record<string, string | undefined> = {
    host: "own network",
    srflx: "public, found with STUN",
    prflx: "found while connecting",
    relay: "TURN server",
  }
  return `${type} (${meaning[type] ?? "unknown"})`
}

const count = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`

function traffic(messages?: number, bytes?: number) {
  if (messages === undefined || bytes === undefined) return
  const size =
    bytes < 1000 ? `${bytes} bytes` : `${(bytes / 1000).toFixed(1)} kB`
  return `${count(messages, "event", "events")}, ${size}`
}
