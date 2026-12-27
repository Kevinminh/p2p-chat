import { promisify } from "node:util"
import { expect, test, vi } from "vitest"
import * as undici from "undici"
import {
  isPublicAddress,
  publicLookup,
  readUpTo,
  safeFetch,
} from "./safe-fetch"

// The real one, but the tests can see the calls and give their own answer.
vi.mock("undici", async (original) => {
  const actual = await original<typeof undici>()
  return { ...actual, fetch: vi.fn(actual.fetch) }
})
const signal = AbortSignal.timeout(5000)

test.each([
  "127.0.0.1",
  "10.1.2.3",
  "172.17.0.2",
  "192.168.1.1",
  "169.254.169.254",
  "100.64.0.1",
  "0.0.0.0",
  "::1",
  "::",
  "::ffff:127.0.0.1",
  "64:ff9b::7f00:1",
  "2002:7f00:1::",
  "fe80::1",
  "fd00::1",
])("%s is not public", (address) => {
  expect(isPublicAddress(address)).toBe(false)
})

test.each(["1.1.1.1", "172.32.0.1", "2606:4700:4700::1111"])(
  "%s is public",
  (address) => expect(isPublicAddress(address)).toBe(true)
)

test("a name that leads to a private address is refused", async () => {
  await expect(promisify(publicLookup)("localhost", {})).rejects.toThrow(
    "not public"
  )
  await expect(safeFetch("http://localhost/", signal)).rejects.toThrow()
})

test.each([
  "http://127.0.0.1/",
  // Other ways to write the same address.
  "http://2130706433/",
  "http://0x7f.1/",
  "http://[::1]/",
  "http://[::ffff:127.0.0.1]/",
  "http://example.com:5432/",
  "file:///etc/passwd",
])("%s is refused before connecting", async (url) => {
  vi.mocked(undici.fetch).mockClear()
  await expect(safeFetch(url, signal)).rejects.toThrow()
  expect(undici.fetch).not.toHaveBeenCalled()
})

test("a redirect to a private address is refused", async () => {
  vi.mocked(undici.fetch).mockResolvedValueOnce(
    new undici.Response(null, {
      status: 302,
      headers: { location: "http://169.254.169.254/latest/meta-data" },
    })
  )
  await expect(safeFetch("https://example.com/", signal)).rejects.toThrow(
    "not public"
  )
})

test("reading stops at the limit", async () => {
  const chunks = (async function* () {
    for (let i = 0; i < 10; i++) yield new Uint8Array(10)
  })()
  const { bytes, isCut } = await readUpTo(chunks, 25)
  expect(bytes).toHaveLength(25)
  expect(isCut).toBe(true)
})
