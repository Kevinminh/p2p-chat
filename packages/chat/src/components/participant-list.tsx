import type { Peer } from "@workspace/protocol/room"
import { Badge } from "@workspace/ui/components/badge"
import { InviteButton } from "./invite-button"
import { PersonAvatar } from "./person-avatar"

export function ParticipantList({ people, me }: { people: Peer[]; me: Peer }) {
  const sorted = people.toSorted((a, b) => a.name.localeCompare(b.name))
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ul className="flex min-h-0 flex-1 flex-col gap-5.5 overflow-y-auto px-4.5 pt-7 pb-6 md:gap-1 md:px-3 md:pt-2">
        {sorted.map((person) => (
          <li
            key={person.id}
            className="flex items-center gap-2.5 text-base leading-[1.4] tracking-[-0.02em] md:px-2 md:py-1.5"
          >
            <PersonAvatar name={person.name} className="hidden md:flex" />
            <span className="min-w-0 wrap-anywhere">{person.name}</span>
            {person.id === me.id && <Badge variant="secondary">You</Badge>}
          </li>
        ))}
      </ul>
      <InviteButton className="m-3.5 shrink-0" />
    </div>
  )
}
