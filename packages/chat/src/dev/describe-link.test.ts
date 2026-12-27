import { expect, test } from "vitest"
import type { LinkInfo } from "../rtc/inspect"
import { describeState, isRelayed } from "./describe-link"

const link: LinkInfo = {
  peer: { id: "b", name: "Bob" },
  weCalled: true,
  connection: "connected",
  ice: "connected",
  channel: "open",
}

test("someone is only connected when the data channel is open too", () => {
  expect(describeState(link).text).toBe("Connected")
  expect(describeState({ ...link, channel: "connecting" }).text).toBe(
    "Connecting"
  )
  expect(describeState({ ...link, connection: "new" }).text).toBe("Connecting")
  expect(describeState({ ...link, connection: "disconnected" }).text).toBe(
    "Connection lost"
  )
})

test("a path is relayed when either side uses a TURN server", () => {
  const path = (local: string, remote: string) => ({
    ...link,
    path: { local, remote, protocol: "udp" },
  })
  expect(isRelayed(path("host", "srflx"))).toBe(false)
  expect(isRelayed(path("relay", "srflx"))).toBe(true)
  expect(isRelayed(path("host", "relay"))).toBe(true)
  expect(isRelayed(link)).toBe(false)
})
