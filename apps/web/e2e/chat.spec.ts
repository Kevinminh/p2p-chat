import { expect, test, type Browser, type Page } from "@playwright/test"

/** Real browsers, a real signaling server and real WebRTC connections. */
async function join(browser: Browser, room: string, name: string) {
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.goto(`/?room=${room}`)
  await page.getByLabel("Your name").fill(name)
  await page.getByRole("button", { name: "Join the chat" }).click()
  return page
}

const isWith = (page: Page, count: number) =>
  expect(
    page.getByRole("heading", { name: `Participants (${count})` })
  ).toBeVisible()

const messages = (page: Page) => page.getByRole("region", { name: "Messages" })

async function send(page: Page, text: string) {
  await page.getByPlaceholder("Write to everyone").fill(text)
  await page.keyboard.press("Enter")
}

test("three people chat, edit and delete", async ({ browser }) => {
  const room = crypto.randomUUID()
  const ann = await join(browser, room, "Ann Lipshutz")
  const bob = await join(browser, room, "Bob Rosser")
  await isWith(ann, 2)
  const cat = await join(browser, room, "Cat Press")
  for (const page of [ann, bob, cat]) await isWith(page, 3)
  await expect(messages(ann).getByText("Cat Press joined")).toBeVisible()

  await send(ann, "See https://example.com/notes.")
  for (const page of [bob, cat])
    await expect(
      page.getByRole("link", { name: "https://example.com/notes" })
    ).toHaveAttribute("href", "https://example.com/notes")
  await expect(bob.getByRole("button", { name: "Edit message" })).toHaveCount(0)

  await ann.getByRole("article").hover()
  await ann.getByRole("button", { name: "Edit message" }).click()
  await ann.getByRole("textbox", { name: "Edit message" }).fill("Never mind")
  await ann.keyboard.press("Enter")
  for (const page of [ann, bob, cat])
    await expect(messages(page).getByText("Never mind (edited)")).toBeVisible()

  await ann.getByRole("article").hover()
  await ann.getByRole("button", { name: "Delete message" }).click()
  await ann.getByRole("button", { name: "Delete", exact: true }).click()
  for (const page of [ann, bob, cat])
    await expect(
      messages(page).getByText("This message was deleted")
    ).toBeVisible()
})

test("a newcomer gets the history, and a closed tab leaves", async ({
  browser,
}) => {
  const room = crypto.randomUUID()
  const ann = await join(browser, room, "Ann")
  await send(ann, "Before you came")
  await send(ann, "Is anyone there?")
  // Only the latest message says it, and not every one of them.
  const waiting = messages(ann).getByText("Waiting for someone to connect")
  await expect(waiting).toHaveCount(1)
  const bob = await join(browser, room, "Bob")
  await expect(messages(bob).getByText("Before you came")).toBeVisible()
  await expect(messages(ann).getByText("Delivered")).toHaveCount(2)

  await bob.close({ runBeforeUnload: true })
  await expect(messages(ann).getByText("Bob left")).toBeVisible()
  await isWith(ann, 1)
})

test("a refresh goes back into the chat, and leaving does not", async ({
  browser,
}) => {
  const room = crypto.randomUUID()
  const ann = await join(browser, room, "Ann")
  const bob = await join(browser, room, "Bob")
  await isWith(ann, 2)
  await send(bob, "Still here?")
  await expect(messages(ann).getByText("Still here?")).toBeVisible()

  await bob.reload()
  await isWith(bob, 2)
  await isWith(ann, 2)
  await expect(messages(bob).getByText("Still here?")).toBeVisible()

  await bob.getByRole("button", { name: /leave|close/i }).click()
  await isWith(ann, 1)
  await bob.reload()
  await expect(bob.getByLabel("Your name")).toHaveValue("")
})

test("a wide window shows the participants next to the chat", async ({
  browser,
}) => {
  const page = await join(browser, crypto.randomUUID(), "Ann")
  const sidebar = page.getByRole("complementary", { name: "Participants" })
  const input = page.getByPlaceholder("Write to everyone")
  await expect(sidebar).toContainText("Ann")
  await expect(page.getByRole("tab")).toHaveCount(0)
  await input.fill("half a mess")

  await page.setViewportSize({ width: 400, height: 800 })
  await expect(sidebar).toBeHidden()
  await page.getByRole("tab", { name: "Participants (1)" }).click()
  await expect(page.getByText("Ann", { exact: true })).toBeVisible()
  await expect(input).toBeHidden()

  // Back to wide: the chat is there again, with the draft.
  await page.setViewportSize({ width: 1200, height: 800 })
  await expect(sidebar).toBeVisible()
  await expect(input).toHaveValue("half a mess")
})

