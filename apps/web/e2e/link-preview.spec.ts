import { expect, test, type Browser } from "@playwright/test"

async function join(browser: Browser, room: string, name: string) {
  const page = await (await browser.newContext()).newPage()
  const asked: string[] = []
  // The test plays our server, so it doesn't depend on a real website.
  await page.route("/api/link-preview", (route) => {
    asked.push(route.request().postDataJSON().url)
    return route.fulfill({
      json: {
        title: "Meeting notes",
        description: "What we decided on Monday",
        image: `data:image/png;base64,${ONE_PIXEL}`,
      },
    })
  })
  await page.goto(`/?room=${room}`)
  await page.getByLabel("Your name").fill(name)
  await page.getByRole("button", { name: "Join the chat" }).click()
  return { page, asked }
}

const ONE_PIXEL =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="

test("the sender makes the preview, and the others get it from the sender", async ({
  browser,
}) => {
  const room = crypto.randomUUID()
  const ann = await join(browser, room, "Ann")
  const bob = await join(browser, room, "Bob")
  await expect(
    ann.page.getByRole("heading", { name: "Participants (2)" })
  ).toBeVisible()

  const link = "https://www.example.com/notes"
  await ann.page.getByPlaceholder("Write to everyone").fill(`Here: ${link}`)
  await ann.page.keyboard.press("Enter")

  const cat = await join(browser, room, "Cat")
  for (const { page } of [ann, bob, cat]) {
    const card = page.getByRole("link", { name: /Meeting notes/ })
    await expect(card).toContainText("example.com")
    await expect(card).toHaveAttribute("href", link)
    // The picture came with the message, as a small JPEG.
    await expect(card.locator("img")).toHaveAttribute(
      "src",
      /^data:image\/jpeg/
    )
  }
  expect(ann.asked).toEqual([link])
  expect([...bob.asked, ...cat.asked]).toEqual([])
})
