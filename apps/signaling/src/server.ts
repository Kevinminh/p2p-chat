import { WebSocketServer } from "ws"
import { startSignaling } from "./signaling.ts"

const port = Number(process.env.PORT ?? 8787)

startSignaling(new WebSocketServer({ port, maxPayload: 64 * 1024 }))
console.log(`Signaling server on ws://localhost:${port}`)
