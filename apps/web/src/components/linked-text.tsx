/** A web address, without the punctuation that ends the sentence. */
const LINK = /(https?:\/\/[^\s]*[^\s.,:;!?'")\]])/

/** Text with clickable links. React escapes the rest, so it can't add HTML. */
export function LinkedText({ text }: { text: string }) {
  // `split` with a group puts the links at the odd positions.
  return text.split(LINK).map((part, i) =>
    i % 2 === 0 ? (
      part
    ) : (
      <a
        key={i}
        href={part}
        target="_blank"
        rel="noreferrer"
        className="text-link underline underline-offset-3"
      >
        {part}
      </a>
    )
  )
}
