# Peer-to-peer chat

A chat panel for a meeting. Messages go straight from browser to browser over
WebRTC data channels. A small signaling server introduces people to each other
and never sees a message.

**Try it live: https://p2p-chat.notert.io/**. Open it in two windows and join with
different names.

![The chat in a wide window, with the participants on the left](docs/screenshot.png)

## Run it

You need Node 22.18 or newer, and pnpm.

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000 in two or more windows and join with different names.
Add `?room=retro` to the address for another room.

| Command                       | What it does                                   |
| ----------------------------- | ---------------------------------------------- |
| `pnpm dev`                    | Web app on port 3000, signaling server on 8787 |
| `pnpm test`                   | Unit and integration tests                     |
| `pnpm --filter web test:e2e`  | Browser tests with real WebRTC. Needs Chrome   |
| `pnpm typecheck`, `pnpm lint` | Static checks                                  |
| `pnpm build`                  | Production build of the web app                |

The web app looks for the signaling server on port 8787 of its own host. Set
`VITE_SIGNALING_URL` to use another address.

## Run it with Docker

On your own computer, without Node or pnpm:

```bash
docker compose -f docker-compose.local.yaml up --build
```

On a server, `docker-compose.yaml` expects a proxy that handles domains and HTTPS.
In Coolify, add the repository with the Docker Compose build pack, and then:

1. Give `web` the domain `https://chat.example.com:3000`, and `signaling` the domain
   `https://signaling.example.com:8787`. The number is the port inside the container.
   Visitors don't type it.
2. Set `VITE_SIGNALING_URL` to `wss://signaling.example.com`, available at build time.
   The address becomes part of the browser code, so deploy again if you change it.

The live version runs this way. Coolify shows the Compose file as one resource, with
both apps inside it, and every push to `main` deploys them together:

| App         | Address                         |
| ----------- | ------------------------------- |
| `web`       | https://p2p-chat.notert.io      |
| `signaling` | `wss://p2p-signaling.notert.io` |

## Architecture

I chose peer-to-peer to challenge myself, because I had not used this kind of
technology before.

Every person has one direct connection to every other person (a full mesh).

```
Ann ── WebSocket ── signaling server ── WebSocket ── Bob     only to connect
Ann ═══════════════ WebRTC data channel ═══════════ Bob     every message
```

1. A newcomer joins a room on the signaling server and hears who is there.
2. They send each person an offer, and each person sends back an answer.
3. Both sides exchange the network addresses they can be reached on.
4. The data channel opens, and both send the messages they already have.

| Where                              | Responsibility                                   |
| ---------------------------------- | ------------------------------------------------ |
| `apps/web`                         | A thin app: one page that shows the chat         |
| `apps/signaling`                   | Rooms, and passing on connection setup           |
| `packages/chat`                    | The complete chat, ready to use in any React app |
| `packages/chat/src/state/state.ts` | The chat rules, as pure functions                |
| `packages/chat/src/rtc/room.ts`    | WebRTC and the WebSocket. Knows nothing of chat  |
| `packages/chat/src/state/chat.ts`  | Ties the rules to the connections                |
| `packages/chat/src/components`     | The panel                                        |
| `packages/protocol`                | Every message type, and checking what comes in   |
| `packages/ui`                      | Shared shadcn/ui components                      |

`packages/protocol` has one file for each subject: `room.ts` (people, joining),
`signaling.ts` (connection setup) and `chat.ts` (what browsers send each other). A
change there is a type error in every app that has to follow.

## Use the chat in another app

Add `@workspace/chat` and `@workspace/ui` to a React app in this repository that
uses Tailwind 4, and import both stylesheets:

```css
@import "@workspace/ui/globals.css";
@import "@workspace/chat/styles.css";
```

```tsx
import { ChatRoom } from "@workspace/chat"

;<ChatRoom roomName="Standup" signalingUrl="ws://localhost:8787" />
```

- It fills the element around it, so give that element a height.
- It only works in a browser. Turn server rendering off for that page.
- The layout follows the width of the window, not of the element around it.
- `styles.css` also sets the colors of the design for the whole app. Set the same
  variables after it to use your own.
- For your own join screen, use `createChat`, `joinRoom` and `ChatPanel`.

## Layout

