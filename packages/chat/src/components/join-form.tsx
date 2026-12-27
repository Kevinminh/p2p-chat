import { useState } from "react"
import { ArrowRightIcon, MessagesSquareIcon } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@workspace/ui/components/field"
import { Input } from "@workspace/ui/components/input"
import { PersonAvatar } from "./person-avatar"

export function JoinForm({
  roomName,
  hasLinkPreviews,
  hasSuggestions,
  onJoin,
}: {
  roomName: string
  hasLinkPreviews: boolean
  hasSuggestions: boolean
  onJoin: (name: string) => void
}) {
  const [draft, setDraft] = useState("")
  const name = draft.trim()

  return (
    <Card className="w-full max-w-sm shadow-lg [--card-spacing:--spacing(7)]">
      <CardHeader className="justify-items-center text-center">
        {name ? (
          <PersonAvatar name={name} className="mb-3 size-12" />
        ) : (
          <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <MessagesSquareIcon />
          </div>
        )}
        <CardTitle className="max-w-full text-xl font-semibold wrap-anywhere">
          <h1>{roomName}</h1>
        </CardTitle>
        <CardDescription className="text-balance">
          Messages go straight to the people in the room.
          {hasLinkPreviews &&
            " Links you send also go to our server, to make a preview."}
          {hasSuggestions &&
            " While you write, your text goes to our server and to Jev, an AI service, to suggest actions. You can turn that off in the chat."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (name) onJoin(name)
          }}
        >
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="name">Your name</FieldLabel>
              <Input
                id="name"
                required
                autoFocus
                maxLength={60}
                autoComplete="name"
                value={draft}
                className="h-11 border-input bg-card px-3 md:text-base"
                onChange={(event) => setDraft(event.target.value)}
              />
              <FieldDescription>
                This is how other people see you.
              </FieldDescription>
            </Field>
            <Button type="submit" className="h-11 text-base">
              Join the chat
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  )
}
