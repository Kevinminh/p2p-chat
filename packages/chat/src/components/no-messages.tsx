import { MessageCircleIcon } from "lucide-react"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui/components/empty"
import { InviteButton } from "./invite-button"

type Props = {
  isAlone: boolean
  /** Without the server, we can't know who else is in the room. */
  isOnline: boolean
}

export function NoMessages({ isAlone, isOnline }: Props) {
  return (
    // In a low window this scrolls, so the text field below it stays in view.
    <Empty className="justify-center-safe overflow-y-auto p-6">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <MessageCircleIcon />
        </EmptyMedia>
        <EmptyTitle>No messages yet</EmptyTitle>
        <EmptyDescription>{describe(isAlone, isOnline)}</EmptyDescription>
      </EmptyHeader>
      {isAlone && (
        <EmptyContent>
          <InviteButton />
        </EmptyContent>
      )}
    </Empty>
  )
}

function describe(isAlone: boolean, isOnline: boolean) {
  if (!isAlone) return "Say hello to the people in the room."
  return isOnline
    ? "You are the first one here. Send the link to the people you want to talk to."
    : "You will see who is here as soon as you are connected to the server."
}
