import { createSocket } from "node:dgram"
import { once } from "node:events"
import {
  expect,
  test,
  type Browser,
  type Page,
  type WebSocketRoute,
} from "@playwright/test"
import type { FromServer, ToServer } from "@workspace/protocol/signaling"

/**
 * Connection setup when the timing is bad. The WebRTC connections are real. The
 * signaling server is played by the test, so it decides what arrives and when.
 */
type Member = { say: (message: FromServer) => void; id: string; name: string }
/** These tests have no demo outage. */
type Message = Exclude<ToServer, { type: "outage" }>
type Server = (from: Member, message: Message) => void

async function join(browser: Browser, name: string, server: Server) {
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.clock.install()
  const isSignaling = (url: URL) =>
    url.host !== new URL(test.info().project.use.baseURL!).host
  await page.routeWebSocket(isSignaling, (socket: WebSocketRoute) => {
    const member: Member = {
      id: "",
      name,
      say: (message) => socket.send(JSON.stringify(message)),
    }
    socket.onMessage((data) => {
      const message: Message = JSON.parse(String(data))
      if (message.type === "join") member.id = message.peer.id
      server(member, message)
    })
  })
  await page.goto("/")
  await page.getByLabel("Your name").fill(name)
  await page.getByRole("button", { name: "Join the chat" }).click()
  return page
}

const peer = ({ id, name }: Member) => ({ id, name })

const isOffer = (message: Message) =>
  message.type === "signal" &&
  "description" in message.data &&
  message.data.description.type === "offer"

async function expectToChat(ann: Page, bob: Page) {
  await ann.getByPlaceholder("Write to everyone").fill("Hi Bob")
  await expect(
    ann.getByRole("heading", { name: "Participants (2)" })
  ).toBeVisible()
  await ann.keyboard.press("Enter")
  await expect(bob.getByRole("article").getByText("Hi Bob")).toBeVisible()
}

test("two people who call each other at the same moment connect", async ({
  browser,
}) => {
  const members: Member[] = []
  const offers: (() => void)[] = []
  const server: Server = (from, message) => {
    if (message.type === "join") {
      members.push(from)
      if (members.length < 2) return
      // Both hear that the other was here first, so both call.
      const [a, b] = members
      a.say({ type: "welcome", peers: [peer(b)], iceServers: [] })
      b.say({ type: "welcome", peers: [peer(a)], iceServers: [] })
      return
    }
    const to = members.find((member) => member.id === message.to)!
    const pass = () =>
      to.say({ type: "signal", from: peer(from), data: message.data })
    if (!isOffer(message) || offers.length >= 2) return pass()
    // Neither offer arrives before both are on their way.
    offers.push(pass)
    if (offers.length === 2) for (const offer of offers) offer()
  }

  const ann = await join(browser, "Ann", server)
  const bob = await join(browser, "Bob", server)
  await expectToChat(ann, bob)
})

test("a call that gets no answer is made again", async ({ browser }) => {
  const members: Member[] = []
  let offers = 0
  const server: Server = (from, message) => {
    if (message.type === "join") {
      from.say({ type: "welcome", peers: members.map(peer), iceServers: [] })
      members.push(from)
      return
    }
    // The first offer gets lost on the way.
    if (isOffer(message) && ++offers === 1) return
    members
      .find((member) => member.id === message.to)!
      .say({ type: "signal", from: peer(from), data: message.data })
  }

  const ann = await join(browser, "Ann", server)
  const bob = await join(browser, "Bob", server)
  await expect.poll(() => offers).toBe(1)
  await bob.clock.fastForward(10_000)
  await expectToChat(ann, bob)
})

test("nobody is called the first one before the server has answered", async ({
  browser,
}) => {
  let answer = () => {}
  const ann = await join(browser, "Ann", (from) => {
    answer = () => from.say({ type: "welcome", peers: [], iceServers: [] })
  })
  await expect(ann.getByText("Connecting to the server…")).toBeVisible()
  await expect(ann.getByText("You will see who is here")).toBeVisible()
  await expect(ann.getByText("You are the first one here")).toBeHidden()

  answer()
  await expect(ann.getByText("You are the first one here")).toBeVisible()
})

test("the browser asks the TURN server from the signaling server for a relay", async ({
  browser,
}) => {
  // Not a real TURN server: it only notices the request, which starts with 0x0003.
  const turn = createSocket("udp4")
  let requests = 0
  turn.on("message", (data) => {
    if (data.readUInt16BE(0) === 0x0003) requests++
  })
  turn.bind(0, "127.0.0.1")
  await once(turn, "listening")

  await join(browser, "Ann", (from, message) => {
    if (message.type !== "join") return
    from.say({
      type: "welcome",
      peers: [{ id: "bob", name: "Bob" }],
      iceServers: [
        {
          urls: `turn:127.0.0.1:${turn.address().port}?transport=udp`,
          username: "user",
          credential: "password",
        },
      ],
    })
  })
  await expect.poll(() => requests).toBeGreaterThan(0)
  turn.close()
})