test("10,000 demo messages stay fast, and stay in one window", async ({
  browser,
}) => {
  const room = crypto.randomUUID()
  const ann = await join(browser, room, "Ann")
  const bob = await join(browser, room, "Bob")
  await isWith(ann, 2)

  await ann.getByRole("button", { name: "DEV mode" }).click()
  const demo = ann.getByRole("switch", { name: /10,000 demo/ })
  await demo.click()
  await expect(ann.getByText(/^10000\. /)).toBeVisible()
  expect(await ann.getByRole("article").count()).toBeLessThan(60)

  // Someone who is reading older messages stays where they are. The list takes a moment
  // to settle at the end, which can undo a scroll this early, so check that it holds.
  await expect(async () => {
    await messages(ann).evaluate((element) => element.scrollTo(0, 0))
    await ann.waitForTimeout(200)
    await expect(
      ann.getByText("1. Good morning!", { exact: true })
    ).toBeVisible({ timeout: 100 })
  }).toPass({ timeout: 5000 })
  await send(bob, "Hi Ann")
  await expect(ann.getByText("Bob: Hi Ann")).toBeAttached()
  await expect(ann.getByText("1. Good morning!", { exact: true })).toBeVisible()

  await ann.getByRole("button", { name: "Scroll to end" }).click()
  await expect(ann.getByText("Hi Ann", { exact: true })).toBeInViewport()

  // Your own message takes you back to the end too.
  await messages(ann).evaluate((element) => element.scrollTo(0, 0))
  await send(ann, "Hi Bob")
  await expect(ann.getByText("Hi Bob", { exact: true })).toBeInViewport()
  await expect(ann.getByText("Hi Ann", { exact: true })).toBeInViewport()

  // Bob, and people who join later, only get the real messages.
  const cat = await join(browser, room, "Cat")
  await expect(cat.getByText("Hi Bob", { exact: true })).toBeVisible()
  await expect(cat.getByRole("article")).toHaveCount(2)
  await expect(bob.getByRole("article")).toHaveCount(2)

  // The bar above the messages and the switch do the same.
  await ann.getByRole("button", { name: "Remove demo" }).click()
  await expect(demo).not.toBeChecked()
  await expect(ann.getByRole("article")).toHaveCount(2)
})

