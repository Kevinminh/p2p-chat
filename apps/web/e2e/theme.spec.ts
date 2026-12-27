import { expect, test, type Page } from "@playwright/test"

const background = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor)

async function choose(page: Page, name: string) {
  await page.getByRole("button", { name: "Choose a theme" }).click()
  await page.getByRole("menuitemradio", { name }).click()
  await page.keyboard.press("Escape")
}

test("a theme changes the whole page, and a refresh keeps it", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" })
  await page.goto(`/?room=${crypto.randomUUID()}`)
  await page.getByLabel("Your name").fill("Ann")
  await page.getByRole("button", { name: "Join the chat" }).click()
  const html = page.locator("html")

  // The design is light, so a dark computer doesn't change that by itself.
  const light = await background(page)
  expect(light).toBe("oklch(1 0 259.8)")
  await choose(page, "Same as computer")
  const dark = await background(page)
  expect(dark).not.toBe(light)
  await choose(page, "Light")
  expect(await background(page)).toBe(light)
  await choose(page, "Dark")
  expect(await background(page)).toBe(dark)

  await choose(page, "Forest")
  await expect(html).toHaveAttribute("data-theme", "forest")
  const darkForest = await background(page)
  expect(darkForest).not.toBe(dark)

  await page.reload()
  await expect(html).toHaveAttribute("data-theme", "forest")
  expect(await background(page)).toBe(darkForest)
})
