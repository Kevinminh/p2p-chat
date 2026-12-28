import type { LogEntry } from "../log"
import { withoutAddresses } from "../rtc/attempts"
import type { RoomInfo } from "../rtc/inspect"
import type { ChatSnapshot } from "../state/chat"
import type { Syncs } from "../state/sync-check"

type Input = {
  roomName: string
  me: { id: string; name: string }
  snapshot: ChatSnapshot
  info?: RoomInfo
  syncs: Syncs
  entries: LogEntry[]
  browser: string
  now: number
}

/**
 * Everything another developer needs to find a problem, as JSON. People paste it
 * anywhere, so it picks what goes in: no message text, drafts or network addresses. It
 * does have the names of the people and the room.
 */
export function makeReport(input: Input) {
  const { roomName, me, snapshot, info, syncs, entries, browser, now } = input
  const { online, isDemoOutage, isOffline, isBehindFirewall } = snapshot
  const { connectedTo } = snapshot
  const messages = Object.values(snapshot.messages)
  const time = (at: number) => new Date(at).toISOString()

  return JSON.stringify(
    {
      madeAt: time(now),
      browser,
      room: roomName,
      me,
      status: { online, isDemoOutage, isOffline, isBehindFirewall },
      server: info && {
        ...info.server,
        url: withoutAddresses(info.server.url),
      },
      messages: {
        count: messages.length,
        deleted: messages.filter((message) => message.deleted).length,
        clock: snapshot.clock,
      },
      membersOnServer: info?.members,
      others: snapshot.others,
      connectedTo,
      connections: info?.links,
      sameChat: syncs,
      attempts: info?.histories.map(({ attempts, ...history }) => ({
        ...history,
        attempts: attempts.map((attempt) => ({
          ...attempt,
          startedAt: time(attempt.startedAt),
        })),
      })),
      log: entries.map(({ at, source, text, data, isWarning }) => ({
        at: time(at),
        source,
        text: withoutAddresses(text),
        ...(isWarning && { isWarning }),
        // The rest is complete chat events and drafts. Only errors are a text.
        ...(isWarning &&
          typeof data === "string" && { error: withoutAddresses(data) }),
      })),
    },
    null,
    2
  )
}
