import type { ReactNode } from "react"

/** Names with their values. A value we don't know yet shows as a dash. */
export function Facts({ facts }: { facts: Record<string, ReactNode> }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 @3xl:grid-cols-4">
      {Object.entries(facts).map(([name, value]) => (
        <div key={name} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{name}</dt>
          <dd className="wrap-anywhere tabular-nums">{value ?? "–"}</dd>
        </div>
      ))}
    </dl>
  )
}