test("dev mode shows the connections and the log, but no addresses", async ({
  browser,
}) => {
  const room = crypto.randomUUID()
  const ann = await join(browser, room, "Ann")
  const bob = await join(browser, room, "Bob")
  await isWith(ann, 2)
  await send(bob, "Hi Ann")

  const tools = ann.getByRole("complementary", { name: "Developer tools" })
  await expect(tools.getByRole("tab")).toHaveCount(0)
  await tools.getByRole("button", { name: "DEV mode" }).click()
  await expect(tools.getByText("1 of 1 connected")).toBeVisible()
  await expect(
    tools.getByText("Connections: 1 yours, 1 of 1 in the room")
  ).toBeVisible()

  await tools.getByRole("tab", { name: /^Participants/ }).click()
  const link = tools.getByRole("listitem", { name: "Bob" })
  await expect(link.getByText("Connected", { exact: true })).toBeVisible()
  await expect(link.getByText("Direct", { exact: true })).toBeVisible()
  await expect(link.getByText("Same chat")).toBeVisible()
  // Bob came later, so he called.
  const attempt = link.getByRole("group", { name: "Attempt 1" })
  await expect(attempt).toContainText(
    /Offer received \d.*Answer sent \d.*Channel open \d/
  )
  const layer = (name: string) => link.getByRole("listitem", { name })
  await expect(layer("Data channel")).toContainText(/Sent[1-9]\d* events?, /)
  await expect(layer("SCTP")).toContainText("Stateconnected")
  await expect(layer("DTLS")).toContainText(/VersionDTLS 1\.\dEncryption[A-Z]/)
  await expect(layer("UDP")).toContainText(/Sent[1-9]\d* packets, /)
  await expect(link).not.toContainText(/\d+\.\d+\.\d+\.\d+/)

  await tools.getByRole("tab", { name: /^Log/ }).click()
  await expect(tools.getByText("Bob: DTLS connected")).toBeVisible()
  await expect(tools.getByText("Bob: SCTP connected")).toBeVisible()
  await expect(
    tools.getByText(/Bob: packets go over UDP, encrypted with .* \(DTLS/)
  ).toBeVisible()
  await tools.getByText("message received from Bob").click()
  await expect(tools.getByText('"text": "Hi Ann"')).toBeVisible()
  await expect(tools).not.toContainText(/\d+\.\d+\.\d+\.\d+/)

  // The chat still works with the panel open, and also on a phone.
  await ann.setViewportSize({ width: 390, height: 700 })
  await ann.getByPlaceholder("Write to everyone").fill("Hi Bob")
  await ann.getByRole("button", { name: "Send" }).click()
  await expect(messages(bob).getByText("Hi Bob")).toBeVisible()

  // A refresh remembers if the panel was open or closed.
  await ann.reload()
  await expect(tools.getByRole("tab", { name: /^Log/ })).toBeVisible()
  await tools.getByRole("button", { name: "DEV mode" }).click()
  await ann.reload()
  await expect(tools.getByRole("button", { name: "DEV mode" })).toBeVisible()
  await expect(tools.getByRole("tab", { name: /^Log/ })).toBeHidden()
})

test("a debug report can be copied, without what people wrote", async ({
  browser,
}) => {
  const room = crypto.randomUUID()
  const ann = await join(browser, room, "Ann")
  await ann.context().grantPermissions(["clipboard-read", "clipboard-write"])
  await join(browser, room, "Bob")
  await isWith(ann, 2)
  await send(ann, "Our secret plan")
  await expect(messages(ann).getByText("Delivered")).toBeVisible()

  await ann.getByRole("button", { name: "DEV mode" }).click()
  await expect(ann.getByText("Same as 1 of 1")).toBeVisible()
  await ann.getByRole("button", { name: "Copy debug report" }).click()
  await expect(ann.getByText("Report copied")).toBeVisible()

  const text = await ann.evaluate(() => navigator.clipboard.readText())
  const report = JSON.parse(text)
  expect(report.attempts[0].attempts[0].steps.open).toBeGreaterThan(0)
  expect(report.log.length).toBeGreaterThan(5)
  expect(text).not.toContain("secret plan")
  // The version of the browser looks like an address too.
  const { browser: _, ...rest } = report
  expect(JSON.stringify(rest)).not.toMatch(/\d+\.\d+\.\d+\.\d+|\.local/)
})

test("messages written offline arrive when the tab is back", async ({
  browser,
}) => {
  const room = crypto.randomUUID()
  const ann = await join(browser, room, "Ann")
  const bob = await join(browser, room, "Bob")
  await isWith(ann, 2)
  await ann.getByRole("button", { name: "DEV mode" }).click()
  const offline = ann.getByRole("switch", { name: "Take this tab offline" })
  await offline.click()
  await isWith(ann, 1)
  await isWith(bob, 1)

  const written = [1, 2, 3, 4, 5].map((n) => `Offline message ${n}`)
  for (const text of written) await send(ann, text)
  await send(bob, "Where is Ann?")
  // Longer than the app normally waits before it connects again.
  await ann.waitForTimeout(3000)
  await isWith(ann, 1)
  await expect(messages(bob).getByText("Offline message")).toHaveCount(0)
  const waiting = messages(ann).getByText("Will send when you're back online")
  await expect(waiting).toHaveCount(5)

  await offline.click()
  await isWith(ann, 2)
  await expect(messages(bob).getByText("Offline message")).toHaveText(written)
  await expect(waiting).toHaveCount(0)
  await expect(messages(ann).getByText("Delivered")).toHaveCount(5)
  await expect(messages(ann).getByText("Where is Ann?")).toHaveCount(1)
  await expect(messages(bob).getByText("Ann is back")).toBeVisible()
})

test("a strict firewall leaves no path without a TURN server", async ({
  browser,
}) => {
  const room = crypto.randomUUID()
  const ann = await join(browser, room, "Ann")
  const bob = await join(browser, room, "Bob")
  await isWith(ann, 2)
  await ann.getByRole("button", { name: "DEV mode" }).click()
  const firewall = ann.getByRole("switch", { name: "strict firewall" })
  await expect(firewall).toHaveAccessibleDescription(/no TURN server/)

  await firewall.click()
  await isWith(ann, 1)
  await isWith(bob, 1)
  await send(ann, "Can you hear me?")
  await ann.waitForTimeout(2000)
  await expect(
    messages(ann).getByText("Waiting for someone to connect")
  ).toBeVisible()

  await firewall.click()
  await isWith(ann, 2)
  await expect(messages(bob).getByText("Can you hear me?")).toBeVisible()
})

test("DEV mode can move to the right, and stays there", async ({ browser }) => {
  const ann = await join(browser, crypto.randomUUID(), "Ann")
  const composer = ann.getByPlaceholder("Write to everyone")
  const panel = ann.getByRole("tabpanel", { name: "Status" })
  /** Is the panel next to the chat, or below it? */
  const isNextToChat = async () => {
    const [a, b] = [await composer.boundingBox(), await panel.boundingBox()]
    return b!.x >= a!.x + a!.width
  }
  await ann.getByRole("button", { name: "DEV mode" }).click()
  await expect(panel).toBeVisible()
  expect(await isNextToChat()).toBe(false)

  await ann.getByRole("button", { name: "Move to the right" }).click()
  await expect.poll(isNextToChat).toBe(true)
  // The line under the tabs continues the line under the header of the chat.
  const header = await ann.locator("header").first().boundingBox()
  expect((await panel.boundingBox())!.y).toBe(header!.y + header!.height)
  await ann.reload()
  await expect(panel).toBeVisible()
  await expect(composer).toBeVisible()
  expect(await isNextToChat()).toBe(true)

  // There is no room on the right in a narrow window.
  await ann.setViewportSize({ width: 900, height: 700 })
  await expect.poll(isNextToChat).toBe(false)
  await expect(ann.getByRole("button", { name: /^Move to/ })).toBeHidden()
  // The panel leaves room for the text field.
  const sendButton = ann.getByRole("button", { name: "Send" })
  await expect(sendButton).toBeInViewport({ ratio: 1 })
})
