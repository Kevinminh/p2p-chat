import type { PageInfo } from "@workspace/protocol/link-preview"
import { readMeta } from "./read-meta"
import { readUpTo, safeFetch } from "./safe-fetch"

const TIMEOUT_MS = 6000
const MAX_PAGE = 1024 * 1024
const MAX_PICTURE = 4 * 1024 * 1024
/** No SVG, because that can contain more than a picture. */
const PICTURE = /^image\/(jpeg|png|webp|gif|avif)$/

/** Reads what a page says about itself, with its picture inside the answer. */
export async function getPageInfo(
  address: string
): Promise<PageInfo | undefined> {
  const signal = AbortSignal.timeout(TIMEOUT_MS)
  const { response, url } = await safeFetch(address, signal)
  if (!response.ok || typeOf(response) !== "text/html") {
    await response.body?.cancel()
    return undefined
  }

  // What we need is at the top, so the first part of a long page is enough.
  const { bytes } = await readUpTo(response.body, MAX_PAGE)
  const { title, description, image } = readMeta(bytes.toString("utf8"))
  if (!title) return undefined
  return {
    title: title.slice(0, 200),
    description: description?.slice(0, 300),
    image: image && (await getPicture(new URL(image, url), signal)),
  }
}

async function getPicture(url: URL, signal: AbortSignal) {
  try {
    const { response } = await safeFetch(url.href, signal)
    const type = typeOf(response)
    if (!response.ok || !PICTURE.test(type)) {
      await response.body?.cancel()
      return undefined
    }
    const { bytes, isCut } = await readUpTo(response.body, MAX_PICTURE)
    return isCut ? undefined : `data:${type};base64,${bytes.toString("base64")}`
  } catch {
    return undefined // A preview without a picture is fine too.
  }
}

const typeOf = (response: {
  headers: { get: (name: string) => string | null }
}) =>
  (response.headers.get("content-type") ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase()
