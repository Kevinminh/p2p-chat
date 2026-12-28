import { expect, test } from "vitest"
import type { LogEntry } from "../log"
import { emptyChat } from "../state/state"
import { makeReport } from "./report"

const ann = { id: "a", name: "Ann" }
const entry: LogEntry = {
  id: 1,
  at: 0,
  source: "data channel",
  text: "message sent to everyone",
  data: { type: "message", text: "a secret" },
  isWarning: false,
}
const jev: LogEntry = {
  ...entry,
  source: "jev",
  text: "no answer",
  data: { text: "a secret draft" },
  isWarning: true,
}
const failed: LogEntry = {
  ...entry,
  source: "webrtc",
  text: "Bob: setup stopped",
  data: "OperationError: 192.168.1.20 is not valid",
  isWarning: true,
}

const report = makeReport({
  roomName: "standup",
  me: ann,
  snapshot: {
    ...emptyChat,
    messages: {
      m1: {
        id: "m1",
        author: ann,
        text: "a secret",
        clock: 1,
        sentAt: 0,
        rev: 0,
        deleted: false,
        preview: { title: "a secret page" },
      },
    },
    online: true,
    hasJoined: true,
    isUnreachable: false,
    isDemoOutage: false,
    isOffline: false,
    isBehindFirewall: false,
    others: [],
    connectedTo: {},
    typing: [],
  },
  info: {
    server: {
      url: "ws://192.168.1.10:8787",
      state: "open",
      turn: "none",
      hasTurn443: false,
    },
    members: [],
    links: [],
    histories: [],
  },
  syncs: {},
  entries: [entry, jev, failed],
  browser: "Chrome/159.0.0.0",
  now: 0,
})

test("a report has no message text, drafts or network addresses", () => {
  expect(report).not.toContain("secret")
  expect(report).not.toContain("192.168")
})

test("a report has what another developer needs", () => {
  const parsed = JSON.parse(report)
  expect(parsed.browser).toBe("Chrome/159.0.0.0")
  expect(parsed.messages.count).toBe(1)
  expect(parsed.log[0].text).toBe("message sent to everyone")
  expect(parsed.log[2].error).toBe("OperationError: (address) is not valid")
})
