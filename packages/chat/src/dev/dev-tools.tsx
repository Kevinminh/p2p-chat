import { lazy, Suspense, useId, useState } from "react"
import { PanelBottomIcon, PanelRightIcon, WrenchIcon } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import type { DevPanelProps } from "./dev-panel"

/** Only downloaded when someone opens it. A failure must not break the chat. */
const DevPanel = lazy(() =>
  import("./dev-panel").then(
    ({ DevPanel: panel }) => ({ default: panel }),
    () => ({ default: LoadFailed })
  )
)

const LoadFailed = () => (
  <p className="p-4 text-sm">
    The panel could not be loaded. Reload the page to try again.
  </p>
)

/** This browser remembers both, so a refresh changes nothing. */
const OPEN_KEY = "chat-dev-tools-open"
const DOCK_KEY = "chat-dev-tools-dock"

/**
 * A button in the bottom right corner, and the panel it opens: below the chat, or to
 * the right of it. A narrow window has no room on the right, so there it is always
 * below. They never cover the Send button.
 */
export function DevTools(props: DevPanelProps) {
  const [isOpen, setIsOpen] = useState(
    () => localStorage.getItem(OPEN_KEY) === "true"
  )
  const [isRight, setIsRight] = useState(
    () => localStorage.getItem(DOCK_KEY) === "right"
  )
  const isOpenRight = isOpen && isRight
  const panelId = useId()

  function toggle() {
    localStorage.setItem(OPEN_KEY, String(!isOpen))
    setIsOpen(!isOpen)
  }

  function move() {
    localStorage.setItem(DOCK_KEY, isRight ? "bottom" : "right")
    setIsRight(!isRight)
  }

  return (
    <aside
      aria-label="Developer tools"
      // The chat room puts us next to the chat when it sees this.
      data-dock={isOpenRight ? "right" : "bottom"}
      className={cn(
        "w-full shrink-0 border-t bg-card text-card-foreground",
        isOpenRight && "lg:flex lg:w-90 lg:flex-col lg:border-t-0 lg:border-l"
      )}
    >
      {isOpen && (
        <div
          id={panelId}
          className={cn(
            "h-80 max-h-[45dvh] border-b",
            isRight && "lg:h-auto lg:max-h-none lg:min-h-0 lg:flex-1"
          )}
        >
          <Suspense>
            <DevPanel {...props} />
          </Suspense>
        </div>
      )}
      <div className="flex justify-end gap-1 px-2 py-1">
        {isOpen && (
          <Button
            variant="ghost"
            size="xs"
            className="max-lg:hidden"
            onClick={move}
          >
            {isRight ? (
              <PanelBottomIcon data-icon="inline-start" />
            ) : (
              <PanelRightIcon data-icon="inline-start" />
            )}
            {isRight ? "Move to the bottom" : "Move to the right"}
          </Button>
        )}
        <Button
          variant={isOpen ? "secondary" : "ghost"}
          size="xs"
          aria-expanded={isOpen}
          aria-controls={isOpen ? panelId : undefined}
          onClick={toggle}
        >
          <WrenchIcon data-icon="inline-start" />
          DEV mode
        </Button>
      </div>
    </aside>
  )
}
