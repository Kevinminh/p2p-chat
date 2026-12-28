/** The complete chat. This is all that most apps need. */
export { ChatRoom, type ChatRoomProps } from "./chat-room"

/** The parts, for an app that brings its own join screen or its own UI. */
export { ChatPanel, type ChatPanelProps } from "./components/chat-panel"
export type { ChatExtras, DevSwitch, MenuItem, RowCount } from "./extras"
export { createChat, type Chat, type ChatSnapshot } from "./state/chat"
export {
  joinRoom,
  type DemoControls,
  type JoinRoom,
  type Room,
} from "./rtc/room"
export { previewsFrom } from "./previews/get-preview"
export type { Message } from "@workspace/protocol/chat"
export type { Peer } from "@workspace/protocol/room"
