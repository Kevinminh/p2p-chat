import { Parser } from "htmlparser2"

/** The title, description and picture that a page gives for a preview. */
export function readMeta(html: string) {
  const meta = new Map<string, string>()
  let title: string | undefined
  let isInTitle = false

  const parser = new Parser({
    onopentag(name, attributes: Partial<Record<string, string>>) {
      const key = attributes.property ?? attributes.name
      const content = attributes.content?.trim()
      isInTitle = name === "title" && title === undefined
      if (name === "meta" && key && content && !meta.has(key))
        meta.set(key, content)
    },
    ontext(text) {
      if (isInTitle) title = (title ?? "") + text
    },
    onclosetag() {
      isInTitle = false
    },
  })
  parser.end(html)

  /** Open Graph first, and then what a page without it has. */
  const first = (...keys: string[]) =>
    keys.map((key) => meta.get(key)).find(Boolean)
  return {
    title: first("og:title", "twitter:title") ?? title?.trim(),
    description: first("og:description", "twitter:description", "description"),
    image: first("og:image", "og:image:url", "twitter:image"),
  }
}
