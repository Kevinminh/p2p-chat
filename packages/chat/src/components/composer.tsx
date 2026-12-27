import { useRef, useState } from "react"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupText,
  InputGroupTextarea,
} from "@workspace/ui/components/input-group"
import { MAX_TEXT } from "@workspace/protocol/chat"
import { usePreference } from "@workspace/ui/components/preferences"
import type { MenuItem } from "../extras"
import { suggestions } from "../suggestions/setting"
import { SuggestionCard } from "../suggestions/suggestion-card"
import { SuggestionSetting } from "../suggestions/suggestion-setting"
import { useSuggestion } from "../suggestions/use-suggestion"
import { EmojiPicker } from "./emoji-picker"
import { SendIcon } from "./icons"
import { isSubmitKey } from "./is-submit-key"
import { MoreMenu } from "./more-menu"

type Props = {
  onSend: (text: string) => void
  onTyping: () => void
  menuItems?: MenuItem[]
  suggestionsUrl?: string
}

export function Composer({
  onSend,
  onTyping,
  menuItems,
  suggestionsUrl,
}: Props) {
  const [draft, setDraft] = useState("")
  const input = useRef<HTMLTextAreaElement>(null)
  const canSend = draft.trim() !== ""

  const isOn = usePreference(suggestions).value === "on"
  const action = useSuggestion(isOn ? suggestionsUrl : undefined, draft)
  /** Not for this message. The next one starts again. */
  const [dismissed, setDismissed] = useState<typeof action>()

  const submit = () => {
    onSend(draft)
    setDraft("")
    setDismissed(undefined)
  }

  /** Puts the emoji where the cursor is. */
  const insert = (emoji: string) => {
    const { selectionStart: start, selectionEnd: end } = input.current!
    setDraft(draft.slice(0, start) + emoji + draft.slice(end))
  }

  return (
    <form
      className="relative mx-auto mb-3.5 w-[calc(100%-1.75rem)] max-w-[46.25rem] shrink-0"
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <div role="status">
        {canSend && action && action !== dismissed && (
          <SuggestionCard
            action={action}
            onDismiss={() => {
              setDismissed(action)
              input.current?.focus()
            }}
          />
        )}
      </div>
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
            if (event.key === "Escape") setDismissed(action)
            if (!isSubmitKey(event)) return
            event.preventDefault()
            submit()
          }}
        />
        <InputGroupAddon align="block-end">
          {menuItems && <MoreMenu items={menuItems} />}
          <EmojiPicker onPick={insert} returnFocusTo={input} />
          {suggestionsUrl && <SuggestionSetting />}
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
