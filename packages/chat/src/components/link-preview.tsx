import type { Preview } from "@workspace/protocol/link-preview"

/**
 * A card with what is behind a link. A wide picture goes on top, and a small or square
 * one, such as a logo, next to the text.
 */
export function LinkPreview({
  url,
  preview,
}: {
  url: string
  preview: Preview
}) {
  const { title, description, image } = preview
  const ratio = image ? image.width / image.height : 0
  const isWide = image !== undefined && image.width >= 300 && ratio >= 1.3

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="group/preview mt-2 mb-1 flex max-w-md overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-xs transition-[border-color,box-shadow] outline-none hover:border-primary/50 hover:shadow-md focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 data-wide:flex-col"
      data-wide={isWide || undefined}
    >
      {image && (
        <div
          className="w-24 shrink-0 overflow-hidden border-r bg-muted group-data-wide/preview:w-full group-data-wide/preview:border-r-0 group-data-wide/preview:border-b sm:w-28"
          // The room is there before the picture is drawn, so nothing jumps.
          style={isWide ? { aspectRatio: Math.min(ratio, 2) } : undefined}
        >
          <img
            src={image.src}
            alt=""
            className="size-full object-cover transition-transform duration-300 group-hover/preview:scale-[1.02] motion-reduce:transition-none"
          />
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-3.5 py-3 tracking-normal">
        <span className="truncate text-xs text-muted-foreground">
          {new URL(url).hostname.replace(/^www\./, "")}
        </span>
        <span className="group-hover/preview:text-link line-clamp-2 text-sm leading-snug font-semibold wrap-anywhere">
          {title}
        </span>
        {description && (
          <span className="line-clamp-2 text-sm leading-snug wrap-anywhere text-muted-foreground">
            {description}
          </span>
        )}
      </div>
    </a>
  )
}
