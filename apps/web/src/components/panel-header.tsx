import type { ReactNode } from "react"

export function PanelHeader({
  title,
  children,
}: {
  title: string
  children?: ReactNode
}) {
  return (
    <header className="flex h-15.5 shrink-0 items-center justify-between gap-2 border-b pr-5 pl-6.5">
      <h1 className="truncate text-lg font-semibold">{title}</h1>
      {children}
    </header>
  )
}
