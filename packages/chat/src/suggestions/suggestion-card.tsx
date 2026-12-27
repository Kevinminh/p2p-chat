import {
  AlarmClockIcon,
  BugIcon,
  CalendarPlusIcon,
  ChartColumnIcon,
  CircleCheckBigIcon,
  CoffeeIcon,
  FilePlusIcon,
  LanguagesIcon,
  ListChecksIcon,
  ListTodoIcon,
  MailIcon,
  MapPinIcon,
  MonitorUpIcon,
  PaperclipIcon,
  PencilRulerIcon,
  PhoneIcon,
  PizzaIcon,
  ReceiptTextIcon,
  ScrollTextIcon,
  TimerIcon,
  UserPlusIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react"
import type { Action } from "@workspace/protocol/suggestion"
import { Button } from "@workspace/ui/components/button"

type Look = { Icon: LucideIcon; label: string; note: string }

export const LOOKS: Record<Action, Look> = {
  create_document: {
    Icon: FilePlusIcon,
    label: "Create a document",
    note: "Start writing it together",
  },
  make_list: {
    Icon: ListChecksIcon,
    label: "Make a list",
    note: "Tick things off together",
  },
  open_whiteboard: {
    Icon: PencilRulerIcon,
    label: "Open a whiteboard",
    note: "Draw it for everyone",
  },
  start_call: {
    Icon: PhoneIcon,
    label: "Start a call",
    note: "Talk now instead of writing",
  },
  schedule_meeting: {
    Icon: CalendarPlusIcon,
    label: "Schedule a meeting",
    note: "Find a time for everyone here",
  },
  share_screen: {
    Icon: MonitorUpIcon,
    label: "Share your screen",
    note: "Show what you are looking at",
  },
  share_file: {
    Icon: PaperclipIcon,
    label: "Share a file",
    note: "Send it to everyone here",
  },
  share_location: {
    Icon: MapPinIcon,
    label: "Share your location",
    note: "Show where you are",
  },
  invite_person: {
    Icon: UserPlusIcon,
    label: "Invite someone",
    note: "Send them a link to this chat",
  },
  create_task: {
    Icon: ListTodoIcon,
    label: "Create a task",
    note: "Keep track of what to do",
  },
  set_reminder: {
    Icon: AlarmClockIcon,
    label: "Remind me",
    note: "Come back to this later",
  },
  start_timer: {
    Icon: TimerIcon,
    label: "Start a timer",
    note: "Everyone sees the time left",
  },
  start_poll: {
    Icon: ChartColumnIcon,
    label: "Start a poll",
    note: "Let everyone vote",
  },
  save_decision: {
    Icon: CircleCheckBigIcon,
    label: "Save the decision",
    note: "Make it easy to find again",
  },
  summarize_chat: {
    Icon: ScrollTextIcon,
    label: "Sum up the chat",
    note: "Get the main points",
  },
  translate: {
    Icon: LanguagesIcon,
    label: "Translate",
    note: "Read it in another language",
  },
  send_email: {
    Icon: MailIcon,
    label: "Write an email",
    note: "Reach people outside this chat",
  },
  report_problem: {
    Icon: BugIcon,
    label: "Report a problem",
    note: "Save what went wrong",
  },
  set_away: {
    Icon: CoffeeIcon,
    label: "Show that you are away",
    note: "Others see when you are back",
  },
  order_food: {
    Icon: PizzaIcon,
    label: "Order food",
    note: "Collect what everyone wants",
  },
  split_bill: {
    Icon: ReceiptTextIcon,
    label: "Split the bill",
    note: "Work out who owes what",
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
