const format = new Intl.DateTimeFormat("en-GB", { timeStyle: "short" })

export const formatTime = (at: number) => format.format(at)

export function Time({ at }: { at: number }) {
  return (
    <time
      dateTime={new Date(at).toISOString()}
      className="shrink-0 text-sm tabular-nums"
    >
      {formatTime(at)}
    </time>
  )
}
