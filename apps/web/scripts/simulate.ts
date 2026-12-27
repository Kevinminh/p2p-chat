import process from "node:process"
import { setTimeout as wait } from "node:timers/promises"
import { parseArgs } from "node:util"
import { chromium, type Browser, type Page } from "@playwright/test"

/**
 * Lets simulated people join a chat and talk now and then, until you press Ctrl+C.
 * Each one has their own browser context, so they connect to each other and to you
 * like people on different computers.
 */
const HELP = `Usage: pnpm simulate [options]

  --people <number>  How many people join, 1 to 25 (default: 3)
  --live             Join the live site instead of localhost:3000
  --url <address>    Join a chat at another address
  --room <name>      The room (default: the one in the address, or the standard room)
  --show             Show their browser windows`

const LOCAL = "http://localhost:3000"
const LIVE = "https://p2p-chat.notert.io"

/** Everyone connects to everyone, and all of them run on this computer. */
const MAX_PEOPLE = 25
const NAMES = [
  ..."Emma Noah Sofia Liam Maja Oscar Nora Lucas Ella Hugo".split(" "),
  ..."Alma Elias Freja Theo Ingrid Axel Clara Felix Olivia Jonas".split(" "),
  ..."Selma Viktor Amira Mateo Yuki".split(" "),
]
const LINES = [
  "Good morning everyone!",
  "Can you all hear me? 😄",
  "I pushed my changes, can someone take a look?",
  "Sounds good to me 👍",
  "Give me two minutes, I'm getting coffee.",
  "Who is taking notes today?",
  "The tests are green again 🎉",
  "I have to leave a bit earlier today.",
  "Let's look at that after the meeting.",
  "Good point, I hadn't thought of that.",
  "Does anyone have the link to the design?",
  "I'm almost done with the last part.",
]

const { people, url, show } = readOptions()
const stopping = new AbortController()
const { signal } = stopping
/** A function, because this changes while we wait. */
const isStopping = () => signal.aborted
process.once("SIGINT", () => stopping.abort())
process.once("SIGTERM", () => stopping.abort())

// We handle Ctrl+C ourselves, so that everyone can leave the chat first.
const browser = await chromium.launch({
  channel: "chrome",
  headless: !show,
  handleSIGINT: false,
  handleSIGTERM: false,
})
browser.on("disconnected", () => stopping.abort())
console.log(`${people} people are joining ${url}. Press Ctrl+C to stop.`)

const results = await Promise.allSettled(
  NAMES.slice(0, people).map((name, index) => takePart(browser, name, index))
)
await browser.close()
for (const result of results)
  if (result.status === "rejected") {
    console.error(String(result.reason))
    process.exitCode = 1
  }

async function takePart(from: Browser, name: string, index: number) {
  // One after the other, like in a real meeting.
  await pause(index * 1000)
  if (isStopping()) return
  const context = await from.newContext()
  const page = await context.newPage()
  try {
    await page.goto(url.href)
    await page.getByLabel("Your name").fill(name)
    await page.getByRole("button", { name: "Join the chat" }).click()
    await page.getByPlaceholder("Write to everyone").waitFor()
    console.log(`${name} joined`)
    await talk(page, name)
    await page.getByRole("button", { name: "Leave the chat" }).click()
    console.log(`${name} left`)
  } catch (error) {
    // Closing the windows yourself is fine too.
    if (!isStopping()) throw new Error(`${name} stopped: ${error}`)
  }
}

async function talk(page: Page, name: string) {
  const composer = page.getByPlaceholder("Write to everyone")
  // More people means that each of them says less. Someone starts soon, though.
  let silence = Math.random() * 5000 * people
  for (;;) {
    await pause(silence)
    silence = (2000 + Math.random() * 6000) * people
    if (isStopping()) return
    const line = LINES[Math.floor(Math.random() * LINES.length)]
    // Key by key, so the others see that this person is typing.
    await composer.pressSequentially(line, { delay: 60 })
    await composer.press("Enter")
    console.log(`${name}: ${line}`)
  }
}

/** Ends early when we stop. */
function pause(ms: number) {
  return wait(ms, undefined, { signal }).catch(() => {})
}

function readOptions() {
  try {
    const { values } = parseArgs({
      options: {
        people: { type: "string", default: "3" },
        live: { type: "boolean", default: false },
        url: { type: "string" },
        room: { type: "string" },
        show: { type: "boolean", default: false },
        help: { type: "boolean", default: false },
      },
    })
    if (values.help) {
      console.log(HELP)
      process.exit()
    }
    const count = Number(values.people)
    if (!Number.isInteger(count) || count < 1 || count > MAX_PEOPLE)
      throw new Error(`--people has to be a number from 1 to ${MAX_PEOPLE}`)
    if (values.live && values.url)
      throw new Error("Use --live or --url, not both")
    const address = new URL(values.url ?? (values.live ? LIVE : LOCAL))
    if (values.room) address.searchParams.set("room", values.room)
    return { people: count, url: address, show: values.show }
  } catch (error) {
    console.error(`${(error as Error).message}\n\n${HELP}`)
    process.exit(1)
  }
}
