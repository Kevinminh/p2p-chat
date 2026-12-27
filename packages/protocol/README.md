# @workspace/protocol

Every message that the apps send each other: the types, and the checks on what comes
in. A change here is a type error in every place that has to follow.

| Import                          | Between                                     | Over                |
| ------------------------------- | ------------------------------------------- | ------------------- |
| `@workspace/protocol/chat`      | Two browsers                                | WebRTC data channel |
| `@workspace/protocol/signaling` | A browser and the signaling server          | WebSocket           |
| `@workspace/protocol/room`      | Used by `signaling`: people, joining a room | WebSocket           |

All messages are JSON. The root README explains
[what each chat message means](../../README.md#message-protocol).

## Use it

```ts
import { decode, encode } from "@workspace/protocol/chat"

const data = encode({ type: "delete", id: "m1" })
const event = decode(data) // undefined if it makes no sense
```

```ts
import { parseToServer } from "@workspace/protocol/signaling"

const message = parseToServer('{"type":"dance"}') // undefined
```

Never trust what comes in: anyone can connect to the server, and another browser can
send anything.

## Good to know

- There is no build step. Vite and Node both read the TypeScript directly, so imports
  inside this package end in `.ts`, and it can't use syntax such as `enum`.
- Only put code here that is about messages. React and WebRTC code belongs in
  `packages/chat`.

## Test it

```bash
pnpm --filter @workspace/protocol test
```
