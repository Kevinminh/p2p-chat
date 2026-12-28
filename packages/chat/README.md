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

Only the first two are required:

| Prop               | Meaning                                                                |
| ------------------ | ---------------------------------------------------------------------- |
| `roomName`         | Everyone who gives the same name ends up in the same chat              |
| `signalingUrl`     | The WebSocket address of the signaling server                          |
| `linkPreviewUrl`   | Shows a card under messages with a link. See [Endpoints](#endpoints)   |
| `suggestionsUrl`   | Suggests an action while someone writes. See [Endpoints](#endpoints)   |
| `themes`           | A button that chooses light, dark or a color theme                     |
| `devTools`         | A button in the corner that opens the connections and a log            |
| `menuItems`        | Items for the menu of the plus button. Without them, the button is off |
| `devSwitches`      | Your own switches in the panel of `devTools`                           |
| `localMessages`    | Messages before the chat, which only this window shows                 |
| `renderListHeader` | Something above the messages. It gets the number of rows               |

`apps/web/src/demo` uses the last three to fill the chat with 10,000 messages.

`themes` needs `ThemeProvider` around the app, in the page that the server renders:

```tsx
import { ThemeProvider } from "@workspace/chat/theme"
```

The panel of `devTools` is only downloaded when someone opens it. In a window of at least
1024 pixels wide, it can also move to the right side.

### Endpoints

Your app brings its own server for these two. The types are in `packages/protocol`, and
`apps/web/src/routes/api` has an example of both.

| Prop             | It gets a `POST` with | It answers with                             |
| ---------------- | --------------------- | ------------------------------------------- |
| `linkPreviewUrl` | `{ url }`             | A `PageInfo`, or status 204 without a card  |
| `suggestionsUrl` | `{ text }`            | A `Suggestion`, with or without an `action` |

- When an endpoint fails, there is no card or suggestion, and the chat goes on.
- A title has at most 200 characters and a description 300. A preview that is longer is
  not shown, and the console says so.
- Suggestions are on until someone turns them off. The texts about them name Jev, the
  service that `apps/web` uses.

### Good to know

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

| Export         | What                                                       |
| -------------- | ---------------------------------------------------------- |
| `createChat`   | One person in one room: `send`, `edit`, `remove`, and more |
| `joinRoom`     | The WebRTC connections that `createChat` uses              |
| `ChatPanel`    | The UI of a chat, without the join screen                  |
| `previewsFrom` | Makes link previews, as the last argument of `createChat`  |

```tsx
const chat = createChat("Ann", "Standup", joinRoom("ws://localhost:8787"))
chat.subscribe(() => console.log(chat.getSnapshot().messages))
chat.send("Hello")
chat.leave()
```

To use another network, write your own `joinRoom`. It needs `send` and `leave`. The
controls of DEV mode are apart, in `demo`, and you can leave them out.

`edit` and `remove` only change your own messages, and ignore every other id. For link
previews, give `createChat` a fourth argument: `previewsFrom("/api/link-preview")`.

In React, read the state with
`useSyncExternalStore(chat.subscribe, chat.getSnapshot)`.

## What is here

| Where                | What                                            |
| -------------------- | ----------------------------------------------- |
| `src/extras.ts`      | What an app can add                             |
| `src/chat-room.tsx`  | The join screen, the waiting screen, the chat   |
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
