# @workspace/chat

The complete peer-to-peer chat for React: the UI, the state and the WebRTC
connections.

## Use it

Add it to an app in this repository that uses React 19 and Tailwind 4:

```json
"dependencies": {
  "@workspace/chat": "workspace:*",
  "@workspace/ui": "workspace:*"
}
```

Import both stylesheets, in this order:

```css
@import "@workspace/ui/globals.css";
@import "@workspace/chat/styles.css";
```

And show the chat, with a signaling server from `apps/signaling`:

```tsx
import { ChatRoom } from "@workspace/chat"

export const Page = () => (
  <main style={{ height: "100dvh" }}>
    <ChatRoom roomName="Standup" signalingUrl="ws://localhost:8787" />
  </main>
)
```

| Prop           | Meaning                                                   |
| -------------- | --------------------------------------------------------- |
| `roomName`     | Everyone who gives the same name ends up in the same chat |
| `signalingUrl` | The WebSocket address of the signaling server             |

Add `linkPreviewUrl` to show a card under messages with a link. It is the address of an
endpoint that takes `{ url }` and answers with a `PageInfo` from `packages/protocol`, such
as the one in `apps/web/src/routes/api/link-preview.ts`.

Add `suggestionsUrl` to suggest an action while someone writes. It is on until they turn
it off, and the join screen says where the text goes. The endpoint takes `{ text }` and
answers with a `Suggestion` from `packages/protocol`.

Add `devTools` to get a button in the bottom right corner. It opens a panel with the
state of every connection and a log of what happens. The panel is only downloaded when
someone opens it, and without `devTools` there is no button. In a window of at least 1024 pixels wide, the
panel can also move to the right side.

Add `themes` to get a button that chooses light, dark or a color theme. It needs
`ThemeProvider` around the app, in the page that the server renders:

```tsx
import { ThemeProvider } from "@workspace/chat/theme"
```

You can also add things of your own. All three are optional:

| Prop               | Meaning                                                                 |
| ------------------ | ----------------------------------------------------------------------- |
| `menuItems`        | Items for the menu of the plus button. Without them, there is no button |
| `localMessages`    | Messages before the chat, which only this window shows                  |
| `renderListHeader` | Something above the messages. It gets the number of rows                |

`apps/web/src/demo` uses them to fill the chat with 10,000 messages.

- It fills the element around it, so give that element a height.
- It only works in a browser. Turn server rendering off for that page.
- The layout follows the width of the window, not of the element around it.
- The invite button copies the address of the page, so that address has to lead to the
  same room.
- `styles.css` sets the colors for the whole app. Set the same variables after it to use
  your own.

The panel is loaded separately, while the join screen is open, so that screen appears
sooner.

## Build your own version

`ChatRoom` is made of parts that you can use on their own:

| Export       | What                                                       |
| ------------ | ---------------------------------------------------------- |
| `createChat` | One person in one room: `send`, `edit`, `remove`, and more |
| `joinRoom`   | The WebRTC connections that `createChat` uses              |
| `ChatPanel`  | The UI of a chat, without the join screen                  |

```tsx
const chat = createChat("Ann", "Standup", joinRoom("ws://localhost:8787"))
chat.subscribe(() => console.log(chat.getSnapshot().messages))
chat.send("Hello")
chat.leave()
```

In React, read the state with
`useSyncExternalStore(chat.subscribe, chat.getSnapshot)`.

## What is here

| Where                | What                                            |
| -------------------- | ----------------------------------------------- |
| `src/extras.ts`      | What an app can add                             |
| `src/chat-room.tsx`  | The join screen, then the chat                  |
| `src/state/state.ts` | The chat rules, as pure functions               |
| `src/state/chat.ts`  | Ties the rules to the connections               |
| `src/rtc/room.ts`    | WebRTC and the WebSocket. Knows nothing of chat |
| `src/log.ts`         | The log, for the console and the dev panel      |
| `src/dev`            | The dev panel                                   |
| `src/previews`       | Gets a link preview, and shrinks its picture    |
| `src/suggestions`    | Suggests an action while you write              |
| `src/theme`          | The themes, and the menu to choose one          |
| `src/components`     | The panel and its parts                         |

## Test it

```bash
pnpm --filter @workspace/chat test
```

These tests use a fake network. The tests with real WebRTC are in `apps/web/e2e`.
