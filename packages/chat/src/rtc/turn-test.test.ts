import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { createTurnTest } from "./turn-test"

const stun = { urls: "stun:stun.example.com" }
const turn = { urls: ["stun:example.com", "turn:turn.example.com"] }

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, "log").mockImplementation(() => {})
  vi.spyOn(console, "warn").mockImplementation(() => {})
})
afterEach(() => void vi.useRealTimers())

/** Lets a test that is done report its result. */
const settle = () => vi.advanceTimersByTimeAsync(0)

test("a TURN server only works when something came through it", async () => {
  const send = vi.fn(() => Promise.resolve())
  const check = createTurnTest(send)
  expect(check([stun])).toBe("none")
  expect(send).not.toHaveBeenCalled()

  expect(check([stun, turn])).toBe("testing")
  await settle()
  expect(check([stun, turn])).toBe("works")
  expect(send).toHaveBeenCalledExactlyOnceWith([turn])
})

test("a server that stops working is noticed within a minute", async () => {
  const send = vi.fn(() => Promise.resolve())
  const check = createTurnTest(send)
  check([turn])
  await settle()

  send.mockRejectedValue("no answer")
  await vi.advanceTimersByTimeAsync(60_000)
  // The last result stays until the new one is there.
  expect(check([turn])).toBe("works")
  await settle()
  expect(check([turn])).toBe("fails")
})

test("a result about other servers is ignored", async () => {
  let fail = (_: string) => {}
  const send = vi
    .fn(() => Promise.resolve())
    .mockReturnValueOnce(new Promise((_, reject) => (fail = reject)))
  const check = createTurnTest(send)
  check([turn])
  check([{ ...turn, username: "new" }])
  await settle()
  fail("too late")
  await settle()
  expect(check([{ ...turn, username: "new" }])).toBe("works")
})
