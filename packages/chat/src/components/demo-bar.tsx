import { XIcon } from "lucide-react"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"

const format = new Intl.NumberFormat("en-GB")

type Props = {
  /** Rows that are in the page right now. */
  drawn: number
  total: number
  onRemove: () => void
}

export function DemoBar({ drawn, total, onRemove }: Props) {
  return (
    <div className="flex items-center gap-2 px-6.5 py-2 text-sm max-md:pb-0 md:border-b md:px-5">
      <Badge variant="secondary" className="tabular-nums">
        {drawn} of {format.format(total)} rows drawn
      </Badge>
      <span className="text-muted-foreground max-md:hidden">
        Demo messages. Only you see them.
      </span>
      <Button variant="ghost" size="sm" className="ml-auto" onClick={onRemove}>
        <XIcon data-icon="inline-start" />
        Remove demo
      </Button>
    </div>
  )
}
