/** Which part of the app something happened in. */
export type LogSource = "signaling" | "webrtc" | "data channel" | "jev"

export type LogEntry = {
  id: number
  at: number
  source: LogSource
  text: string
  /** The complete event, for example a chat message. */
  data?: unknown
  isWarning: boolean
}

/** Older entries are forgotten, so a long meeting doesn't fill the memory. */
export const MAX_LOG = 300

let entries: LogEntry[] = []
let nextId = 1
const listeners = new Set<() => void>()

/**
 * Everything that happens goes to the console of this browser, and the dev
 * panel shows the same. Leave network addresses out of it: people share screens.
 */
export function log(source: LogSource, text: string, data?: unknown) {
  add({ source, text, data, isWarning: false })
}

export function warn(source: LogSource, text: string, data?: unknown) {
  add({ source, text, data, isWarning: true })
}

function add(entry: Omit<LogEntry, "id" | "at">) {
  const { source, text, data, isWarning } = entry
  const print = isWarning ? console.warn : console.log
  print(`[${source}] ${text}`, ...(data === undefined ? [] : [data]))
  set([...entries, { ...entry, id: nextId++, at: Date.now() }].slice(-MAX_LOG))
}

function set(next: LogEntry[]) {
  entries = next
  for (const listener of listeners) listener()
}

export const getLog = () => entries
export const clearLog = () => set([])
export function subscribeToLog(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
