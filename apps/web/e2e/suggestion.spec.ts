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
    const likely = /document/.test(text) ? 0.96 : 0.2
    const action = likely > 0.7 ? "create_document" : undefined
    const probabilities = {
      only_a_message: 1 - likely,
      create_document: likely,
    }
    const why = {
      model: "jev-test",
      probabilities,
      minProbability: 0.7,
      tokens: 985,
      ms: 180,
    }
    return route.fulfill({ json: { action, why } })
  })
  await page.goto(`/?room=${crypto.randomUUID()}`)
  await expect(page.getByText("your text goes to our server")).toBeVisible()
  await page.getByLabel("Your name").fill("Ann")
  await page.getByRole("button", { name: "Join the chat" }).click()
  const input = page.getByPlaceholder("Write to everyone")
  const suggestion = page.getByRole("button", { name: /Create a document/ })
  const text = "I will create a document right away!"

  // DEV mode shows what Jev answers, also when there is nothing to suggest.
  const tools = page.getByRole("complementary", { name: "Developer tools" })
  await tools.getByRole("button", { name: "DEV mode" }).click()
  await tools.getByRole("tab", { name: "Jev" }).click()
  const jev = tools.getByRole("tabpanel", { name: "Jev" })
  await expect(jev.getByText("Waiting for you to write")).toBeVisible()

  // On from the start. It asks once, and not for every letter.
  await input.pressSequentially(text)
  await expect(suggestion).toBeVisible()
  expect(asked).toEqual([text])
  await expect(jev.getByText(text)).toBeVisible()
  await expect(jev.getByText("Suggests “Create a document”")).toBeVisible()
  await expect(jev.getByRole("listitem").first()).toHaveText(
    /Create a document.*96%/
  )

  // It goes away when it no longer fits, when dismissed, and when the message is sent.
  await input.fill("How was your weekend?")
  await expect(suggestion).toBeHidden()
  await expect(jev.getByText("Suggests nothing")).toBeVisible()
  await expect(jev.getByRole("listitem").first()).toHaveText(
    /Only a message.*80%/
  )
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
  await expect(jev.getByText("The server has no key for Jev")).toBeVisible()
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
  await expect(jev.getByText("Suggestions are off")).toBeVisible()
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

test("an action from a newer server doesn't break an older chat", async ({
  page,
}) => {
  await page.route("/api/suggest-action", (route) =>
    route.fulfill({
      json: {
        action: /song/.test(route.request().postData()!)
          ? "play_music"
          : undefined,
        why: {
          model: "jev-test",
          probabilities: { play_music: 0.6, only_a_message: 0.4 },
          minProbability: 0.7,
          tokens: 985,
          ms: 180,
        },
      },
    })
  )
  await page.goto(`/?room=${crypto.randomUUID()}`)
  await page.getByLabel("Your name").fill("Ann")
  await page.getByRole("button", { name: "Join the chat" }).click()
  await page.getByRole("button", { name: "DEV mode" }).click()
  await page.getByRole("tab", { name: "Jev" }).click()
  const jev = page.getByRole("tabpanel", { name: "Jev" })
  const input = page.getByPlaceholder("Write to everyone")

  await input.fill("Let's play a song")
  await expect(
    jev.getByText("a suggestion this chat doesn't know")
  ).toBeVisible()
  await input.fill("Or something else")
  await expect(jev.getByRole("listitem").first()).toHaveText(/play_music.*60%/)
  await input.press("Enter")
  await expect(
    page.getByRole("article").getByText("Or something else")
  ).toBeVisible()
})
