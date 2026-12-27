import { lazy, Suspense, useId, useState } from "react"
import { WrenchIcon } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import type { Chat } from "../state/chat"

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

/** Remembers in this browser if the panel is open, so a refresh keeps it so. */
const STORAGE_KEY = "chat-dev-tools-open"

/**
 * A button in the bottom right corner, and the panel it opens. They have their
 * own strip below the chat, so they never cover the Send button.
 */
export function DevTools({ chat }: { chat?: Chat }) {
  const [isOpen, setIsOpen] = useState(
    () => localStorage.getItem(STORAGE_KEY) === "true"
  )
  const panelId = useId()

  function toggle() {
    localStorage.setItem(STORAGE_KEY, String(!isOpen))
    setIsOpen(!isOpen)
  }

  return (
    <aside
      aria-label="Developer tools"
      className="w-full shrink-0 border-t bg-card text-card-foreground"
    >
      {isOpen && (
        <div id={panelId} className="h-80 max-h-[45dvh] border-b">
          <Suspense>
            <DevPanel chat={chat} />
          </Suspense>
        </div>
      )}
      <div className="flex justify-end px-2 py-1">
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
