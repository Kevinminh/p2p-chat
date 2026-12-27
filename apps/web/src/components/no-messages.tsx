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

export function NoMessages({ isAlone }: { isAlone: boolean }) {
  return (
    <Empty className="p-6">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <MessageCircleIcon />
        </EmptyMedia>
        <EmptyTitle>No messages yet</EmptyTitle>
        <EmptyDescription>
          {isAlone
            ? "You are the first one here. Send the link to the people you want to talk to."
            : "Say hello to the people in the room."}
        </EmptyDescription>
      </EmptyHeader>
      {isAlone && (
        <EmptyContent>
          <InviteButton />
        </EmptyContent>
      )}
    </Empty>
  )
}
