import { log, warn } from "../log"
import { describeBytes, describeProtection } from "./describe-layers"
import { readStats } from "./inspect"

/**
 * Logs when the layers below the data channel change: DTLS encrypts, and SCTP on top
 * of it delivers. They exist once we have made an offer or an answer.
 */
export function watchLayers(pc: RTCPeerConnection, name: string) {
  const { sctp } = pc
  if (!sctp) return
  const dtls = sctp.transport

  dtls.onstatechange = () => {
    if (dtls.state === "failed")
      return warn("webrtc", `${name}: DTLS failed, so nothing can be sent`)
    if (dtls.state !== "connected")
      return log("webrtc", `${name}: DTLS ${dtls.state}`)
    log(
      "webrtc",
      `${name}: DTLS connected, their key matches the one from signaling`
    )
    void logProtection(pc, name)
  }
  sctp.onstatechange = () => {
    const limit = `, one message can be ${describeBytes(sctp.maxMessageSize)}`
    log(
      "webrtc",
      `${name}: SCTP ${sctp.state}${sctp.state === "connected" ? limit : ""}`
    )
  }
}

/** The browser only tells this in its measurements, which take a moment. */
async function logProtection(pc: RTCPeerConnection, name: string) {
  // The connection can close in the meantime.
  const report = await pc.getStats().catch(() => undefined)
  const text = report && describeProtection(readStats([...report.values()]))
  if (text) log("webrtc", `${name}: ${text}`)
}
