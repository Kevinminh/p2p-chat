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

test("finds the path in an older Firefox, which has no transport", () => {
  const stats = readStats([unused, { ...pair, selected: true }, local, remote])
  expect(stats.path?.remote).toBe("srflx")
})

test("shows how it is encrypted, without the certificates", () => {
  const transport = {
    type: "transport",
    packetsSent: 8,
    packetsReceived: 7,
    bytesSent: 2123,
    bytesReceived: 2278,
    dtlsCipher: "TLS_AES_128_GCM_SHA256",
    dtlsRole: "server",
    tlsVersion: "FEFC",
    localCertificateId: "CF42:70:94",
  }
  const stats = readStats([transport])
  expect(stats.encryption).toEqual({
    version: "FEFC",
    cipher: "TLS_AES_128_GCM_SHA256",
    role: "server",
  })
  expect(stats.packets).toMatchObject({ sent: 8, bytesReceived: 2278 })
  expect(JSON.stringify(stats)).not.toContain("CF42")
})

test("counts bytes without packets, as in Safari", () => {
  const transport = { type: "transport", bytesSent: 10, bytesReceived: 20 }
  expect(readStats([transport]).packets).toEqual({
    bytesSent: 10,
    bytesReceived: 20,
  })
})

test("knows nothing before there is a connection", () => {
  expect(readStats([]).path).toBeUndefined()
  expect(readStats([]).packets).toBeUndefined()
})
