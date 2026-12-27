import { useEffect, useState } from "react"
import type { RoomInfo } from "../rtc/inspect"
import type { Chat } from "../state/chat"

const REFRESH_MS = 1000

/** Asks the browser for its measurements every second, while this is on screen. */
export function useRoomInfo(chat?: Chat) {
  const [info, setInfo] = useState<RoomInfo>()

  useEffect(() => {
    setInfo(undefined)
    const demo = chat?.demo
    if (!demo) return
    let isCurrent = true
    let timer: ReturnType<typeof setTimeout>
    const refresh = async () => {
      // A connection can close halfway. The next round shows that.
      const next = await demo.inspect().catch(() => undefined)
      if (!isCurrent) return
      if (next) setInfo(next)
      timer = setTimeout(refresh, REFRESH_MS)
    }
    void refresh()
    return () => {
      isCurrent = false
      clearTimeout(timer)
    }
  }, [chat])

  return info
}
