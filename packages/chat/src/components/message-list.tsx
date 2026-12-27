import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
} from "react"
import { defaultRangeExtractor, useVirtualizer } from "@tanstack/react-virtual"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@workspace/ui/components/message-scroller"
import { cn } from "@workspace/ui/lib/utils"
import type { Chat, ChatSnapshot } from "../state/chat"
import type { ChatExtras } from "../extras"
import {
  describeDelivery,
  messageItem,
  timeline,
  type TimelineItem,
} from "../state/state"
import { DeleteDialog } from "./delete-dialog"
import { MessageRow } from "./message-row"
import { NoticeRow } from "./notice-row"
import { NEAR_END, useStayAtEndOnResize } from "./use-stay-at-end-on-resize"

type Props = {
  snapshot: ChatSnapshot
  /** Are we connected ourselves? */
  isConnected: boolean
  chat: Chat
  localMessages: ChatExtras["localMessages"]
  renderHeader: ChatExtras["renderListHeader"]
}

/**
 * Only the rows on the screen are in the page, however long the chat is.
 * `MessageScroller` is the frame, and the virtualizer decides which rows to
 * draw, where they go, and when to follow new messages.
 */
export function MessageList({
  snapshot,
  isConnected,
  chat,
  localMessages,
  renderHeader,
}: Props) {
  const { messages, notices, others } = snapshot
  const connected = useMemo(() => {
    const ids = new Set(others.map((person) => person.id))
    if (isConnected) ids.add(chat.me.id)
    return ids
  }, [others, isConnected, chat])
  const localItems = useMemo(
    (): TimelineItem[] => (localMessages ?? []).map(messageItem),
    [localMessages]
  )
  const items = useMemo(
    () => localItems.concat(timeline({ messages, notices })),
    [localItems, messages, notices]
  )

  const latestOfMine = useMemo(
    () =>
      items.findLast(
        (item) =>
          item.kind === "message" &&
          item.message.author.id === chat.me.id &&
          !item.message.deleted
      )?.id,
    [items, chat]
  )

  const [editing, setEditing] = useState<string>()
  const [deleting, setDeleting] = useState<string>()
  const stopEditing = useCallback(() => setEditing(undefined), [])
  const closeDialog = useCallback(() => setDeleting(undefined), [])
  // Every scroll step renders this, so only search when there is a reason to.
  const editingIndex = editing
    ? items.findIndex((item) => item.id === editing)
    : -1

  const viewport = useRef<HTMLDivElement>(null)
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => viewport.current,
    getItemKey: (index) => items[index].id,
    // A first guess. Each row is measured as soon as it is drawn.
    estimateSize: () => 60,
    overscan: 8,
    paddingEnd: 8,
    // Stay at the newest message, but only for someone who is already there.
    anchorTo: "end",
    followOnAppend: true,
    scrollEndThreshold: NEAR_END,
    // Keep the row you are editing, or scrolling away would lose your text.
    rangeExtractor: (range) => {
      const visible = defaultRangeExtractor(range)
      if (editingIndex < 0 || visible.includes(editingIndex)) return visible
      return [...visible, editingIndex].sort((a, b) => a - b)
    },
  })
  const rows = virtualizer.getVirtualItems()

  // Go to the end at the start, and when you send something yourself.
  const last = items.at(-1)
  const myLast =
    last?.kind === "message" && last.message.author.id === chat.me.id
      ? last.id
      : undefined
  useLayoutEffect(() => {
    virtualizer.scrollToEnd()
  }, [virtualizer, myLast, localMessages])

  const onScroll = useStayAtEndOnResize(viewport, virtualizer)

  return (
    <MessageScrollerProvider>
      {renderHeader?.({ drawn: rows.length, total: items.length })}
      <MessageScroller className="mt-3.5 flex-1 md:mt-0">
        <MessageScrollerViewport
          ref={viewport}
          aria-label="Messages"
          onScroll={onScroll}
          onFocus={noteMouseFocus}
          // Inside the edge, because the frame cuts off what sticks out.
          className="[scrollbar-gutter:auto] focus-visible:outline-2 focus-visible:-outline-offset-2 data-by-mouse:outline-none!"
        >
          {/* Scrolling adds rows too, so new messages are announced below. */}
          <MessageScrollerContent aria-live="off" className="block">
            <div
              className="relative mx-auto w-full max-w-3xl"
              style={{ height: virtualizer.getTotalSize() }}
            >
              {rows.map(({ key, index, start }) => {
                const item = items[index]
                const isFollowUp = followsUp(item, items[index - 1])
                const author =
                  item.kind === "message" ? item.message.author.id : undefined
                return (
                  <div
                    key={key}
                    ref={virtualizer.measureElement}
                    data-index={index}
                    className={cn(
                      "absolute inset-x-0 top-0 px-3.5",
                      isFollowUp ? "pt-0.5" : "pt-4.5"
                    )}
                    style={{ transform: `translateY(${start}px)` }}
                  >
                    {item.kind === "notice" ? (
                      <NoticeRow notice={item.notice} />
                    ) : (
                      <MessageRow
                        message={item.message}
                        isFollowUp={isFollowUp}
                        isMine={author === chat.me.id}
                        isConnected={connected.has(item.message.author.id)}
                        delivery={
                          author === chat.me.id
                            ? describeDelivery(
                                snapshot,
                                item.message,
                                item.id === latestOfMine
                              )
                            : undefined
                        }
                        isEditing={item.id === editing}
                        onStartEdit={setEditing}
                        onStopEdit={stopEditing}
                        onEdit={chat.edit}
                        onDelete={setDeleting}
                      />
                    )}
                  </div>
                )
              })}
            </div>
          </MessageScrollerContent>
        </MessageScrollerViewport>
        {/* The virtualizer knows where the end is, also for rows not drawn yet. */}
        <MessageScrollerButton
          onClick={(event) => {
            event.preventDefault()
            virtualizer.scrollToEnd()
          }}
        />
      </MessageScroller>
      <p aria-live="polite" className="sr-only">
        {last && !myLast && describe(last)}
      </p>
      <DeleteDialog
        open={deleting !== undefined}
        onConfirm={() => deleting && chat.remove(deleting)}
        onClose={closeDialog}
      />
    </MessageScrollerProvider>
  )
}

/**
 * A click on a message focuses the list too, and then the next key, even Cmd, draws a
 * line around it. Only people who get here with the keyboard need that line.
 */
const noteMouseFocus = ({ currentTarget: list }: FocusEvent<HTMLElement>) =>
  list.toggleAttribute("data-by-mouse", !list.matches(":focus-visible"))

const FOLLOW_UP_MS = 5 * 60 * 1000

/** Several messages in a row from one person only need one name. */
function followsUp(item: TimelineItem, previous?: TimelineItem) {
  if (item.kind !== "message" || previous?.kind !== "message") return false
  const [a, b] = [previous.message, item.message]
  return a.author.id === b.author.id && b.sentAt - a.sentAt < FOLLOW_UP_MS
}

/** What a screen reader says about the newest row. */
function describe(item: TimelineItem) {
  if (item.kind === "notice") return item.notice.text
  const { author, text, deleted } = item.message
  return `${author.name}: ${deleted ? "This message was deleted" : text}`
}
