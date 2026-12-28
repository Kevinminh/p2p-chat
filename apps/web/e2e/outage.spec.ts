import { spawn, type ChildProcess } from "node:child_process"
import { expect, test, type Browser, type Page } from "@playwright/test"

// This test takes the signaling server down, so it has one of its own.
const PORT = 8790
// An outage is for every room, so one test at a time.
test.describe.configure({ mode: "serial" })
let server: ChildProcess

test.beforeAll(async () => {
  server = spawn("node", ["../signaling/src/server.ts"], {
    env: { ...process.env, PORT: String(PORT) },
  })
  await new Promise((resolve) => server.stdout?.once("data", resolve))
})
test.afterAll(() => void server.kill())

async function join(browser: Browser, name: string, room = "outage") {
  const page = await (await browser.newContext()).newPage()
  await page.addInitScript((url) => {
    const Original = WebSocket
    window.WebSocket = class extends Original {
      // Vite has a WebSocket too. It reloads the page when that one closes.
      constructor(address: string | URL, protocols?: string | string[]) {
        super(String(address).includes(":8787") ? url : address, protocols)
      }
    }
  }, `ws://localhost:${PORT}`)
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

async function chat(from: Page, to: Page, text: string) {
  await from.getByPlaceholder("Write to everyone").fill(text)
  await from.keyboard.press("Enter")
  await expect(messages(to).getByText(text)).toBeVisible()
}

test("while signaling is down, newcomers can't join but the chat goes on", async ({
  browser,
}) => {
  const ann = await join(browser, "Ann")
  const bob = await join(browser, "Bob")
  await isWith(ann, 2)

  await ann.getByRole("button", { name: "DEV mode" }).click()
  const outage = ann.getByRole("switch", { name: "Take the signaling server" })
  await outage.click()
  await expect(ann.getByText("Down for a demo")).toBeVisible()
  for (const page of [ann, bob])
    await expect(page.getByText("Connecting to the server…")).toBeVisible()

  const cat = await join(browser, "Cat")
  const waiting = cat.getByRole("heading", { name: "Waiting to join" })
  await expect(waiting).toBeVisible()
  await expect(cat.getByText("down for a demo")).toBeVisible()
  await chat(ann, bob, "Can you read this?")
  await chat(bob, ann, "Yes, without the server")
  // Cat's browser tries again every two seconds.
  await cat.waitForTimeout(3000)
  await expect(waiting).toBeVisible()
  await expect(cat.getByPlaceholder("Write to everyone")).toBeHidden()
  await expect(outage).toBeChecked()

  await outage.click()
  for (const page of [ann, bob, cat]) await isWith(page, 3)
  await expect(outage).not.toBeChecked()
  await expect(messages(cat).getByText("Yes, without the server")).toBeVisible()
})

test("who was in the chat keeps it, even when they are alone", async ({
  browser,
}) => {
  const ann = await join(browser, "Ann", "alone")
  await isWith(ann, 1)
  await ann.getByRole("button", { name: "DEV mode" }).click()
  const outage = ann.getByRole("switch", { name: "Take the signaling server" })
  await outage.click()
  await expect(ann.getByText("Connecting to the server…")).toBeVisible()
  await ann.getByPlaceholder("Write to everyone").fill("Still here")
  await ann.keyboard.press("Enter")
  await expect(messages(ann).getByText("Still here")).toBeVisible()

  // A refresh makes her a newcomer, who can also stop waiting.
  await ann.reload()
  const waiting = ann.getByRole("heading", { name: "Waiting to join" })
  await expect(waiting).toBeVisible()
  await ann.getByRole("button", { name: "Cancel" }).click()
  await ann.getByLabel("Your name").fill("Ann")
  await ann.getByRole("button", { name: "Join the chat" }).click()
  await expect(waiting).toBeVisible()
  await outage.click()
  await isWith(ann, 1)
})
