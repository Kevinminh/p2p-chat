import { useState } from "react"
import { CheckIcon, ClipboardIcon } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { getLog } from "../log"
import type { RoomInfo } from "../rtc/inspect"
import type { Chat } from "../state/chat"
import { makeReport } from "./report"

/** For a bug report: everything in this panel, for someone who isn't here. */
export function CopyReport({ chat, info }: { chat: Chat; info?: RoomInfo }) {
  const [result, setResult] = useState<"copied" | "failed">()

  // Browsers only allow copying on https and on localhost.
  if (!window.isSecureContext) return null

  const copy = async () => {
    const report = makeReport({
      roomName: chat.roomName,
      me: chat.me,
      snapshot: chat.getSnapshot(),
      info,
      syncs: chat.syncCheck.getSnapshot(),
      entries: getLog(),
      browser: navigator.userAgent,
      now: Date.now(),
    })
    setResult(
      await navigator.clipboard.writeText(report).then(
        () => "copied",
        () => "failed"
      )
    )
    setTimeout(() => setResult(undefined), 2000)
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <Button variant="outline" size="sm" onClick={copy}>
        {result === "copied" ? (
          <CheckIcon data-icon="inline-start" />
        ) : (
          <ClipboardIcon data-icon="inline-start" />
        )}
        <span aria-live="polite">
          {result === "copied"
            ? "Report copied"
            : result === "failed"
              ? "Could not copy"
              : "Copy debug report"}
        </span>
      </Button>
      <p className="text-xs text-muted-foreground">
        For a bug report. It has the names and the room, but no messages and no
        network addresses.
      </p>
    </div>
  )
}
