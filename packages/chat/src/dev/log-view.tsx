import { memo } from "react"
import { ChevronRightIcon } from "lucide-react"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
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
      <div className="flex items-center justify-between gap-2 px-4 py-1">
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

/** Columns, so the texts line up. On a phone the text gets its own line. */
const ROW =
  "grid grid-cols-[auto_1fr_1rem] items-center gap-x-3 gap-y-1 px-4 py-1.5 @2xl:grid-cols-[auto_6.5rem_1fr_1rem]"

/** Entries never change, so a new one doesn't draw the others again. */
const LogRow = memo(({ entry }: { entry: LogEntry }) => {
  const { at, source, text, data, isWarning } = entry
  const line = (
    <>
      <time className="text-muted-foreground tabular-nums">
        {time.format(at)}
      </time>
      <Badge variant={isWarning ? "destructive" : "secondary"}>{source}</Badge>
      <span className="col-span-2 min-w-0 wrap-anywhere @2xl:col-span-1">
        {text}
      </span>
    </>
  )
  return (
    <li className="border-t">
      {data === undefined ? (
        <div className={ROW}>{line}</div>
      ) : (
        <details className="group">
          <summary className={cn(ROW, "cursor-pointer hover:bg-muted/50")}>
            {line}
            <ChevronRightIcon
              aria-hidden
              className="col-start-3 row-start-1 size-4 text-muted-foreground group-open:rotate-90 @2xl:col-start-4"
            />
          </summary>
          <pre className="mx-4 mb-2 max-h-60 overflow-auto rounded-md bg-muted p-2 whitespace-pre-wrap">
            {typeof data === "string" ? data : JSON.stringify(data, null, 2)}
          </pre>
        </details>
      )}
    </li>
  )
})
