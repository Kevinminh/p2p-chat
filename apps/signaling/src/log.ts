export type Log = (line: string) => void

/** Quotes a name, so a line break in it can't fake a line in the log. */
export const quote = (text: string) => JSON.stringify(text.slice(0, 80))

/**
 * What kind of setup data this is. It can be anything, because the server
 * doesn't check it. The network addresses in it stay out of the log.
 */
export function describeSignal(data: unknown): string {
  const { description, candidate } = (data ?? {}) as {
    description?: { type?: unknown }
    candidate?: { candidate?: unknown }
  }
  if (description?.type === "offer") return "WebRTC offer"
  if (description?.type === "answer") return "WebRTC answer"
  if (candidate) {
    // host: own network. srflx: public address, from STUN. relay: from TURN.
    const type = / typ (host|srflx|prflx|relay)/.exec(
      String(candidate.candidate)
    )?.[1]
    return `ICE candidate (${type ?? "unknown type"})`
  }
  return "unknown setup data"
}
