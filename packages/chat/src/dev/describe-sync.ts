import type { Peer } from "@workspace/protocol/room"
import type { Sync, Syncs } from "../state/sync-check"
import type { Tone } from "./state-label"

type State = { tone: Tone; text: string }

const count = (n: number) => `${n} ${n === 1 ? "message" : "messages"}`

/** For one person. `ours` is how many messages we have. */
export function describeSync(sync: Sync | undefined, ours: number): State {
  switch (sync?.state) {
    case "same":
      return { tone: "good", text: "Same chat" }
    case "different":
      return {
        tone: "bad",
        text:
          sync.theirCount === ours
            ? "Different chat, but as many messages"
            : `Different chat: ${count(ours)} here, ${sync.theirCount ?? "?"} there`,
      }
    case "no answer":
      return { tone: "waiting", text: "Can't compare the chat, no answer" }
    default:
      return { tone: "waiting", text: "Comparing the chat" }
  }
}

/** For everyone together. One difference is enough to say so, with the names. */
export function describeSyncs(others: Peer[], syncs: Syncs): State {
  if (others.length === 0)
    return { tone: "waiting", text: "Nobody to compare with" }
  const inState = (state: Sync["state"]) =>
    others.filter((peer) => syncs[peer.id]?.state === state)

  const different = inState("different")
  if (different.length > 0) {
    const names = different.map((peer) => peer.name).join(", ")
    return { tone: "bad", text: `Different from ${names}` }
  }
  const same = inState("same").length
  return {
    tone: same === others.length ? "good" : "waiting",
    text: `Same as ${same} of ${others.length}`,
  }
}
