# signaling

A small WebSocket server that introduces the people in a room to each other. After
that they talk directly, so chat messages never come here.

## Run it

In the root folder:

```bash
pnpm --filter signaling dev
```

It listens on port 8787. Set `PORT` to use another one. Node runs the TypeScript
directly, so there is no build step. That needs Node 22.18 or newer.

| Variable                    | Meaning                                       |
| --------------------------- | --------------------------------------------- |
| `PORT`                      | The port, 8787 without it                     |
| `CLOUDFLARE_TURN_KEY_ID`    | The id of a TURN key from Cloudflare Realtime |
| `CLOUDFLARE_TURN_API_TOKEN` | The secret of that key                        |

Without the last two, browsers only get a STUN server, and people can only connect
directly. The key never leaves this server: browsers get a password that works for a day.

## What it does

1. Someone sends `join` with a room and their name. They get `welcome` back, with
   everyone who is already there, and the STUN and TURN servers to use.
2. They send a `signal` for each of those people: an offer, an answer or a network
   address (ICE candidate). The server passes it on without checking what is inside.
   If that person is not there, the sender gets `gone` back.
3. When a connection closes, that person is out of the room.
   Whenever someone joins or leaves, the others get `members`: everyone else who is there.
4. Someone can send `outage`, for a demo. The server then closes every connection and
   refuses everyone, until someone ends it or two minutes have passed. The process keeps
   running, so it can come back.

The messages are defined in
[`packages/protocol/src/signaling.ts`](../../packages/protocol/src/signaling.ts).

## Logs

```
[signaling] "Ann" joined room "standup", now 1 in the room
[signaling] "Bob" joined room "standup", now 2 in the room
[signaling] "Bob" -> "Ann": WebRTC offer
[signaling] "Ann" -> "Bob": WebRTC answer
[signaling] "Bob" -> "Ann": ICE candidate (host)
[signaling] "Bob" left room "standup", now 1 in the room
```

Network addresses are left out on purpose. A connection that never joins a room, such
as a health check, is not logged.

## What is here

| Where                | What                                      |
| -------------------- | ----------------------------------------- |
| `src/server.ts`      | Starts the server on its port             |
| `src/signaling.ts`   | Rooms, and passing on connection setup    |
| `src/outage.ts`      | Acts as if the server is down, for a demo |
| `src/ice-servers.ts` | Gets a password for the TURN servers      |
| `src/log.ts`         | Turns events into safe log lines          |

## Good to know

- Rooms live in memory, so run exactly one copy of this server.
- If it stops, open chats keep working. Browsers reconnect every two seconds.
- There is no sign-in. Anyone who knows the name of a room can join it.

## Test it

```bash
pnpm --filter signaling test
```

The tests start a real server and connect to it with real WebSockets.
