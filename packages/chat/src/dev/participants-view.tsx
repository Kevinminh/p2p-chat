import { useSyncExternalStore } from "react"
import { Badge } from "@workspace/ui/components/badge"
import { PersonAvatar } from "../components/person-avatar"
import type { LinkInfo, RoomInfo } from "../rtc/inspect"
import type { History } from "../rtc/attempts"
import type { Chat } from "../state/chat"
import type { Syncs } from "../state/sync-check"
import { AttemptsView } from "./attempts-view"
import {
  describeCandidate,
  describeState,
  describeTraffic,
  isRelayed,
} from "./describe-link"
import { describePeople } from "./describe-room"
import { describeSync } from "./describe-sync"
import { Facts } from "./facts"
import { StateLabel } from "./state-label"

type Props = { chat: Chat; info?: RoomInfo; syncs: Syncs }

/** Our connection to each other person: first if it works, then the details. */
export function ParticipantsView({ chat, info, syncs }: Props) {
  const { messages } = useSyncExternalStore(chat.subscribe, chat.getSnapshot)
  if (!info) return null
  const historyOf = (id: string) =>
    info.histories.find((history) => history.peer.id === id)
  const { others, withoutLink } = describePeople(info)
  if (others.length === 0)
    return <p className="p-4 text-muted-foreground">Nobody else is here yet.</p>

  return (
    <ul className="divide-y">
      {info.links.map((link) => (
        <li key={link.peer.id} aria-label={link.peer.name} className="p-4">
          <Participant
            link={link}
            history={historyOf(link.peer.id)}
            sameChat={describeSync(
              syncs[link.peer.id],
              Object.keys(messages).length
            )}
          />
        </li>
      ))}
      {withoutLink.map((peer) => (
        <li key={peer.id} aria-label={peer.name} className="p-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Name>{peer.name}</Name>
            <StateLabel tone="bad">No connection</StateLabel>
            {info.server.state !== "open" && (
              <span className="text-muted-foreground">May have left</span>
            )}
          </div>
          <Attempts history={historyOf(peer.id)} />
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

/** Only the newcomer calls, so we may not know that someone tried. */
const Attempts = ({ history }: { history?: History }) =>
  history ? (
    <AttemptsView history={history} />
  ) : (
    <p className="mt-4 text-muted-foreground">
      No call from them has arrived here.
    </p>
  )

type ParticipantProps = {
  link: LinkInfo
  history?: History
  sameChat: ReturnType<typeof describeSync>
}

function Participant({ link, history, sameChat }: ParticipantProps) {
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
        {state.tone === "good" && (
          <StateLabel tone={sameChat.tone}>{sameChat.text}</StateLabel>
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
      <Attempts history={history} />
    </>
  )
}
