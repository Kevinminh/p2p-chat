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
  // Nothing listens on this port, so every attempt has an error to show.
  const iceServers = [{ urls: "stun:127.0.0.1:4999" }]
  const server: Server = (from, message) => {
    if (message.type === "join") {
      from.say({ type: "welcome", peers: members.map(peer), iceServers })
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

  // The first call is gone, but DEV mode remembers what went wrong.
  await bob.getByRole("button", { name: "DEV mode" }).click()
  await bob.getByRole("tab", { name: /^Participants/ }).click()
  await bob.getByText("Earlier attempts (1)").click()
  const failed = bob.getByRole("group", { name: "Attempt 1" })
  const worked = bob.getByRole("group", { name: "Attempt 2" })
  await expect(failed).toContainText("No answer came back")
  await expect(worked).toContainText(/Channel open \d/)

  // The server errors only matter for the call that failed.
  const serverError = "STUN, port 4999, UDP: could not be reached"
  await expect(failed.getByText(serverError)).toBeVisible()
  await expect(worked.getByText(serverError)).toBeHidden()
  await worked.getByText("Some STUN and TURN tries failed").click()
  await expect(worked.getByText(serverError)).toBeVisible()
})

test("a newcomer waits until the server has answered", async ({ browser }) => {
  let answer = () => {}
  const ann = await join(browser, "Ann", (from) => {
    answer = () => from.say({ type: "welcome", peers: [], iceServers: [] })
  })
  await expect(ann.getByRole("heading", { name: "Connecting…" })).toBeVisible()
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

  const ann = await join(browser, "Ann", (from, message) => {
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

  // It never answers, so DEV mode may not say that it works.
  await ann.getByRole("button", { name: "DEV mode" }).click()
  const tile = ann.getByRole("group", { name: "TURN server" })
  await expect(tile).toContainText("Testing")
  await ann.clock.fastForward(10_000)
  await expect(tile).toContainText("Not working")
  turn.close()
})

test("DEV mode counts the people and connections that are missing", async ({
  browser,
}) => {
  const members: Member[] = []
  const isBlocked = (a: string, b: string) => [a, b].sort().join() === "Bob,Cat"
  const server: Server = (from, message) => {
    if (message.type === "join") {
      from.say({ type: "welcome", peers: members.map(peer), iceServers: [] })
      members.push(from)
      for (const member of members)
        if (member !== from)
          member.say({
            type: "members",
            peers: members.filter((other) => other !== member).map(peer),
          })
      return
    }
    const to = members.find((member) => member.id === message.to)!
    // Bob and Cat never hear from each other, so they can't connect.
    if (!isBlocked(from.name, to.name))
      to.say({ type: "signal", from: peer(from), data: message.data })
  }

  const ann = await join(browser, "Ann", server)
  const bob = await join(browser, "Bob", server)
  await join(browser, "Cat", server)
  for (const page of [ann, bob])
    await page.getByRole("button", { name: "DEV mode" }).click()

  const tile = (page: Page, name: string) => page.getByRole("group", { name })
  await expect(tile(ann, "Participants")).toContainText("2 of 2 connected")
  await expect(tile(ann, "Connection type")).toContainText(
    "2 yours, 2 of 3 in the room. Missing: Bob and Cat"
  )

  // Cat called, so Bob has no attempt of his own to count.
  await expect(tile(bob, "Participants")).toContainText("1 of 2 connected")
  await expect(tile(bob, "Participants")).toContainText("Not connected: Cat")
  await bob.getByRole("tab", { name: /^Participants/ }).click()
  await expect(bob.getByRole("listitem", { name: "Cat" })).toContainText(
    "No connection"
  )

  // Bob's message never reaches Cat. Ann has it, and sees that Cat doesn't.
  await expect(tile(ann, "Same chat")).toContainText("Same as 2 of 2")
  await bob.getByPlaceholder("Write to everyone").fill("Where is Cat?")
  await bob.keyboard.press("Enter")
  await expect(tile(ann, "Same chat")).toContainText("Different from Cat", {
    timeout: 15_000,
  })
  await ann.getByRole("tab", { name: /^Participants/ }).click()
  await expect(ann.getByRole("listitem", { name: "Cat" })).toContainText(
    "Different chat: 1 message here, 0 there"
  )
})
