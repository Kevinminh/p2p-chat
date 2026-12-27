# web

The web app. It has one page, which shows the chat from
[`@workspace/chat`](../../packages/chat). It is built with TanStack Start and
Tailwind.

## Run it

In the root folder, together with the signaling server:

```bash
pnpm dev --filter=web --filter=signaling
```

Open http://localhost:3000 in two windows and join with different names.

| Address        | Room              |
| -------------- | ----------------- |
| `/`            | The standard room |
| `/?room=retro` | The room "retro"  |

## Settings

| Variable             | Meaning                         | Without it                       |
| -------------------- | ------------------------------- | -------------------------------- |
| `VITE_SIGNALING_URL` | Address of the signaling server | Port 8787 of the page's own host |
| `TYPESAFE_API_KEY`   | Key for Jev, only on the server | No suggestions                   |

Vite writes this address into the browser code, so set it before the build. A page on
HTTPS needs an address that starts with `wss://`.

## What is here

| Where                  | What                                               |
| ---------------------- | -------------------------------------------------- |
| `src/routes/index.tsx` | The page: picks the room and the signaling server  |
| `src/routes/api`       | The endpoints for link previews and suggestions    |
| `src/server`           | Code that only runs on the server                  |
| `src/demo`             | The 10,000 demo messages                           |
| `src/styles.css`       | Imports the styles of the two packages             |
| `e2e/chat.spec.ts`     | Browser tests of the whole chat, with real WebRTC  |
| `e2e/connect.spec.ts`  | Browser tests of connecting when the timing is bad |
| `scripts/simulate.ts`  | Simulated people who join the chat                 |

The page is not rendered on the server, because WebRTC only exists in a browser.

## Test it

```bash
pnpm --filter web test:e2e
```

The tests need Google Chrome. They start both servers, or use the ones that already
run. The unit tests of the chat are in `packages/chat`.
