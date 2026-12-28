import type { ChatEvent, Message } from "@workspace/protocol/chat"
import type { Peer } from "@workspace/protocol/room"
import { log, warn } from "../log"
import { fingerprint } from "./fingerprint"

/** Does someone have the same messages as we do? */
export type Sync = {
  state: "checking" | "same" | "different" | "no answer"
  /** How many messages they have, deleted ones too. */
  theirCount?: number
}
export type Syncs = Record<string, Sync | undefined>

type Fingerprint = Extract<ChatEvent, { type: "fingerprint" }>

type Options = {
  getOthers: () => Peer[]
  getMessages: () => Record<string, Message>
  ask: (peer: Peer) => void
}

const EVERY_MS = 3000
/** An older version of the app doesn't know the question, and never answers. */
const NO_ANSWER_MS = 6000

/**
 * Compares our messages with everyone we are connected to, while DEV mode is open.
 *
 * A message can be on its way while we compare, and that is not a mistake. A channel
 * keeps its order, so an answer to a new question comes after everything that was sent
 * before it. So it is only a difference when two questions in a row give the same two
 * fingerprints, and they don't match.
 */
export function createSyncCheck({ getOthers, getMessages, ask }: Options) {
  let syncs: Syncs = {}
  const listeners = new Set<() => void>()
  /** When we asked, for the people who have not answered yet. */
  const asked = new Map<string, number>()
  /** The two fingerprints of the last comparison that didn't match. */
  const mismatches = new Map<string, string>()
  let users = 0
  let timer: ReturnType<typeof setInterval>

  function set(id: string, sync: Sync | undefined) {
    const old = syncs[id]
    if (old?.state === sync?.state && old?.theirCount === sync?.theirCount)
      return
    syncs = { ...syncs, [id]: sync }
    for (const listener of listeners) listener()
  }

  function askEveryone() {
    for (const peer of getOthers()) {
      const since = asked.get(peer.id)
      if (since === undefined) {
        asked.set(peer.id, Date.now())
        if (!syncs[peer.id]) set(peer.id, { state: "checking" })
        ask(peer)
      } else if (Date.now() - since >= NO_ANSWER_MS) {
        // Don't ask again. If the answer still comes, we go on from there.
        set(peer.id, { state: "no answer" })
      }
    }
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    getSnapshot: () => syncs,
    /** Asks now and then, until you call what it returns. */
    start() {
      if (users++ === 0) {
        askEveryone()
        timer = setInterval(askEveryone, EVERY_MS)
      }
      return () => {
        if (--users === 0) clearInterval(timer)
      }
    },
    receive(peer: Peer, theirs: Fingerprint) {
      if (!asked.delete(peer.id)) return
      const messages = getMessages()
      const ours = fingerprint(messages)
      const theirCount = theirs.count
      const before = syncs[peer.id]?.state

      if (theirs.value === ours) {
        mismatches.delete(peer.id)
        if (before === "different")
          log("data channel", `same chat as ${peer.name} again`)
        return set(peer.id, { state: "same", theirCount })
      }
      const pair = `${ours} ${theirs.value}`
      const isLasting = mismatches.get(peer.id) === pair
      mismatches.set(peer.id, pair)
      // Until we are sure, the last thing we knew stays.
      const isKnown = before === "same" || before === "different"
      if (!isLasting)
        return set(peer.id, {
          state: isKnown ? before : "checking",
          theirCount,
        })
      if (before !== "different") {
        const ourCount = Object.keys(messages).length
        warn(
          "data channel",
          `different chat than ${peer.name}: ${ourCount} messages here, ${theirCount} there`
        )
      }
      set(peer.id, { state: "different", theirCount })
    },
    /** Their connection is gone, and an answer with it. */
    forget(peer: Peer) {
      asked.delete(peer.id)
      mismatches.delete(peer.id)
      set(peer.id, undefined)
    },
    stop() {
      users = 0
      clearInterval(timer)
    },
  }
}
