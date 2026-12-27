import type * as React from "react"
import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
} from "@workspace/ui/components/avatar"
import { cn } from "@workspace/ui/lib/utils"

/** Someone's initials, in a color that is always the same for their name. */
export function PersonAvatar({
  name,
  isConnected,
  ...props
}: {
  name: string
  /** Shows a green or a gray dot. Say the same in words next to the avatar. */
  isConnected?: boolean
} & React.ComponentProps<typeof Avatar>) {
  const hue = hueOf(name)
  return (
    <Avatar aria-hidden {...props}>
      <AvatarFallback
        className="font-medium"
        style={{
          backgroundColor: `light-dark(oklch(0.92 0.05 ${hue}), oklch(0.38 0.07 ${hue}))`,
          color: `light-dark(oklch(0.4 0.12 ${hue}), oklch(0.9 0.06 ${hue}))`,
        }}
      >
        {initialsOf(name)}
      </AvatarFallback>
      {isConnected !== undefined && (
        <AvatarBadge
          className={cn(
            "ring-card",
            isConnected ? "bg-good" : "bg-muted-foreground"
          )}
        />
      )}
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
