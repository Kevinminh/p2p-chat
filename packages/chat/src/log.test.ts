import { beforeEach, expect, test, vi } from "vitest"
import { clearLog, getLog, log, MAX_LOG, warn } from "./log"

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {})
  vi.spyOn(console, "warn").mockImplementation(() => {})
  clearLog()
})

test("an entry goes to the console and to the log", () => {
  log("webrtc", "Ann: connected")
  warn("data channel", "ignored data from Bob")
  expect(console.log).toHaveBeenCalledWith("[webrtc] Ann: connected")
  expect(getLog()).toMatchObject([
    { source: "webrtc", text: "Ann: connected", isWarning: false },
    { source: "data channel", isWarning: true },
  ])
})

test("the oldest entries are forgotten", () => {
  for (let i = 1; i <= MAX_LOG + 5; i++) log("signaling", String(i))
  expect(getLog()).toHaveLength(MAX_LOG)
  expect(getLog()[0].text).toBe("6")
})
