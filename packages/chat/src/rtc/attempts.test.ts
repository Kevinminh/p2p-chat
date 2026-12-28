import { expect, test } from "vitest"
import {
  addCandidate,
  addServerError,
  createHistories,
  end,
  MAX_ATTEMPTS,
  reach,
  withoutAddresses,
} from "./attempts"

const bob = { id: "b", name: "Bob" }
const how = { weCalled: true, isBehindFirewall: false }

test("an attempt stays after it ended, next to the new one", () => {
  const histories = createHistories()
  end(histories.start(bob, how), "timeout")
  histories.start(bob, how)
  const [{ total, attempts }] = histories.read()
  expect(total).toBe(2)
  expect(attempts.map((attempt) => attempt.ended?.reason)).toEqual([
    "timeout",
    undefined,
  ])
})

test("old attempts are forgotten, but still counted", () => {
  const histories = createHistories()
  for (let i = 0; i < MAX_ATTEMPTS + 2; i++) histories.start(bob, how)
  const [{ total, attempts }] = histories.read()
  expect(total).toBe(MAX_ATTEMPTS + 2)
  expect(attempts).toHaveLength(MAX_ATTEMPTS)
})

test("only the first time of a step and the first end count", () => {
  const attempt = createHistories().start(bob, how)
  attempt.startedAt -= 100
  reach(attempt, "offer")
  const first = attempt.steps.offer
  expect(first).toBeGreaterThanOrEqual(100)
  attempt.startedAt -= 100
  reach(attempt, "offer")
  expect(attempt.steps.offer).toBe(first)

  end(attempt, "failed")
  end(attempt, "closed")
  expect(attempt.ended?.reason).toBe("failed")
})

test("keeps the kinds of candidates, and not their addresses", () => {
  const attempt = createHistories().start(bob, how)
  const candidate = (kind: string) =>
    `candidate:1 1 udp 2113937151 192.168.1.20 50000 typ ${kind} generation 0`
  addCandidate(attempt, "ourCandidate", candidate("host"))
  addCandidate(attempt, "ourCandidate", candidate("host"))
  addCandidate(attempt, "ourCandidate", candidate("srflx"))
  addCandidate(attempt, "theirCandidate", "")
  expect(attempt.ourCandidates).toEqual(["host", "srflx"])
  expect(attempt.steps.ourCandidate).toBeDefined()
  expect(attempt.steps.theirCandidate).toBeUndefined()
  expect(JSON.stringify(attempt)).not.toContain("192.168")
})

test("says which server failed, once for all network cards", () => {
  const attempt = createHistories().start(bob, how)
  const fail = (url: string, errorCode = 701) =>
    addServerError(attempt, {
      url,
      errorCode,
      errorText: "No answer from 10.0.0.1",
    })
  fail("turns:turn.example.com:443?transport=tcp")
  fail("turns:turn.example.com:443?transport=tcp")
  fail("turn:turn.example.com:3478?transport=udp", 401)
  fail("stun:[2001:db8::1]")
  expect(attempt.serverErrors).toMatchObject([
    { server: "TURN, port 443, TLS", code: 701, times: 2 },
    { server: "TURN, port 3478, UDP", code: 401, times: 1 },
    { server: "STUN, port 3478, UDP", code: 701, times: 1 },
  ])
  expect(attempt.serverErrors[0].text).toBe("No answer from (address)")
})

test.each([
  ["from 192.168.1.20:5000", "from (address):5000"],
  ["to [2001:db8::1]:443", "to [(address)]:443"],
  ["fe80:0:0:0:1:2:3:4 is gone", "(address) is gone"],
  ["::1", "(address)"],
  ["8f3e-11.local", "(address)"],
  ["at 14:30:05, version 1.2.3", "at 14:30:05, version 1.2.3"],
])("removes the addresses from %j", (text, expected) => {
  expect(withoutAddresses(text)).toBe(expected)
})
