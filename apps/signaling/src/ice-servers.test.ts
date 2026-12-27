import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { startIceServers } from "./ice-servers.ts"

const env = { CLOUDFLARE_TURN_KEY_ID: "id", CLOUDFLARE_TURN_API_TOKEN: "token" }
const turn = (credential: string) => [
  { urls: ["turn:turn.example.com"], username: "u", credential },
]
const answer = (credential: string) =>
  Response.json({ iceServers: turn(credential) }, { status: 201 })
const HOUR = 60 * 60 * 1000

const cloudflare = vi.fn<typeof fetch>()
const log: string[] = []

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal("fetch", cloudflare.mockReset())
  log.length = 0
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const start = (settings: Record<string, string>) =>
  startIceServers(settings, (line) => log.push(line))

test("without a key there is only STUN", async () => {
  const getIceServers = await start({})
  expect(JSON.stringify(getIceServers())).toContain("stun:")
  expect(JSON.stringify(getIceServers())).not.toContain("turn:")
  expect(cloudflare).not.toHaveBeenCalled()
})

test("the password from Cloudflare is renewed every hour", async () => {
  cloudflare.mockResolvedValueOnce(answer("first"))
  const getIceServers = await start(env)
  expect(getIceServers()).toEqual(turn("first"))

  cloudflare.mockResolvedValueOnce(answer("second"))
  await vi.advanceTimersByTimeAsync(HOUR)
  expect(getIceServers()).toEqual(turn("second"))
})

test("when Cloudflare fails, the server works with what it has", async () => {
  cloudflare.mockResolvedValueOnce(new Response("", { status: 500 }))
  const getIceServers = await start(env)
  expect(JSON.stringify(getIceServers())).toContain("stun:")

  cloudflare.mockResolvedValueOnce(answer("first"))
  await vi.advanceTimersByTimeAsync(60_000)
  expect(getIceServers()).toEqual(turn("first"))

  cloudflare.mockRejectedValueOnce(new Error("offline"))
  await vi.advanceTimersByTimeAsync(HOUR)
  expect(getIceServers()).toEqual(turn("first"))
  expect(log.join()).not.toContain("token")
})
