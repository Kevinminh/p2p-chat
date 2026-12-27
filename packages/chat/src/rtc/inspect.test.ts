import { expect, test } from "vitest"
import { readStats } from "./inspect"

const local = {
  id: "L",
  type: "local-candidate",
  candidateType: "host",
  protocol: "udp",
  address: "192.168.1.20",
}
const remote = { id: "R", type: "remote-candidate", candidateType: "srflx" }
const pair = {
  id: "P",
  type: "candidate-pair",
  localCandidateId: "L",
  remoteCandidateId: "R",
  currentRoundTripTime: 0.012,
}
const unused = { ...pair, id: "other", localCandidateId: "none" }

test("finds the path that is in use, without its addresses", () => {
  const transport = { type: "transport", selectedCandidatePairId: "P" }
  const stats = readStats([unused, pair, local, remote, transport])
  expect(stats.path).toEqual({
    local: "host",
    remote: "srflx",
    protocol: "udp",
  })
  expect(stats.roundTripMs).toBe(12)
  expect(JSON.stringify(stats)).not.toContain("192.168")
})

test("shows how we reach our TURN server", () => {
  const relay = { ...local, candidateType: "relay", relayProtocol: "tls" }
  const stats = readStats([{ ...pair, selected: true }, relay, remote])
  expect(stats.path).toMatchObject({ local: "relay", protocol: "tls" })
})

test("finds the path in Firefox, which has no transport", () => {
  const stats = readStats([unused, { ...pair, selected: true }, local, remote])
  expect(stats.path?.remote).toBe("srflx")
})

test("knows nothing before there is a connection", () => {
  expect(readStats([]).path).toBeUndefined()
})
