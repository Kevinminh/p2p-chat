import { useSyncExternalStore } from "react"

/** The same width as Tailwind's `md`. */
const wide = () => window.matchMedia("(width >= 48rem)")

const subscribe = (onChange: () => void) => {
  const query = wide()
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

export const useIsWide = () =>
  useSyncExternalStore(subscribe, () => wide().matches)
