import type { ReactNode } from "react"
import { cn } from "@workspace/ui/lib/utils"

export type Tone = "good" | "waiting" | "bad"

const DOT: Record<Tone, string> = {
  good: "bg-good",
  waiting: "bg-waiting motion-safe:animate-pulse",
  bad: "bg-destructive",
}

/** A colored dot with a word next to it, so the color is never the only sign. */
export function StateLabel({
  tone,
  children,
}: {
  tone: Tone
  children: ReactNode
}) {
  return (
    <span className="inline-flex items-center gap-2 font-medium">
      <span aria-hidden className={cn("size-2 rounded-full", DOT[tone])} />
      {children}
    </span>
  )
}
