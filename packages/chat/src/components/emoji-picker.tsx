import { useState, type RefObject } from "react"
import { Button } from "@workspace/ui/components/button"
import { InputGroupButton } from "@workspace/ui/components/input-group"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover"
import { SmileIcon } from "./icons"

const EMOJIS = [..."😀😂😉😊😍🤩😎🤔😅😢😮😴👍👎👏🙏🙌💪👋🎉🔥✅❌🚀"]

type Props = {
  onPick: (emoji: string) => void
  returnFocusTo: RefObject<HTMLElement | null>
}

export function EmojiPicker({ onPick, returnFocusTo }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={<InputGroupButton size="icon-sm" aria-label="Add an emoji" />}
      >
        <SmileIcon />
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        finalFocus={() => returnFocusTo.current}
        className="grid w-auto grid-cols-6 gap-1 p-2"
      >
        {EMOJIS.map((emoji) => (
          <Button
            key={emoji}
            variant="ghost"
            size="icon-lg"
            className="text-xl"
            onClick={() => {
              onPick(emoji)
              setOpen(false)
            }}
          >
            {emoji}
          </Button>
        ))}
      </PopoverContent>
    </Popover>
  )
}
