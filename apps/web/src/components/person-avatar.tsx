import type * as React from "react"
import { Avatar, AvatarFallback } from "@workspace/ui/components/avatar"

/** Someone's initials, in a color that is always the same for their name. */
export function PersonAvatar({
  name,
  ...props
}: { name: string } & React.ComponentProps<typeof Avatar>) {
  const hue = hueOf(name)
  return (
    <Avatar aria-hidden {...props}>
      <AvatarFallback
        className="font-medium"
        style={{
          backgroundColor: `oklch(0.92 0.05 ${hue})`,
          color: `oklch(0.4 0.12 ${hue})`,
        }}
      >
        {initialsOf(name)}
      </AvatarFallback>
    </Avatar>
  )
}

/** One of eight colors that are easy to tell apart. */
function hueOf(name: string) {
  let hash = 0
  for (const letter of name) hash = (hash * 31 + letter.codePointAt(0)!) | 0
  return (Math.abs(hash) % 8) * 45
}

function initialsOf(name: string) {
  const words = name.trim().split(/\s+/)
  const picked = words.length > 1 ? [words[0], words[words.length - 1]] : words
  return picked.map((word) => [...word][0]?.toUpperCase()).join("")
}
