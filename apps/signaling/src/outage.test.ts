import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { WebSocketServer } from "ws"
import { createOutage } from "./outage.ts"

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

test("an outage ends by itself, also when someone starts it again", () => {
  const outage = createOutage(new WebSocketServer({ noServer: true }), () => {})
  outage.set(true)
  vi.advanceTimersByTime(119_000)
  expect(outage.isOn()).toBe(true)

  outage.set(true)
  vi.advanceTimersByTime(1000)
  expect(outage.isOn()).toBe(false)
})
