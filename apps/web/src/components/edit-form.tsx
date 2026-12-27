import { useState } from "react"
import { Button } from "@workspace/ui/components/button"
import { Textarea } from "@workspace/ui/components/textarea"
import { MAX_TEXT } from "@workspace/protocol/chat"
import { isSubmitKey } from "./is-submit-key"

type Props = {
  text: string
  onSave: (text: string) => void
  onCancel: () => void
}

export function EditForm({ text, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState(text)
  const save = () => draft.trim() && onSave(draft)

  return (
    <form
      className="mt-1 flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        save()
      }}
    >
      <Textarea
        autoFocus
        aria-label="Edit message"
        value={draft}
        maxLength={MAX_TEXT}
        className="max-h-40 border-input bg-card md:text-base"
        onChange={(event) => setDraft(event.target.value)}
        onFocus={(event) => event.target.setSelectionRange(-1, -1)}
        onKeyDown={(event) => {
          if (event.key === "Escape") onCancel()
          if (isSubmitKey(event)) {
            event.preventDefault()
            save()
          }
        }}
      />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={!draft.trim()}>
          Save
        </Button>
      </div>
    </form>
  )
}
