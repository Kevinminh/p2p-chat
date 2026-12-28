import { log, warn } from "../log"

export type TurnState =
  /** Nothing to go on yet: the signaling server hasn't answered, or we are offline. */
  | "unknown"
  /** The signaling server gave us no TURN server that we can use. */
  | "none"
  | "testing"
  | "works"
  | "fails"

const TEST_AGAIN_MS = 60_000
const GIVE_UP_MS = 10_000

/**
 * Having the address of a TURN server doesn't mean that it works. So this sends
 * something through it, and again every minute for as long as someone asks. The answer
 * is the last result, and never waits for a test.
 */
export function createTurnTest(sendThrough = sendThroughTurn) {
  let state: TurnState = "none"
  let tested = ""
  let startedAt = 0

  return (iceServers: RTCIceServer[]): TurnState => {
    const servers = iceServers.filter(isTurn)
    const key = JSON.stringify(servers)
    const isNew = key !== tested
    if (servers.length === 0) state = "none"
    else if (isNew || Date.now() - startedAt >= TEST_AGAIN_MS) {
      // A repeated test keeps the last result on screen until it is done.
      if (isNew) state = "testing"
      startedAt = Date.now()
      void sendThrough(servers).then(
        () => finish(key, "works"),
        (error) => finish(key, "fails", String(error))
      )
    }
    tested = key
    return state
  }

  function finish(key: string, result: TurnState, reason?: string) {
    // The servers changed during the test, so this is about the old ones.
    if (key !== tested) return
    if (result === "fails") warn("webrtc", "TURN test failed", reason)
    else if (state !== result) log("webrtc", "TURN test passed")
    state = result
  }
}

/** Connects this tab to itself with only the TURN server in between. */
async function sendThroughTurn(iceServers: RTCIceServer[]) {
  const config: RTCConfiguration = { iceServers, iceTransportPolicy: "relay" }
  const a = new RTCPeerConnection(config)
  const b = new RTCPeerConnection(config)
  let hasRelay = false
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const channel = a.createDataChannel("test")
    const arrived = new Promise<void>((resolve, reject) => {
      channel.onopen = () => channel.send("test")
      b.ondatachannel = (event) => {
        event.channel.onmessage = () => resolve()
      }
      timer = setTimeout(
        () =>
          reject(
            hasRelay
              ? "it accepted us, but passed nothing on"
              : "it did not accept us, or could not be reached"
          ),
        GIVE_UP_MS
      )
    })
    const pass = (from: RTCPeerConnection, to: RTCPeerConnection) => {
      from.onicecandidate = ({ candidate }) => {
        if (!candidate) return
        hasRelay = true
        // Fails when the test is already over, and then it doesn't matter.
        to.addIceCandidate(candidate).catch(() => {})
      }
    }
    pass(a, b)
    pass(b, a)
    // Each side only looks for candidates once the other one is ready to get them.
    const offer = await a.createOffer()
    await b.setRemoteDescription(offer)
    await a.setLocalDescription(offer)
    const answer = await b.createAnswer()
    await a.setRemoteDescription(answer)
    await b.setLocalDescription(answer)
    await arrived
  } finally {
    clearTimeout(timer)
    a.close()
    b.close()
  }
}

const isTurn = ({ urls }: RTCIceServer) =>
  [urls].flat().some((url) => url.startsWith("turn"))
