import { useEffect, useSyncExternalStore } from "react"
import type { Chat } from "../state/chat"
import type { Syncs } from "../state/sync-check"

const NONE: Syncs = {}
const getNone = () => NONE
const subscribeToNothing = () => () => {}

/** Keeps comparing our messages with everyone's, while this is on screen. */
export function useSyncs(chat?: Chat) {
  const syncCheck = chat?.syncCheck
  useEffect(() => syncCheck?.start(), [syncCheck])
  return useSyncExternalStore(
    syncCheck?.subscribe ?? subscribeToNothing,
    syncCheck?.getSnapshot ?? getNone
  )
}
