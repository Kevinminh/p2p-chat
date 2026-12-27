import { expect, test } from "@playwright/test"

test("a suggestion follows what you write, until you turn it off", async ({
  page,
}) => {
  const asked: string[] = []
  let isDown = false
  // The test plays our server, and Jev behind it.
  await page.route("/api/suggest-action", (route) => {
    if (isDown) return route.fulfill({ status: 503 })
    const { text } = route.request().postDataJSON()
    asked.push(text)
    const action = /document/.test(text) ? "create_document" : undefined
    return route.fulfill({ json: { action } })
  })
  await page.goto(`/?room=${crypto.randomUUID()}`)
  await expect(page.getByText("your text goes to our server")).toBeVisible()
  await page.getByLabel("Your name").fill("Ann")
  await page.getByRole("button", { name: "Join the chat" }).click()
  const input = page.getByPlaceholder("Write to everyone")
  const suggestion = page.getByRole("button", { name: /Create a document/ })
  const text = "I will create a document right away!"

  // On from the start. It asks once, and not for every letter.
  await input.pressSequentially(text)
  await expect(suggestion).toBeVisible()
  expect(asked).toEqual([text])

  // It goes away when it no longer fits, when dismissed, and when the message is sent.
  await input.fill("How was your weekend?")
  await expect(suggestion).toBeHidden()
  await input.fill(text)
  await expect(suggestion).toBeVisible()
  await input.press("Escape")
  await expect(suggestion).toBeHidden()
  await input.press("Enter")
  await input.fill(text)
  await expect(suggestion).toBeVisible()
  await input.press("Enter")
  await expect(suggestion).toBeHidden()

  isDown = true
  await input.fill("Another document, while Jev is down")
  await page.waitForTimeout(1000)
  await expect(suggestion).toBeHidden()
  await input.press("Enter")
  await expect(
    page.getByRole("article").getByText("Another document")
  ).toBeVisible()

  // Turned off, nothing leaves the browser, also after a reload.
  isDown = false
  await page.getByRole("button", { name: "Suggestions, on" }).click()
  await page.getByRole("switch", { name: "Suggest actions" }).click()
  await page.keyboard.press("Escape")
  asked.length = 0
  await input.fill(text)
  await page.waitForTimeout(1000)
  await page.reload()
  await expect(
    page.getByRole("button", { name: "Suggestions, off" })
  ).toBeVisible()
  await input.fill(text)
  await page.waitForTimeout(1000)
  expect(asked).toEqual([])
})
