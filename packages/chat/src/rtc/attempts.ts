import type { Peer } from "@workspace/protocol/room"

/** What has to happen before two people can chat, in this order. */
export const STEPS = [
  "offer",
  "answer",
  "ourCandidate",
  "theirCandidate",
  "connected",
  "open",
] as const
export type Step = (typeof STEPS)[number]

export type EndReason =
  /** The channel was not open in time. */
  | "timeout"
  /** The browser found no path, or lost the one it had. */
  | "failed"
  /** The other side closed it, for example by leaving. */
  | "closed"
  /** The signaling server says that this person is not in the room. */
  | "gone"
  /** Another call to or from the same person took its place. */
  | "replaced"
  /** This tab went offline, or the firewall switch of DEV mode was used. */
  | "offline"
  | "firewall"

/** One try to connect to someone. It stays here after the connection is gone. */
export type Attempt = {
  weCalled: boolean
  /** Only through a TURN server on port 443, because of DEV mode. */
  isBehindFirewall: boolean
  startedAt: number
  /** Milliseconds from the start until this first happened. */
  steps: Partial<Record<Step, number>>
  /** The kinds of ICE candidates on each side. Never the addresses. */
  ourCandidates: string[]
  theirCandidates: string[]
  serverErrors: ServerError[]
  /** The name of the error that stopped the setup. */
  setupError?: string
  ended?: { after: number; reason: EndReason }
}

/** A STUN or TURN server that didn't help. */
export type ServerError = {
  /** Such as "TURN, port 443, TCP". */
  server: string
  code: number
  text: string
  /** The browser asks again from each of its network cards. */
  times: number
}

export type History = {
  peer: Peer
  /** Also counts the attempts that are forgotten. */
  total: number
  /** The latest ones, oldest first. */
  attempts: Attempt[]
}

export const MAX_ATTEMPTS = 5

/** Remembers the attempts for each person, because a link is gone when it fails. */
export function createHistories() {
  const histories = new Map<string, History>()

  return {
    start(
      peer: Peer,
      how: Pick<Attempt, "weCalled" | "isBehindFirewall">
    ): Attempt {
      const attempt: Attempt = {
        ...how,
        startedAt: Date.now(),
        steps: {},
        ourCandidates: [],
        theirCandidates: [],
        serverErrors: [],
      }
      const before = histories.get(peer.id)
      histories.set(peer.id, {
        peer,
        total: (before?.total ?? 0) + 1,
        attempts: [...(before?.attempts ?? []), attempt].slice(-MAX_ATTEMPTS),
      })
      return attempt
    },
    /** A copy, because the attempts themselves still change. */
    read: () => structuredClone([...histories.values()]),
  }
}

const since = ({ startedAt }: Attempt) => Date.now() - startedAt

/** Only the first time counts, for example for the first of many candidates. */
export function reach(attempt: Attempt, step: Step) {
  attempt.steps[step] ??= since(attempt)
}

export function end(attempt: Attempt, reason: EndReason) {
  attempt.ended ??= { after: since(attempt), reason }
}

export function addCandidate(
  attempt: Attempt,
  side: "ourCandidate" | "theirCandidate",
  candidate = ""
) {
  // An empty candidate only says that there are no more.
  const kind = / typ (\w+)/.exec(candidate)?.[1]
  if (!kind) return
  reach(attempt, side)
  const kinds = attempt[`${side}s`]
  if (!kinds.includes(kind)) kinds.push(kind)
}

type IceError = Pick<
  RTCPeerConnectionIceErrorEvent,
  "url" | "errorCode" | "errorText"
>

export function addServerError(attempt: Attempt, error: IceError) {
  const server = describeServer(error.url)
  const { errorCode: code, errorText } = error
  const known = attempt.serverErrors.find(
    (other) => other.server === server && other.code === code
  )
  if (known) known.times++
  else
    attempt.serverErrors.push({
      server,
      code,
      text: withoutAddresses(errorText),
      times: 1,
    })
}

/** Which server it is, without its address. */
function describeServer(url: string) {
  const parts: (string | undefined)[] | null =
    /^(\w+):(?:\[.*?\]|[^:?]*)(?::(\d+))?(?:\?transport=(\w+))?/.exec(url)
  const [, scheme, port, transport] = parts ?? []
  if (!scheme) return "Unknown server"
  const isSecure = scheme.endsWith("s")
  return [
    scheme.replace(/s$/, "").toUpperCase(),
    `port ${port ?? (isSecure ? 5349 : 3478)}`,
    isSecure ? "TLS" : (transport ?? "udp").toUpperCase(),
  ].join(", ")
}

const IPV4 = /\b\d{1,3}(?:\.\d{1,3}){3}\b/g
/** Eight groups, or fewer around a "::". A time such as 14:30:05 is neither. */
const IPV6 =
  /(?<![\w:])(?:(?:[\da-f]{1,4}:){7}[\da-f]{1,4}|(?:[\da-f]{1,4}(?::[\da-f]{1,4})*)?::(?:[\da-f]{1,4}(?::[\da-f]{1,4})*)?)(?![\w:])/gi
/** The name that browsers use instead of an address on the local network. */
const MDNS = /\b[\w-]+\.local\b/gi

/** People share their screens and paste reports, so addresses stay out of both. */
export const withoutAddresses = (text: string) =>
  [IPV4, IPV6, MDNS].reduce(
    (result, address) => result.replace(address, "(address)"),
    text
  )
