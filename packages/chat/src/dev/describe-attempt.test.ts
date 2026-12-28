import { expect, test } from "vitest"
import type { Attempt } from "../rtc/attempts"
import {
  describeEnd,
  describeServerError,
  describeStep,
} from "./describe-attempt"

const attempt: Attempt = {
  weCalled: true,
  isBehindFirewall: false,
  startedAt: 0,
  steps: { offer: 1, answer: 30, ourCandidate: 2, theirCandidate: 31 },
  ourCandidates: ["host"],
  theirCandidates: ["host", "srflx"],
  serverErrors: [],
  ended: { after: 10_000, reason: "timeout" },
}
const none: Partial<Attempt> = { ourCandidates: [] }

test.each<[string, Partial<Attempt>, RegExp]>([
  ["no answer", { steps: { offer: 1 } }, /No answer/],
  ["no address here", none, /found no address/],
  ["only the firewall", { ...none, isBehindFirewall: true }, /port 443/],
  ["no address there", { theirCandidates: [] }, /None of their addresses/],
  ["no path", {}, /no TURN server to go through/],
  ["no path with TURN", { theirCandidates: ["relay"] }, /not even through/],
  ["no channel", { steps: { ...attempt.steps, connected: 90 } }, /channel/],
  ["a lost connection", { steps: { open: 90 } }, /worked, and then/],
  ["an error", { setupError: "OperationError" }, /OperationError/],
])("explains a failure: %s", (_, change, reason) => {
  const outcome = describeEnd({ ...attempt, ...change })
  expect(outcome).toMatchObject({ isFailure: true })
  expect(outcome?.text).toMatch(reason)
})

test("someone who leaves, or an attempt that goes on, is not a failure", () => {
  const ended = { after: 5, reason: "closed" as const }
  expect(describeEnd({ ...attempt, ended })?.isFailure).toBe(false)
  expect(describeEnd({ ...attempt, ended: undefined })).toBeUndefined()
})

test("a call that replaces another one only means trouble for who was called", () => {
  const ended = { after: 5, reason: "replaced" as const }
  const isFailure = (weCalled: boolean) =>
    describeEnd({ ...attempt, ended, weCalled })?.isFailure
  expect(isFailure(true)).toBe(false)
  expect(isFailure(false)).toBe(true)
})

test("the caller sends the offer, and the other one gets it", () => {
  expect(describeStep("offer", attempt)).toBe("Offer sent")
  expect(describeStep("offer", { ...attempt, weCalled: false })).toBe(
    "Offer received"
  )
})

test("says what is wrong with a server", () => {
  const error = { server: "TURN, port 443, TLS", text: "", times: 1 }
  expect(describeServerError({ ...error, code: 701, times: 2 })).toBe(
    "TURN, port 443, TLS: could not be reached (701, 2 times)"
  )
  expect(describeServerError({ ...error, code: 401 })).toMatch(/password/)
})
