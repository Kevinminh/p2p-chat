import {
  MAX_IMAGE,
  type PageInfo,
  type Preview,
} from "@workspace/protocol/link-preview"

const MAX_SIDE = 640

/**
 * Asks our server what is behind a link, because a browser may not read other
 * websites itself. Only the person who writes the link does this. The others get the
 * result over the data channel.
 */
export const previewsFrom =
  (endpoint: string) =>
  async (url: string): Promise<Preview | undefined> => {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    })
    if (response.status !== 200) return undefined
    const page = (await response.json()) as PageInfo
    const image =
      page.image && (await shrink(page.image).catch(() => undefined))
    return {
      title: page.title,
      description: page.description,
      image: image || undefined,
    }
  }

/** Makes a picture small enough to send together with a message. */
async function shrink(src: string): Promise<Preview["image"]> {
  const picture = new Image()
  picture.src = src
  await picture.decode()
  const { naturalWidth, naturalHeight } = picture
  const scale = Math.min(1, MAX_SIDE / Math.max(naturalWidth, naturalHeight))

  const canvas = document.createElement("canvas")
  const width = (canvas.width = Math.max(1, Math.round(naturalWidth * scale)))
  const height = (canvas.height = Math.max(
    1,
    Math.round(naturalHeight * scale)
  ))
  const context = canvas.getContext("2d")!
  // A JPEG can't be transparent, and would turn black there.
  context.fillStyle = "white"
  context.fillRect(0, 0, width, height)
  context.drawImage(picture, 0, 0, width, height)

  for (const quality of [0.8, 0.6, 0.4]) {
    const small = canvas.toDataURL("image/jpeg", quality)
    if (small.length <= MAX_IMAGE) return { src: small, width, height }
  }
}
