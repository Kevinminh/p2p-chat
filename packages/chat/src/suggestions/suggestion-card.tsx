import {
  AlarmClockIcon,
  CalendarPlusIcon,
  ChartColumnIcon,
  FilePlusIcon,
  ListTodoIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react"
import type { Action } from "@workspace/protocol/suggestion"
import { Button } from "@workspace/ui/components/button"

type Look = { Icon: LucideIcon; label: string; note: string }

const LOOKS: Record<Action, Look> = {
  create_document: {
    Icon: FilePlusIcon,
    label: "Create a document",
    note: "Start writing it together",
  },
  schedule_meeting: {
    Icon: CalendarPlusIcon,
    label: "Schedule a meeting",
    note: "Find a time for everyone here",
  },
  create_task: {
    Icon: ListTodoIcon,
    label: "Create a task",
    note: "Keep track of what you promised",
  },
  set_reminder: {
    Icon: AlarmClockIcon,
    label: "Remind me",
    note: "Come back to this later",
  },
  start_poll: {
    Icon: ChartColumnIcon,
    label: "Start a poll",
    note: "Let everyone vote",
  },
}

type Props = { action: Action; onDismiss: () => void }

/** Floats above the composer, so nothing moves while you write. */
export function SuggestionCard({ action, onDismiss }: Props) {
  const { Icon, label, note } = LOOKS[action]
  return (
    <div className="absolute inset-x-0 bottom-full z-10 mb-2 flex animate-in items-center gap-1 rounded-2xl bg-popover p-1.5 text-popover-foreground shadow-lg ring-1 ring-foreground/10 duration-200 fade-in-0 slide-in-from-bottom-2 motion-reduce:animate-none">
      {/* Only the look for now: choosing it doesn't do anything yet. */}
      <Button
        type="button"
        variant="ghost"
        title="Not available yet"
        className="h-10 min-w-0 flex-1 justify-start gap-2.5 px-2.5 text-base"
      >
        <Icon className="size-5 text-primary" />
        <span className="shrink-0">{label}</span>
        <span className="truncate font-normal text-muted-foreground">
          {note}
        </span>
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="Dismiss the suggestion"
        title="Dismiss (Esc)"
        onClick={onDismiss}
      >
        <XIcon />
      </Button>
    </div>
  )
}
