import { once } from "node:events"
import type { AddressInfo } from "node:net"
import {
  DEMO_OUTAGE,
  type FromServer,
  type ToServer,
} from "@workspace/protocol/signaling"
import { afterEach, beforeEach, expect, test } from "vitest"
import { WebSocket, WebSocketServer } from "ws"
import { startSignaling } from "./signaling.ts"

let server: WebSocketServer
let log: string[]
const ann = { id: "a", name: "Ann" }
const bob = { id: "b", name: "Bob" }
const iceServers = [{ urls: "stun:stun.example.com" }]
const signal = { call: "1", candidate: { candidate: "an address" } }

beforeEach(async () => {
  server = new WebSocketServer({ port: 0 })
  // A new list each time, so a late line of the last test stays out of it.
  const lines: string[] = []
  log = lines
  startSignaling(
    server,
    () => iceServers,
    (line) => lines.push(line)
  )
  await once(server, "listening")
})

afterEach(() => {
  for (const client of server.clients) client.terminate()
  server.close()
})

async function connect() {
  const { port } = server.address() as AddressInfo
  const socket = new WebSocket(`ws://localhost:${port}`)
  const inbox: FromServer[] = []
  socket.on("message", (raw) => inbox.push(JSON.parse(String(raw))))
  await once(socket, "open")
  return {
    socket,
    inbox,
    say: (message: ToServer | string) =>
      socket.send(
        typeof message === "string" ? message : JSON.stringify(message)
      ),
  }
}

async function join(peer: typeof ann, room = "standup") {
  const client = await connect()
  client.say({ type: "join", room, peer })
  await expect.poll(() => client.inbox).toHaveLength(1)
  return client
}

const welcome = (peers: (typeof ann)[]) => ({
  type: "welcome",
  peers,
  iceServers,
})

test("a newcomer hears who is already in the room", async () => {
  const first = await join(ann)
  const second = await join(bob)
  expect(second.inbox).toEqual([welcome([ann])])
  await expect
    .poll(() => first.inbox)
    .toEqual([welcome([]), { type: "members", peers: [bob] }])
})

test("everyone hears it when someone leaves", async () => {
  const cat = { id: "c", name: "Cat" }
  const first = await join(ann)
  const second = await join(bob)
  const third = await join(cat)
  second.socket.close()
  for (const [client, other] of [
    [first, cat],
    [third, ann],
  ] as const)
    await expect
      .poll(() => client.inbox.at(-1))
      .toEqual({ type: "members", peers: [other] })
})

test("a signal reaches only the person it is for", async () => {
  const first = await join(ann)
  const second = await join(bob)
  const third = await join({ id: "c", name: "Cat" })
  second.say({ type: "signal", to: "a", data: signal })
  await expect
    .poll(() => first.inbox)
    .toContainEqual({ type: "signal", from: bob, data: signal })
  expect(third.inbox).toHaveLength(1)
})

test("you hear it when the person you call is not there", async () => {
  const first = await join(ann)
  first.say({ type: "signal", to: "b", data: signal })
  await expect.poll(() => first.inbox).toContainEqual({ type: "gone", id: "b" })
})

test("rooms are separate", async () => {
  await join(ann, "standup")
  const other = await join(bob, "retro")
  expect(other.inbox).toEqual([welcome([])])
})

test("someone who comes back replaces their old connection", async () => {
  const old = await join(ann)
  const again = await join(ann)
  expect(again.inbox).toEqual([welcome([])])
  await expect.poll(() => old.socket.readyState).toBe(WebSocket.CLOSED)
  const second = await join(bob)
  expect(second.inbox).toEqual([welcome([ann])])
})

test("a demo outage closes everyone and refuses newcomers until it ends", async () => {
  const first = await join(ann)
  const closed = once(first.socket, "close")
  const panel = await connect()
  panel.say({ type: "outage", isOn: true })
  expect((await closed)[0]).toBe(DEMO_OUTAGE)

  const newcomer = await connect()
  const refused = once(newcomer.socket, "close")
  newcomer.say({ type: "join", room: "standup", peer: bob })
  expect((await refused)[0]).toBe(DEMO_OUTAGE)
  expect(newcomer.inbox).toEqual([])

  const other = await connect()
  other.say({ type: "outage", isOn: false })
  await expect.poll(() => log.at(-1)).toContain("outage is over")
  expect((await join(bob)).inbox).toEqual([welcome([])])
})

test("nonsense is ignored", async () => {
  const client = await connect()
  client.say("not json")
  client.say("null")
  client.say('{"type":"join"}')
  client.say({ type: "join", room: "standup", peer: ann })
  await expect.poll(() => client.inbox).toEqual([welcome([])])
})

test("the log shows each step, without addresses or fake lines", async () => {
  await join(ann)
  const second = await join({ id: "b", name: "Bob\nfake line" })
  second.say({
    type: "signal",
    to: "a",
    data: { call: "1", description: { type: "offer", sdp: "secret" } },
  })
  second.say({
    type: "signal",
    to: "a",
    data: {
      call: "1",
      candidate: { candidate: "candidate:1 1 udp 1 10.0.0.7 9 typ host" },
    },
  })
  second.socket.close()
  await expect.poll(() => log).toHaveLength(5)
  expect(log).toEqual([
    '[signaling] "Ann" joined room "standup", now 1 in the room',
    '[signaling] "Bob\\nfake line" joined room "standup", now 2 in the room',
    '[signaling] "Bob\\nfake line" -> "Ann": WebRTC offer',
    '[signaling] "Bob\\nfake line" -> "Ann": ICE candidate (host)',
    '[signaling] "Bob\\nfake line" left room "standup", now 1 in the room',
  ])
})
