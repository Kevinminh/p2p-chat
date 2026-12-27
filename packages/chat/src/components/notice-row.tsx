import { memo } from "react"
import type { Notice } from "../state/state"
import { Time } from "./time"

export const NoticeRow = memo(function Row({ notice }: { notice: Notice }) {
  return (
    <div className="flex items-center gap-3 px-3 md:gap-5 md:px-2 md:pl-4">
      <InfoIcon />
      <p className="min-w-0 flex-1 text-base tracking-[-0.02em] wrap-break-word italic">
        {notice.text}
      </p>
      <Time at={notice.at} />
    </div>
  )
})

/** The solid "i" of the mockup. */
const InfoIcon = () => (
  <span
    aria-hidden
    className="flex size-4 shrink-0 items-center justify-center rounded-full bg-muted-foreground text-[11px] font-bold text-card"
  >
    i
  </span>
)
