/** A web address, without the punctuation that ends the sentence. */
export const LINK = /(https?:\/\/[^\s]*[^\s.,:;!?'")\]])/

/** The link that a message gets a preview of. */
export function firstLink(text: string) {
  const link = LINK.exec(text)?.[0]
  return link && URL.canParse(link) ? link : undefined
}
