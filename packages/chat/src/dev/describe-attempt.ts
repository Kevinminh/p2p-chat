import type { Attempt, ServerError, Step } from "../rtc/attempts"

/** The names of the steps. The caller sends the offer, and gets the answer. */
export function describeStep(step: Step, { weCalled }: Attempt) {
  const names: Record<Step, string> = {
    offer: weCalled ? "Offer sent" : "Offer received",
    answer: weCalled ? "Answer received" : "Answer sent",
    ourCandidate: "Your first address",
    theirCandidate: "Their first address",
    connected: "Path found",
    open: "Channel open",
  }
  return names[step]
}

export type Outcome = {
  /** Something went wrong, and nobody chose it. */
  isFailure: boolean
  text: string
}

/** How an attempt ended, in words. Nothing while it still goes on. */
export function describeEnd(attempt: Attempt): Outcome | undefined {
  const { ended, steps, weCalled } = attempt
  // They called again, because this attempt didn't work for them either.
  const isGivenUp =
    ended?.reason === "replaced" && !weCalled && steps.open === undefined
  if (isGivenUp) return { isFailure: true, text: whyItFailed(attempt) }

  switch (ended?.reason) {
    case undefined:
      return
    case "timeout":
    case "failed":
      return { isFailure: true, text: whyItFailed(attempt) }
    case "closed":
      return { isFailure: false, text: "The other side closed it" }
    case "gone":
      return { isFailure: false, text: "They were not in the room anymore" }
    case "replaced":
      return { isFailure: false, text: "A newer call took over" }
    case "offline":
      return { isFailure: false, text: "This tab went offline" }
    case "firewall":
      return {
        isFailure: false,
        text: "Made again, because the firewall switch was used",
      }
  }
}

/** The first step that is missing says where it went wrong. */
function whyItFailed(attempt: Attempt) {
  const { steps, setupError, ourCandidates, theirCandidates } = attempt
  if (steps.open !== undefined)
    return "It worked, and then the connection was lost"
  if (setupError) return `The browser stopped the setup (${setupError})`
  if (attempt.weCalled && steps.answer === undefined)
    return "No answer came back. The offer or the answer got lost"
  if (ourCandidates.length === 0)
    return attempt.isBehindFirewall
      ? "No TURN server on port 443 could be used, and the firewall blocks the rest"
      : "This browser found no address where it can be reached"
  if (theirCandidates.length === 0)
    return "None of their addresses arrived, so there was nothing to try"
  if (steps.connected !== undefined)
    return "A path was found, but the data channel did not open"
  return [...ourCandidates, ...theirCandidates].includes("relay")
    ? "No path worked, not even through the TURN server"
    : "No direct path worked, and there was no TURN server to go through"
}

export function describeServerError({
  server,
  code,
  text,
  times,
}: ServerError) {
  const meaning =
    code === 401 || code === 403
      ? "refused the password"
      : code === 701
        ? "could not be reached"
        : text || "gave an error"
  return `${server}: ${meaning} (${code}${times > 1 ? `, ${times} times` : ""})`
}

export function describeDuration(ms: number) {
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`
}
