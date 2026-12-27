import { memo } from "react"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { clearLog, MAX_LOG, type LogEntry } from "../log"

const time = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  fractionalSecondDigits: 3,
})

export function LogView({ entries }: { entries: LogEntry[] }) {
  return (
    <>
      <div className="flex items-center justify-between gap-2 px-3 py-1">
        <p className="text-xs text-muted-foreground">
          Newest first, up to {MAX_LOG}. Only in this browser.
        </p>
        <Button variant="ghost" size="xs" onClick={clearLog}>
          Clear
        </Button>
      </div>
      <ol className="font-mono text-xs">
        {entries.toReversed().map((entry) => (
          <LogRow key={entry.id} entry={entry} />
        ))}
      </ol>
    </>
  )
}

/** Entries never change, so a new one doesn't draw the others again. */
const LogRow = memo(({ entry }: { entry: LogEntry }) => {
  const { at, source, text, data, isWarning } = entry
  const line = (
    <>
      <time className="text-muted-foreground tabular-nums">
        {time.format(at)}
      </time>{" "}
      <Badge variant={isWarning ? "destructive" : "secondary"}>{source}</Badge>{" "}
      {text}
    </>
  )
  return (
    <li className="border-t px-3 py-1 break-words">
      {data === undefined ? (
        line
      ) : (
        <details>
          <summary className="cursor-pointer">{line}</summary>
          <pre className="mt-1 max-h-60 overflow-auto rounded-md bg-muted p-2 whitespace-pre-wrap">
            {typeof data === "string" ? data : JSON.stringify(data, null, 2)}
          </pre>
        </details>
      )}
    </li>
  )
})
