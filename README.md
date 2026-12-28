# Peer-to-peer chat

A chat panel for a meeting. Messages go straight from browser to browser over
WebRTC data channels. A small signaling server introduces people to each other
and never sees a message. The web server gets the addresses of links, to
[make the previews](#link-previews), and what you write, to
[suggest actions](#suggestions-while-you-write), until you turn that off.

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

3. To connect people whose networks don't allow a direct path, create a TURN key in the
   Cloudflare dashboard, and set `CLOUDFLARE_TURN_KEY_ID` and `CLOUDFLARE_TURN_API_TOKEN`
   for `signaling`. The key stays on the server. Without it, everything still works for
   people who can connect directly.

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

Some networks, such as many mobile ones, don't allow a direct path. Then a TURN server
passes the traffic on. It can't read it, because the two browsers encrypt it for each
other. The signaling server gives every newcomer the addresses of the STUN and TURN
servers, with a password that works for a day.

| Where                              | Responsibility                                   |
| ---------------------------------- | ------------------------------------------------ |
| `apps/web`                         | A thin app: one page that shows the chat         |
| `apps/signaling`                   | Rooms, connection setup, and the TURN password   |
| `packages/chat`                    | The complete chat, ready to use in any React app |
| `packages/chat/src/state/state.ts` | The chat rules, as pure functions                |
| `packages/chat/src/rtc/room.ts`    | WebRTC and the WebSocket. Knows nothing of chat  |
| `packages/chat/src/state/chat.ts`  | Ties the rules to the connections                |
| `packages/chat/src/components`     | The panel                                        |
| `packages/protocol`                | Every message type, and checking what comes in   |
| `packages/ui`                      | Shared components, built with UI SDK             |

**Separation of concerns.** Each part knows as little as possible about the others.
`state.ts` knows nothing of the network or React, `room.ts` nothing of messages, and the
components only show the state. `chat.ts` ties them together, and gets its network as an
argument. So the rules can be tested without a browser, and a whole chat without WebRTC.

`packages/protocol` has one file for each subject: `room.ts` (people, joining),
`signaling.ts` (connection setup) and `chat.ts` (what browsers send each other). A
change there is a type error in every app that has to follow.

## Components

The components are built with [UI SDK](https://ui-sdk.dev). The behavior, such as
keyboard use, focus, and opening and closing, lives in the core of UI SDK, which is
framework-agnostic: it has adapters for React, Vue, Svelte, Solid, Angular and web
components. We use the React adapter, so our own components are React components. UI SDK
is in beta, so its version is pinned.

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
  variables after it to use your own, or add a theme (see [Themes](#themes)).
- For your own join screen, use `createChat`, `joinRoom` and `ChatPanel`.

## Themes

The palette button at the top has a light and a dark mode, and five color themes. The
chat starts light, like the design. The browser remembers a choice, and only you see it.

- **One place decides.** The choices are two attributes on `<html>`, `data-color-scheme`
  and `data-theme`. All colors are worked out from those in
  `packages/chat/src/theme/themes.css`.
- **A theme is three numbers:** its hue, how strong the buttons are, and how much of the
  color ends up in the surfaces. A new one needs a few lines there and one in `themes.ts`.
- **Components don't know about themes.** They use names such as `bg-card` and
  `text-link`, so a new component follows every theme by itself.
- **No white flash.** `ThemeProvider` sets the attributes before the page is painted.

## Layout

- **Narrower than 768 px:** the panel from the design, with tabs for the
  participants and the chat. It fills the screen on a phone.
- **Wider:** the chat fills the window, with the participants in a sidebar on the
  left. Lines stop growing at a width that is still easy to read.

## Link previews

A message with a link gets a card with the title, description and picture of that page
(Open Graph). The message is sent at once, and the card follows.

1. A browser may not read other websites itself (CORS), so the sender's browser asks our
   web server, at `/api/link-preview`.
2. The server fetches the page and its picture, and keeps nothing.
3. The sender's browser shrinks the picture to at most 80 kB, and sends the preview to
   everyone over the data channels.

- **Privacy.** Our web server sees the address of the first link in a message, and
  nothing else of it. The website sees our server, not the people in the chat. Only the
  sender asks, so the others contact nobody, and a link can't be used to find out who
  reads it.
- **The server opens pages that strangers choose.** So it only connects to public
  addresses, on the standard ports. It checks the address that a name leads to while it
  connects, and again for every redirect. Without that, someone could reach the private
  network of the server (SSRF). There are limits on time, size and the number of
  requests a minute.
- **A preview from someone else is not trusted.** It is checked like every event. The card
  opens the link in the message itself, and shows the domain of that link.

To leave previews out, don't give `ChatRoom` a `linkPreviewUrl`.

## Suggestions while you write

Write "I will create a document on this right away!", and a suggestion to create a
document appears above the text field. For now it is only the look: choosing it doesn't do
anything yet. There are 21 suggestions, and these sentences show them:

| Write this                                        | Suggestion                |
| ------------------------------------------------- | ------------------------- |
| Let me draft a proposal for the client            | Create a document         |
| Let's make a packing list for the trip            | Make a list               |
| Let me sketch how the parts fit together          | Open a whiteboard         |
| Can I call you now?                               | Start a call              |
| Can we meet tomorrow at 10?                       | Schedule a meeting        |
| Let me show you on my screen                      | Share your screen         |
| I'll send you the slides in a second              | Share a file              |
| I'm standing by the main entrance, where are you? | Share your location       |
| Let's get Sara in here too                        | Invite someone            |
| I'll fix the login bug this afternoon             | Create a task             |
| Remind me to call the supplier on Monday          | Remind me                 |
| Let's take a ten minute break                     | Start a timer             |
| Pizza or sushi, what does everyone prefer?        | Start a poll              |
| Ok, then we go with option B                      | Save the decision         |
| Can someone sum up what I missed?                 | Sum up the chat           |
| How do you say this in Norwegian?                 | Translate                 |
| I'll email the client about the delay             | Write an email            |
| The export button does nothing in Safari          | Report a problem          |
| I'm off to lunch, back at one                     | Show that you are away    |
| Let's order pizza for everyone                    | Order food                |
| I paid for dinner, it's 200 each                  | Split the bill            |
| How was your weekend?                             | None, it's only a message |

Behind it is Jev, a decision model from TypeSafe. It doesn't write text. It gets the draft
and 22 options, the suggestions and "only a message", and answers how likely each one is. A
suggestion shows from 70%. In a test with 88 new sentences in English and Norwegian, 85
answers were right, after about 0.2 seconds. The other three showed nothing, because Jev
was not sure. To add a suggestion, add it to `packages/protocol/src/suggestion.ts`, and
TypeScript points to the two places that need a text for it.

- **It is on from the start, and you can turn it off** with the sparkles button. While it is
  on, the draft goes to our web server and to TypeSafe before you press Send. So what you
  write doesn't stay between the people in the room, and the join screen says so. Our
  server doesn't keep or log the text.
- **It asks when you pause**, not for every letter, and ignores answers to a text that has
  changed since. The server allows a fixed number of questions a minute, because anyone can
  call it and each one costs a little.
- **The chat doesn't need it.** Without a key, or when Jev is slow or down, there are no
  suggestions and everything else works.
- **DEV mode shows what Jev answers.** Its Jev tab follows the text field: the draft that was
  checked, the result, the most likely options with their percentages, and how long it took.
  It also says why there is no suggestion. The log keeps the earlier answers.

It needs `TYPESAFE_API_KEY` for the web server: in `apps/web/.env` on your own computer, or
as a variable in Coolify. The key stays on the server.

## Many messages

The list is virtualized with TanStack Virtual, inside the `MessageScroller` of
`packages/ui`: only the rows around the screen are in the page. To see it work, open
DEV mode and turn on "Add 10,000 demo messages" in the Status tab. A bar then shows how
many rows are drawn. The demo messages exist in your own window only.

## Message protocol

JSON over one reliable, ordered data channel for each pair of people, defined in
`packages/protocol/src/chat.ts`.

| `type`        | Other fields                    | Meaning                                                               |
| ------------- | ------------------------------- | --------------------------------------------------------------------- |
| `message`     | `id`, `text`, `clock`, `sentAt` | A new message                                                         |
| `edit`        | `id`, `text`, `rev`             | New text. The highest `rev` wins                                      |
| `delete`      | `id`                            | Removes the text and keeps the row                                    |
| `history`     | `messages`                      | What the sender knows, when a channel opens                           |
| `receipt`     | `messages`                      | "I have these messages of yours", each with its `id` and `rev`        |
| `preview`     | `id`, `rev`, `preview`          | What is behind the first link of that text                            |
| `connected`   | `to`                            | The ids the sender has an open channel to, for DEV mode. Never stored |
| `compare`     | none                            | "Which messages do you have?", asked by DEV mode                      |
| `fingerprint` | `value`, `count`                | The answer: a hash of all messages, and how many there are            |
| `typing`      | none                            | The sender is writing. Repeated while they go on, never stored        |

One message that is sent, edited and then deleted looks like this:

```json
{ "type": "message", "id": "m1", "text": "Helo", "clock": 7, "sentAt": 1798380000000 }
{ "type": "edit", "id": "m1", "text": "Hello", "rev": 1 }
{ "type": "delete", "id": "m1" }
```

An edit sends the complete new text, with a `rev` that goes up by one. A delete only
sends the `id`: everyone empties the text and keeps the row, marked as deleted.

- **Who sent it** is not in the event. The receiver knows it from the channel, and
  ignores an edit or delete of a message from someone else. This trusts the id that each
  browser gives itself, see [known issues](#trade-offs-and-known-issues).
- **Order** comes from `clock`, a counter that goes up with every message, with the
  `id` to break a tie. `sentAt` is only shown, because computer clocks disagree.
- **Delivered** means that the other browser said so. It answers every message, edit and
  history with a `receipt` to the author. Your message shows a check mark when everyone who is here now has it. Until then it
  says what it waits for: "Sending…", "Waiting for someone to connect" when nobody else
  is, or "Will send when you're back online".
- **Merging** gives the same result in any order, so it is safe that everyone sends
  their history to a newcomer.

## Logs

- **The signaling server** prints every join, leave, offer, answer and ICE candidate,
  with the names of the people and the room. In Coolify, that is the runtime log.
- **The browser console** shows every event on the data channels, with its type,
  sender and content, and the steps of each WebRTC connection.
- **DEV mode**, the button in the bottom right corner of the web app, shows the same log
  on the page. It also shows what Jev answers while you write, and how each connection is doing: its state, who called, if the
  path is direct, the round trip, and how much was sent. It has three switches for a demo: take
  your own tab offline, put it behind a strict firewall, or take the signaling server
  down for everyone, for two minutes at most.

Its Status tab only shows what was checked:

- **TURN server** says "Works" after a test message went through it. The tab connects to
  itself with only that server in between, every minute while the panel is open.
- **Participants** counts the people that the signaling server sees in the room, also when
  our connection to them failed, and names who is missing.
- **Connection type** counts the connections in the whole room. Every browser tells the
  others who it is connected to. Two people who both can't reach you show as unknown.
- **Same chat** compares a hash of your messages with everyone you are connected to, every
  three seconds while the panel is open. A message can be on its way, so it only says
  "Different" when two comparisons in a row give the same two hashes. It finds, for example,
  someone who misses the messages of a person they can't reach.

To see what each protocol does, **Participants** also shows the layers that a message goes
through on its way out:

- **Data channel** carries the events of the chat.
- **SCTP** splits long messages, sends lost parts again and keeps the order.
- **DTLS** checks the key of the other browser, and then encrypts everything.
- **UDP** carries the packets. To a TURN server this can also be TCP or TLS.

Send a message, and the bytes grow on the way down. The log says when DTLS and SCTP connect
or stop. Browsers only give states and totals, so there are no single packets here, and
Safari doesn't count them. Certificate fingerprints are left out, like addresses.

To find out why a connection fails:

- **Participants** shows a timeline for each person: when the offer, the answer, the first
  addresses, the path and the channel came, for the last five attempts. A failed attempt
  stays there and says why, for example that no answer came back, or that no direct path
  worked and there was no TURN server. It also lists the kinds of addresses on both sides,
  and the STUN and TURN servers that gave an error. When the attempt worked, those errors
  are behind one line, because it's normal that some servers fail on some networks.
- **Copy debug report**, at the bottom of the Status tab, copies all of this and the log as
  JSON, for a bug report. It has the names of the people and the room, but no message text,
  drafts or network addresses.

The server log can't show who typed or sent what, because messages never pass
through a server. Network addresses are left out of the logs and DEV mode on purpose,
because people share their screens.

## Simulated people

To see the chat with more people, let some join from real browsers. They talk now and
then, and leave when you press Ctrl+C:

```bash
pnpm simulate                                         # three people, on localhost:3000
pnpm simulate --people 5 --room retro                 # five people, in another room
pnpm simulate --people 5 --live                       # on the live site
```

Add `--show` to see their windows. 25 people is the limit, because everyone connects to
everyone, and all of them run on your computer. This needs Google Chrome.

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

### Testing strategy

Most of what can go wrong is in the rules: who may edit what, which edit wins, in what
order messages appear. So most tests are there, where they are fast and need no setup.
The further a test is from the rules, the slower it is, so there are fewer of them.

1. **Rules and message checks** (`state.test.ts` and `packages/protocol`): pure functions.
2. **Whole chats** (`chat.test.ts`): several people on a fake network, who join, leave,
   lose their connection and come back.
3. **Signaling** (`signaling.test.ts`): a real server with real WebSockets.
4. **The web server** (`apps/web/src/server`): which addresses it refuses, reading a page,
   and when it suggests something.
5. **Real browsers** (`e2e/chat.spec.ts`): the things a fake can't prove, with real WebRTC
   between separate browser contexts.
6. **Bad timing** (`e2e/connect.spec.ts`): real WebRTC too, but the test plays the
   signaling server. It makes two offers cross, loses one, and hands out a TURN server.

Not covered: Safari, Firefox, real phones, and two different networks. Those I can only
try by hand.

#### When the tests should run

Today I run the tests by hand, and nothing stops a change that breaks them. Ideally, that
would not depend on me remembering it:

- **GitHub Actions on every pull request.** A workflow runs all the tests, and a branch
  rule on `main` requires them to pass, so a pull request with a failing test can't be
  merged.
- **A pre-commit hook, if GitHub Actions isn't available.** With a tool such as Husky, the
  unit and integration tests run before each commit. The browser tests are too slow for
  that. It is a weaker check, because it runs on each person's computer and can be skipped
  with `git commit --no-verify`.

## Edge cases

**Connecting**

- **Two people call each other at the same moment.** Normally only the newcomer calls,
  but both can after a network problem. If both dropped their own offer to answer the
  other one, neither call would work. So one of them always wins: the offer from the
  person with the lowest id. This is the idea of "perfect negotiation". Its rollback
  step isn't needed, because every offer starts a new connection.
- **Two networks don't allow a direct path**, for example a phone on 4G and a computer at
  home. The connection then goes through a TURN server. DEV mode shows which path is
  used.
- **A strict firewall only lets web traffic through.** The last way out is TLS to the TURN
  server on port 443. To try that, DEV mode has a switch that uses nothing else.
- **An offer or an answer gets lost.** If a call has no open channel after ten seconds,
  the caller tries again.
- **The other person is gone.** The signaling server tells the caller, who then stops
  trying. When that person comes back, they call everyone themselves.
- **Something arrives from an earlier attempt.** Every offer has an id, and the answer
  and the network addresses carry the same id. What belongs to an older attempt is
  ignored.
- **The signaling server goes down.** Whoever is in the chat keeps it. A newcomer sees a
  waiting screen, because without the server nobody can introduce them. The app tries
  again every two seconds, and lets them in when the server is back. There is no line:
  everyone who waits gets in. DEV mode has a switch to try this.

**People who come and go**

- **A participant disconnects and reconnects.** The others see "Ann left", and "Ann is
  back" once the connection is repaired, which the app does by itself. Ann keeps the same
  id and can still edit older messages. Both sides send each other everything they have,
  so nobody misses a message, edit or delete. What Ann writes while offline shows "Will
  send when you're back online", and arrives when she is back, as long as the tab stays open.
- **A new participant joins.** Yes, they see the message history. Everyone who is there
  sends all the messages they know, also from people who already left. Duplicates are
  merged, so it doesn't matter who is first or if someone drops out halfway. If nobody is
  left in the room, there is no history to get.
- **Someone reloads the page.** The tab remembers their name (`sessionStorage`) and
  joins again, until they leave with the X. They count as a new person: they get the
  history, but can no longer edit their older messages.
- **Someone opens another page and comes back** with the back button. Browsers can keep the
  old page as it was. The others see that person leave, and the chat connects again on
  the way back, with the same id and messages.
- **A tab closes or crashes.** A closed tab says goodbye, so the others notice at once.
  After a crash they see that person for some seconds, until WebRTC gives up.
- **Everyone leaves.** The messages are gone, because no server keeps them.

**Messages**

- **Two people send at the same moment.** A counter in every message, with its id to
  break a tie, gives everyone the same order.
- **The same message arrives twice**, for example in the history of two people. The id
  shows that it is the same one, and the newest edit wins.
- **An edit and a delete cross.** The delete always wins.
- **Someone sends nonsense, or tries to change your message.** Everything that comes in
  is checked, and an edit or delete only counts when it comes from the author's id.

## Trade-offs and known issues

- **A full mesh** is simple and private, but every message is sent once for each
  person. It fits a meeting, not hundreds of people.
- **TURN depends on Cloudflare**, and anyone who joins a room gets a password for it. If
  Cloudflare doesn't answer, people can only connect directly.
- **No database.** The history lives in the open browsers and is gone when everyone
  leaves. To keep it, I would add PostgreSQL: rooms, people, messages and edits are
  related data, it can run next to the apps in Coolify, and I have worked with it a
  lot. The price is privacy. Browsers would also send every message to a small API,
  so a server would hold what is now only shared between the people in the room.
- **History is trusted.** A dishonest person could send a changed history. Signed
  messages would solve that.
- **Encrypted, but you trust the signaling server.** WebRTC encrypts everything between
  two browsers. The signaling server passes on the keys that they check each other with,
  so a dishonest server could put itself in between.
- **No sign-in.** Anyone who knows the name of a room can join it, with any name.
- **An id proves nothing.** Every browser picks its own id, and everyone in the room can
  see it. Someone who changes the code in their browser can join with your id, take your
  place, and edit or delete your messages. Sign-in would solve that, if the server
  decided which id belongs to whom.
- **Anyone can start the demo outage** in DEV mode. That is fine for a demo, but not for a
  product. It ends by itself after two minutes.
- **A dishonest sender can make up a preview.** The title and picture come from the
  sender's browser. The domain on the card is always the real one.
- **Some websites refuse previews**, or only show them to the large services. The link
  then has no card.
- **The limits on the web server are for everyone together**, so one person can use them up.
  Then there are no previews or suggestions for a minute, but the chat goes on.
- **Searching the page** with the browser only finds the rows that are drawn,
  because the list is virtualized.
- **No file sharing** yet. The plus button from the mockups is there, but off.

## Future improvements

What I would do with more time. The most important ones come first in each group.

**Connections and safety**

- **Sign-in and closed rooms**, so that a name can be trusted and you can still edit
  your messages after a reload.
- **Limits on the signaling server.** It only limits the size of a message now. It also
  needs a limit on messages per second and people per room, and a list of the websites
  that may use it. This also protects the TURN server, which costs money when many people
  use it.
- **Signed messages**, so that nobody can change the history or pretend to be someone
  else, not even through the signaling server.

**For companies**

- **A white-label chat.** An app can already set its own colors, join screen and menu
  items. Next are a theme for each customer with their logo and font, their own texts and
  languages, turning features on and off, and a layout that follows the element around
  the chat instead of the window.
- **Larger meetings.** In a full mesh, everyone sends each message to everyone. Above some
  tens of people, a server that forwards the messages (an SFU) is a better fit.
- **More than one signaling server.** Rooms live in the memory of one process. With a
  shared store, such as Redis, several can run side by side, and an update no longer
  interrupts anyone who is joining.
- **The database** described above, if keeping the history matters more than privacy.

**Features**

- **File sharing**, in small parts over the same direct connections.
- **Read receipts, reactions and replies.** Each is one more type of message in the
  protocol.

**Development**

- **Tests on every pull request**, as described under
  [When the tests should run](#when-the-tests-should-run). Each push to `main` goes live,
  so this would also keep a failing test from being deployed.
- **Tests in Safari and Firefox, and with a screen reader.** There are labels and keyboard
  controls, but so far the tests only run in Chrome.
- **A version number in the protocol**, so that a browser with an older version is asked
  to reload when the messages have changed.
- **Bun instead of Node.** It has a package manager, test runner and linter built in, so
  the project needs fewer tools. I also expect the signaling server to use less memory and
  handle more connections, but I would measure that first.

## Time spent

About 8 hours.
