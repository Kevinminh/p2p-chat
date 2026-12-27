import { useLayoutEffect, useRef, type RefObject } from "react"
import type { Virtualizer } from "@tanstack/react-virtual"

/** This close to the end, in pixels, counts as being there. */
export const NEAR_END = 80

/**
 * Another window size wraps the text in another way, so the end moves. Someone
 * who was at the end should still be there after that. Returns the scroll
 * handler for the viewport.
 */
export function useStayAtEndOnResize(
  viewport: RefObject<HTMLDivElement | null>,
  virtualizer: Virtualizer<HTMLDivElement, Element>
) {
  const wasAtEnd = useRef(true)
  const height = useRef(0)

  useLayoutEffect(() => {
    const element = viewport.current!
    const observer = new ResizeObserver(() => {
      // One frame later, when the rows have been measured again.
      requestAnimationFrame(() => {
        if (wasAtEnd.current) virtualizer.scrollToEnd()
        height.current = element.clientHeight
      })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [viewport, virtualizer])

  return () => {
    const { clientHeight, scrollHeight, scrollTop } = viewport.current!
    // A resize scrolls too. Only the person can decide to leave the end.
    if (clientHeight === height.current)
      wasAtEnd.current = scrollHeight - scrollTop - clientHeight <= NEAR_END
  }
}
