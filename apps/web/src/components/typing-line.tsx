import type { Peer } from "@workspace/protocol/room"
import { Marker, MarkerContent } from "@workspace/ui/components/marker"

/** Always takes the same room, so nothing jumps when someone starts typing. */
export function TypingLine({ people }: { people: Peer[] }) {
  return (
    <Marker className="mx-auto h-6 min-h-0 w-full max-w-3xl shrink-0 px-6.5 text-xs md:px-5.5">
      {people.length > 0 && (
        <MarkerContent className="shimmer truncate">
          {describe(people)}
        </MarkerContent>
      )}
    </Marker>
  )
}

function describe(people: Peer[]) {
  const [first, second] = people.map((person) => person.name)
  if (people.length === 1) return `${first} is typing…`
  if (people.length === 2) return `${first} and ${second} are typing…`
  return `${people.length} people are typing…`
}
