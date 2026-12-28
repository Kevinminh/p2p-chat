import type { Peer } from "@workspace/protocol/room"
import {
  DEMO_OUTAGE,
  parseToServer,
  type FromServer,
} from "@workspace/protocol/signaling"
import type { WebSocket, WebSocketServer } from "ws"
import { describeSignal, quote, type Log } from "./log.ts"
import { createOutage } from "./outage.ts"

type Member = { peer: Peer; socket: WebSocket }
type Room = Map<string, Member>

/**
 * Introduces the people in a room to each other, and does nothing else. The log
 * shows every step, but no messages: those never come here. A connection that
 * doesn't join is not logged, because health checks do that all the time.
 */
export function startSignaling(
  server: WebSocketServer,
  getIceServers: () => RTCIceServer[],
  log: Log = console.log
) {
  const rooms = new Map<string, Room>()
  const outage = createOutage(server, log)

  server.on("connection", (socket) => {
    let leave = () => {}
    let room: Room | undefined
    let self: Peer | undefined

    socket.on("message", (raw) => {
      const message = parseToServer(String(raw))
      if (!message) log("[signaling] ignored a message that makes no sense")

      if (message?.type === "outage") return outage.set(message.isOn)
      if (outage.isOn()) return socket.close(DEMO_OUTAGE)

      if (message?.type === "join" && !room) {
        self = message.peer
        room = rooms.get(message.room) ?? new Map()
        rooms.set(message.room, room)
        leave = join(
          rooms,
          message.room,
          room,
          { peer: self, socket },
          getIceServers(),
          log
        )
      }

      if (message?.type === "signal" && room && self) {
        const target = room.get(message.to)
        const to = target ? quote(target.peer.name) : "someone who left"
        log(
          `[signaling] ${quote(self.name)} -> ${to}: ${describeSignal(message.data)}`
        )
        if (target)
          send(target.socket, {
            type: "signal",
            from: self,
            data: message.data,
          })
        else send(socket, { type: "gone", id: message.to })
      }
    })

    socket.on("close", () => leave())
    socket.on("error", () => socket.terminate())
  })
}

/** Adds someone to a room, and returns the function that takes them out. */
function join(
  rooms: Map<string, Room>,
  roomName: string,
  room: Room,
  member: Member,
  iceServers: RTCIceServer[],
  log: Log
) {
  const { peer, socket } = member

  // Someone who lost their connection comes back with the same id.
  room.get(peer.id)?.socket.terminate()
  room.delete(peer.id)

  send(socket, {
    type: "welcome",
    peers: [...room.values()].map((m) => m.peer),
    iceServers,
  })
  room.set(peer.id, member)
  tellMembers(room, peer)
  log(
    `[signaling] ${quote(peer.name)} joined room ${quote(roomName)}, now ${room.size} in the room`
  )

  return () => {
    if (room.get(peer.id) === member) {
      room.delete(peer.id)
      tellMembers(room)
      log(
        `[signaling] ${quote(peer.name)} left room ${quote(roomName)}, now ${room.size} in the room`
      )
    }
    if (room.size === 0) rooms.delete(roomName)
  }
}

/** Everyone hears who else is here now. A newcomer knows it from the welcome. */
function tellMembers(room: Room, newcomer?: Peer) {
  const peers = [...room.values()].map((m) => m.peer)
  for (const { peer, socket } of room.values())
    if (peer.id !== newcomer?.id)
      send(socket, {
        type: "members",
        peers: peers.filter((p) => p.id !== peer.id),
      })
}

function send(socket: WebSocket, message: FromServer) {
  socket.send(JSON.stringify(message))
}
