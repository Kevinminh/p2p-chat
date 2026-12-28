import type { Peer } from "@workspace/protocol/room"
import type { RoomInfo } from "../rtc/inspect"
import type { ChatSnapshot } from "../state/chat"
import { describeState, isRelayed } from "./describe-link"

type People = Pick<RoomInfo, "members" | "links">

/**
 * Everyone else in the room, and which of them we can talk to. The server knows who is
 * here. Without the server, people we are still connected to count as well.
 */
export function describePeople({ members, links }: People) {
  const everyone = new Map<string, Peer>()
  for (const peer of [...members, ...links.map((link) => link.peer)])
    everyone.set(peer.id, peer)
  const others = [...everyone.values()]
  const working = links.filter((link) => describeState(link).tone === "good")
  const isConnected = (peer: Peer) =>
    working.some((link) => link.peer.id === peer.id)

  return {
    others,
    connected: others.filter(isConnected),
    notConnected: others.filter((peer) => !isConnected(peer)),
    /** We are not even trying: it failed, and the next call has to come from them. */
    withoutLink: others.filter(
      (peer) => !links.some((link) => link.peer.id === peer.id)
    ),
    relayed: working.filter(isRelayed).length,
  }
}

/**
 * Every pair of people should share a connection. We see our own, and the others say
 * who they are connected to. We don't know about two people who both can't reach us.
 */
export function describeMesh(
  people: People,
  connectedTo: ChatSnapshot["connectedTo"]
) {
  const { others, connected, notConnected } = describePeople(people)
  const between = { connected: 0, unknown: 0 }
  const missing: [Peer, Peer][] = []

  others.forEach((a, index) => {
    for (const b of others.slice(index + 1)) {
      const reports = [
        connectedTo[a.id]?.includes(b.id),
        connectedTo[b.id]?.includes(a.id),
      ]
      // Both ends have to see it as open.
      if (reports.includes(false)) missing.push([a, b])
      else if (reports.includes(true)) between.connected++
      else between.unknown++
    }
  })

  return {
    ours: connected.length,
    connected: connected.length + between.connected,
    total: (others.length * (others.length + 1)) / 2,
    unknown: between.unknown,
    /** The pairs without us. Our own are in the participants tile. */
    missing,
    isComplete: notConnected.length + missing.length + between.unknown === 0,
    hasGap: notConnected.length + missing.length > 0,
  }
}
