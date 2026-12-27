import { WebSocketServer } from "ws"
import { startIceServers } from "./ice-servers.ts"
import { startSignaling } from "./signaling.ts"

const port = Number(process.env.PORT ?? 8787)

const getIceServers = await startIceServers(process.env)
startSignaling(
  new WebSocketServer({ port, maxPayload: 64 * 1024 }),
  getIceServers
)
console.log(`Signaling server on ws://localhost:${port}`)
