import { expect, test, type Browser, type Page } from "@playwright/test"

// Browsers keep a page for the back button. Playwright turns that off by itself.
test.use({
  launchOptions: { ignoreDefaultArgs: ["--disable-back-forward-cache"] },
})

async function join(browser: Browser, room: string, name: string) {
  const page = await (await browser.newContext()).newPage()
  await page.goto(`/?room=${room}`)
  await page.getByLabel("Your name").fill(name)
  await page.getByRole("button", { name: "Join the chat" }).click()
  return page
}

const isWith = (page: Page, count: number) =>
  expect(
    page.getByRole("heading", { name: `Participants (${count})` })
  ).toBeVisible()

test("the back button returns to a chat that works", async ({ browser }) => {
  const room = crypto.randomUUID()
  const ann = await join(browser, room, "Ann")
  const bob = await join(browser, room, "Bob")
  await isWith(ann, 2)

  await ann.goto("data:text/html,Another page")
  await isWith(bob, 1)
  // `goBack` waits for a page load, but a kept page doesn't load again.
  await ann.evaluate(() => history.back())
  await isWith(ann, 2)
  await expect(
    bob.getByRole("region", { name: "Messages" }).getByText("Ann is back")
  ).toBeVisible()

  await ann.getByPlaceholder("Write to everyone").fill("Hello again")
  await ann.keyboard.press("Enter")
  await expect(bob.getByRole("article").getByText("Hello again")).toBeVisible()
})
