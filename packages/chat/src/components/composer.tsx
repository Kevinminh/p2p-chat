import { useRef, useState } from "react"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupText,
  InputGroupTextarea,
} from "@workspace/ui/components/input-group"
import { MAX_TEXT } from "@workspace/protocol/chat"
import type { MenuItem } from "../extras"
import { EmojiPicker } from "./emoji-picker"
import { SendIcon } from "./icons"
import { isSubmitKey } from "./is-submit-key"
import { MoreMenu } from "./more-menu"

type Props = {
  onSend: (text: string) => void
  onTyping: () => void
  menuItems?: MenuItem[]
}

export function Composer({ onSend, onTyping, menuItems }: Props) {
  const [draft, setDraft] = useState("")
  const input = useRef<HTMLTextAreaElement>(null)
  const canSend = draft.trim() !== ""

  const submit = () => {
    onSend(draft)
    setDraft("")
  }

  /** Puts the emoji where the cursor is. */
  const insert = (emoji: string) => {
    const { selectionStart: start, selectionEnd: end } = input.current!
    setDraft(draft.slice(0, start) + emoji + draft.slice(end))
  }

  return (
    <form
      className="mx-auto mb-3.5 w-[calc(100%-1.75rem)] max-w-[46.25rem] shrink-0"
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <InputGroup className="border-input bg-card">
        <InputGroupTextarea
          ref={input}
          aria-label="Write to everyone"
          placeholder="Write to everyone"
          value={draft}
          maxLength={MAX_TEXT}
          className="max-h-40 min-h-12 px-3.5 pt-3 pb-0 leading-[1.4] md:text-base"
          onChange={(event) => {
            setDraft(event.target.value)
            if (event.target.value.trim()) onTyping()
          }}
          onKeyDown={(event) => {
            if (!isSubmitKey(event)) return
            event.preventDefault()
            submit()
          }}
        />
        <InputGroupAddon align="block-end">
          {menuItems && <MoreMenu items={menuItems} />}
          <EmojiPicker onPick={insert} returnFocusTo={input} />
          <InputGroupText className="ml-auto text-xs font-normal max-lg:hidden">
            Enter to send, Shift + Enter for a new line
          </InputGroupText>
          <InputGroupButton
            type="submit"
            size="icon-sm"
            variant={canSend ? "default" : "ghost"}
            aria-label="Send"
            className="max-lg:ml-auto"
          >
            <SendIcon />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </form>
  )
}
