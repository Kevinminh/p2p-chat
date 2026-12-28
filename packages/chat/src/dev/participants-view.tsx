import { Badge } from "@workspace/ui/components/badge"
import { PersonAvatar } from "../components/person-avatar"
import type { LinkInfo, RoomInfo } from "../rtc/inspect"
import {
  describeCandidate,
  describeState,
  describeTraffic,
  isRelayed,
} from "./describe-link"
import { describePeople } from "./describe-room"
import { Facts } from "./facts"
import { StateLabel } from "./state-label"

/** Our connection to each other person: first if it works, then the details. */
export function ParticipantsView({ info }: { info?: RoomInfo }) {
  if (!info) return null
  const { others, withoutLink } = describePeople(info)
  if (others.length === 0)
    return <p className="p-4 text-muted-foreground">Nobody else is here yet.</p>

  return (
    <ul className="divide-y">
      {info.links.map((link) => (
        <li key={link.peer.id} aria-label={link.peer.name} className="p-4">
          <Participant link={link} />
        </li>
      ))}
      {withoutLink.map((peer) => (
        <li
          key={peer.id}
          aria-label={peer.name}
          className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4"
        >
          <Name>{peer.name}</Name>
          <StateLabel tone="bad">No connection</StateLabel>
          {info.server.state !== "open" && (
            <span className="text-muted-foreground">May have left</span>
          )}
        </li>
      ))}
    </ul>
  )
}

const Name = ({ children: name }: { children: string }) => (
  <span className="flex min-w-0 items-center gap-2.5 text-base font-semibold">
    <PersonAvatar name={name} />
    <span className="truncate">{name}</span>
  </span>
)

function Participant({ link }: { link: LinkInfo }) {
  const { peer, path, roundTripMs } = link
  const state = describeState(link)

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Name>{peer.name}</Name>
        <StateLabel tone={state.tone}>{state.text}</StateLabel>
        {path && (
          <Badge variant={isRelayed(link) ? "default" : "secondary"}>
            {isRelayed(link) ? "Through TURN server" : "Direct"}
          </Badge>
        )}
        {roundTripMs !== undefined && (
          <span className="text-muted-foreground tabular-nums">
            {roundTripMs.toFixed(0)} ms round trip
          </span>
        )}
      </div>
      <Facts
        facts={{
          "Your address": describeCandidate(path?.local),
          "Their address": describeCandidate(path?.remote),
          Protocol: path?.protocol.toUpperCase(),
          "Called by": link.weCalled ? "You" : peer.name,
          Sent: describeTraffic(link.messagesSent, link.bytesSent),
          Received: describeTraffic(link.messagesReceived, link.bytesReceived),
          "Data channel": link.channel,
          ICE: link.ice,
        }}
      />
    </>
  )
}
