import { memo } from "react"
import { CheckIcon, ClockIcon, PencilIcon, Trash2Icon } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import {
  Message,
  MessageAvatar,
  MessageContent,
} from "@workspace/ui/components/message"
import type { Message as ChatMessage } from "@workspace/protocol/chat"
import { EditForm } from "./edit-form"
import { firstLink } from "../state/links"
import { LinkPreview } from "./link-preview"
import { LinkedText } from "./linked-text"
import { PersonAvatar } from "./person-avatar"
import { formatTime, Time } from "./time"

type Props = {
  message: ChatMessage
  isMine: boolean
  /** Is there an open connection to the author right now? */
  isConnected: boolean
  /** Did our message arrive? Only for our own messages. */
  delivery?: string
  /** It comes right after another message from the same person. */
  isFollowUp: boolean
  isEditing: boolean
  onStartEdit: (id: string) => void
  onStopEdit: () => void
  onEdit: (id: string, text: string) => void
  onDelete: (id: string) => void
}

/** `memo`, so a new message doesn't render all the older ones again. */
export const MessageRow = memo(function Row({
  message,
  isMine,
  isConnected,
  delivery,
  isFollowUp,
  isEditing,
  onStartEdit,
  onStopEdit,
  onEdit,
  onDelete,
}: Props) {
  const { id, author, text, sentAt, rev, deleted, preview } = message
  const link = preview && firstLink(text)

  // Longer texts go below a long message on a phone, so that it keeps its width.
  const isDelivered = delivery === "Delivered"

  const actions = isMine && !deleted && !isEditing && (
    <MessageActions
      onEdit={() => onStartEdit(id)}
      onDelete={() => onDelete(id)}
    />
  )

  return (
    <Message
      role="article"
      aria-label={`${author.name}, ${formatTime(sentAt)}`}
      className="gap-3 rounded-md px-3 py-1 text-base leading-[1.4] tracking-[-0.02em] focus-within:bg-muted/40 hover:bg-muted/40 md:px-2"
    >
      {isFollowUp ? (
        <div className="w-8 shrink-0" />
      ) : (
        <MessageAvatar className="mt-0.5 self-start overflow-visible bg-transparent">
          <PersonAvatar name={author.name} isConnected={isConnected} />
        </MessageAvatar>
      )}

      <MessageContent className="gap-0">
        {!isFollowUp && (
          <header className="flex items-center gap-1">
            <h2
              title={author.name}
              className="mr-auto flex min-w-0 gap-1 font-semibold"
            >
              <span className="truncate">{firstName(author.name)}</span>
              {isMine && (
                <span className="font-normal text-muted-foreground">(you)</span>
              )}
              {!isConnected && (
                <span className="sr-only"> (not connected)</span>
              )}
            </h2>
            {actions}
            <Time at={sentAt} />
          </header>
        )}

        {isEditing ? (
          <EditForm
            text={text}
            onSave={(newText) => {
              onEdit(id, newText)
              onStopEdit()
            }}
            onCancel={onStopEdit}
          />
        ) : (
          <div
            className={cn(
              "flex items-start gap-x-2",
              !isDelivered && "max-md:flex-wrap"
            )}
          >
            {deleted ? (
              <p className="text-muted-foreground italic">
                This message was deleted
              </p>
            ) : (
              <p className="min-w-0 flex-1 wrap-break-word whitespace-pre-wrap max-md:basis-auto">
                <LinkedText text={text} />
                {rev > 0 && (
                  <span className="text-sm text-muted-foreground">
                    {" "}
                    (edited)
                  </span>
                )}
              </p>
            )}
            {isMine && !deleted && (
              <div className="ml-auto flex shrink-0 items-center gap-1">
                {isFollowUp && actions}
                {delivery && <Delivery text={delivery} />}
              </div>
            )}
          </div>
        )}
        {link && !isEditing && <LinkPreview url={link} preview={preview} />}
      </MessageContent>
    </Message>
  )
})

/** Quiet when all is well: a check mark. Otherwise it says what is missing. */
function Delivery({ text }: { text: string }) {
  const isDone = text === "Delivered"
  const Icon = isDone ? CheckIcon : ClockIcon
  return (
    <span
      title={text}
      className="flex h-[1.4rem] items-center gap-1 text-xs whitespace-nowrap text-muted-foreground select-none"
    >
      <Icon aria-hidden className="size-3.5" />
      <span className={isDone ? "sr-only" : undefined}>{text}</span>
    </span>
  )
}

/** Visible on hover and keyboard focus, and always on a touch screen. */
function MessageActions({
  onEdit,
  onDelete,
}: {
  onEdit: () => void
  onDelete: () => void
}) {
  return (
    <div className="-my-1 flex opacity-0 transition-opacity group-focus-within/message:opacity-100 group-hover/message:opacity-100 pointer-coarse:opacity-100">
      <Button
        variant="ghost"
        size="icon-sm"
        title="Edit"
        aria-label="Edit message"
        onClick={onEdit}
      >
        <PencilIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        title="Delete"
        aria-label="Delete message"
        onClick={onDelete}
      >
        <Trash2Icon />
      </Button>
    </div>
  )
}

const firstName = (name: string) => name.split(" ")[0]