- **Narrower than 768 px:** the panel from the design, with tabs for the
  participants and the chat. It fills the screen on a phone.
- **Wider:** the chat fills the window, with the participants in a sidebar on the
  left. Lines stop growing at a width that is still easy to read.

## Many messages

The list is virtualized with TanStack Virtual, inside the Message Scroller of
shadcn/ui: only the rows around the screen are in the page. To see it work, press
the plus button and choose "Add 10,000 demo messages". A bar then shows how many
rows are drawn. The demo messages exist in your own window only.

## Message protocol

JSON over one reliable, ordered data channel for each pair of people, defined in
`packages/protocol/src/chat.ts`.

| `type`    | Other fields                    | Meaning                                                        |
| --------- | ------------------------------- | -------------------------------------------------------------- |
| `message` | `id`, `text`, `clock`, `sentAt` | A new message                                                  |
| `edit`    | `id`, `text`, `rev`             | New text. The highest `rev` wins                               |
| `delete`  | `id`                            | Removes the text and keeps the row                             |
| `history` | `messages`                      | What the sender knows, when a channel opens                    |
| `typing`  | none                            | The sender is writing. Repeated while they go on, never stored |

- **Who sent it** is not in the event. The receiver knows it from the channel, so
  nobody can edit or delete someone else's message with these events.
- **Order** comes from `clock`, a counter that goes up with every message, with the
  `id` to break a tie. `sentAt` is only shown, because computer clocks disagree.
- **Merging** gives the same result in any order, so it is safe that everyone sends
  their history to a newcomer.

## Logs

- **The signaling server** prints every join, leave, offer, answer and ICE candidate,
  with the names of the people and the room. In Coolify, that is the runtime log.
- **The browser console** shows every event on the data channels, with its type,
  sender and content, and the steps of each WebRTC connection.

The server log can't show who typed or sent what, because messages never pass
through a server. Network addresses are left out of it on purpose.

## Tests

Run these in the root folder, after `pnpm install`:

```bash
pnpm test                                             # unit and integration tests
pnpm --filter web test:e2e                            # browser tests
pnpm --filter web test:e2e --headed --workers=1       # the same, in visible windows
pnpm --filter web test:e2e --ui                       # step through them one by one
```

The browser tests use the Google Chrome on your computer, so there is no browser to
download. They start the web app and the signaling server themselves, or use the
ones that already run on ports 3000 and 8787.

What they cover:

- **Message checks** (`packages/protocol`) and **chat rules** (`state.test.ts`): pure
  functions, no setup.
- **Several people** (`chat.test.ts`): complete chats on a fake network. This works
  because `createChat` gets its network as an argument.
- **Signaling** (`signaling.test.ts`): a real server with real WebSockets.
- **Browser** (`e2e/chat.spec.ts`): real WebRTC between separate browser contexts.

## Edge cases

- **The signaling server goes down:** open chats keep working. The app reconnects
  every two seconds, and newcomers can join again after that.
- **Someone loses their connection:** they reconnect with the same id and get what
  they missed from the others.
- **Someone reloads the page:** the tab remembers their name (`sessionStorage`) and
  joins again, until they leave with the X. They count as a new person: they get the
  history, but can no longer edit their older messages.
- **A tab crashes:** the others see that person for some seconds, until WebRTC gives
  up. A closed tab is noticed at once.
- **Everyone leaves:** the messages are gone, because no server keeps them.

## Trade-offs and known issues

- **A full mesh** is simple and private, but every message is sent once for each
  person. It fits a meeting, not hundreds of people.
- **No TURN server.** Some strict networks block direct connections, and those need
  a server that relays the encrypted traffic.
- **No database.** The history lives in the open browsers and is gone when everyone
  leaves. To keep it, I would add PostgreSQL: rooms, people, messages and edits are
  related data, it can run next to the apps in Coolify, and I have worked with it a
  lot. The price is privacy. Browsers would also send every message to a small API,
  so a server would hold what is now only shared between the people in the room.
- **History is trusted.** A dishonest person could send a changed history. Signed
  messages would solve that.
- **No sign-in.** Anyone who knows the name of a room can join it, with any name.
- **Searching the page** with the browser only finds the rows that are drawn,
  because the list is virtualized.
- **No file sharing** yet.

## Time spent

About 8 hours.
