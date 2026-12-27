import { lookup } from "node:dns"
import { BlockList, isIP, type LookupFunction } from "node:net"
import { Agent, fetch } from "undici"

/**
 * Fetches a page that a stranger picked. Without these checks, they could make our
 * server open things that only it can reach, such as a database on its own network
 * (server-side request forgery, SSRF).
 */
const MAX_REDIRECTS = 4

const privateNetworks = new BlockList()
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
] as const)
  privateNetworks.addSubnet(network, prefix)
// Parts of the public range below that can lead to an IPv4 address, or nowhere.
privateNetworks.addSubnet("2001::", 23, "ipv6")
privateNetworks.addSubnet("2001:db8::", 32, "ipv6")
privateNetworks.addSubnet("2002::", 16, "ipv6")

/** All public IPv6 addresses start with these three bits. */
const publicIPv6 = new BlockList()
publicIPv6.addSubnet("2000::", 3, "ipv6")

export function isPublicAddress(address: string) {
  if (isIP(address) === 4) return !privateNetworks.check(address)
  return (
    publicIPv6.check(address, "ipv6") && !privateNetworks.check(address, "ipv6")
  )
}

/** A name can point to a private address too, so check what it really leads to. */
export const publicLookup: LookupFunction = (hostname, options, callback) =>
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, "")
    if (!addresses.every(({ address }) => isPublicAddress(address)))
      return callback(new Error("This address is not public"), "")
    if (options.all) callback(null, addresses)
    else callback(null, addresses[0].address, addresses[0].family)
  })

// The check is part of connecting. With a check before it, the name could lead to
// another address by the time we connect.
const publicOnly = new Agent({ connect: { lookup: publicLookup } })

/** An address without a name is never looked up, so it needs its own check. */
function checkUrl(url: URL) {
  const host = url.hostname.replace(/^\[|\]$/g, "")
  if (url.protocol !== "https:" && url.protocol !== "http:")
    throw new Error("Only web addresses")
  if (url.port) throw new Error("Only the standard ports")
  if (isIP(host) && !isPublicAddress(host))
    throw new Error("This address is not public")
}

/** Follows redirects itself, because each one can lead somewhere else. */
export async function safeFetch(address: string, signal: AbortSignal) {
  let url = new URL(address)
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    checkUrl(url)
    const response = await fetch(url, {
      dispatcher: publicOnly,
      redirect: "manual",
      signal,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; LinkPreview/1.0)" },
    })
    const location = response.headers.get("location")
    const isRedirect = response.status >= 300 && response.status < 400
    if (!isRedirect || !location) return { response, url }
    await response.body?.cancel()
    url = new URL(location, url)
  }
  throw new Error("Too many redirects")
}

/** Reads a body, but never more than `max` bytes of it. */
export async function readUpTo(
  body: AsyncIterable<Uint8Array> | null,
  max: number
) {
  const chunks: Uint8Array[] = []
  let size = 0
  for await (const chunk of body ?? []) {
    chunks.push(chunk)
    size += chunk.length
    if (size > max) break
  }
  return { bytes: Buffer.concat(chunks).subarray(0, max), isCut: size > max }
}
