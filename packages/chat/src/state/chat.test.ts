import { expect, test, vi } from "vitest"
import type { JoinRoom } from "../rtc/room"
import { createChat, type Chat } from "./chat"
import { describeDelivery, timeline } from "./state"

type Options = Parameters<JoinRoom>[0]

type GetPreview = Parameters<typeof createChat>[3]

/** Chrome refuses to send more bytes than this at once. */
const MAX_SEND = 256 * 1024

/** A room without WebRTC, that people can join. */
function setup(getPreview?: GetPreview) {
  const members: Options[] = []

  const join = (name: string) => {
    let me!: Options
    const chat = createChat(
      name,
      "standup",
      (options) => {
        me = options
        return {
          send(data, to) {
            if (new TextEncoder().encode(data).length > MAX_SEND)
              throw new Error("too large for a data channel")
            for (const other of members)
              if (other !== me && (!to || to === other.me.id))
                other.onData(me.me, data)
          },
          leave() {
            members.splice(members.indexOf(me), 1)
            for (const other of members) other.onLeave(me.me)
          },
        }
      },
      getPreview
    )

    const others = [...members]
    members.push(me)
    for (const other of others) {
      me.onJoin(other.me, true)
      other.onJoin(me.me, false)
    }
    return chat
  }

  /** The connection between two people breaks, and the caller repairs it. */
  const drop = (caller: Chat, callee: Chat, meanwhile = () => {}) => {
    const [a, b] = [caller, callee].map((chat) =>
      members.find((member) => member.me === chat.me)!
    )
    a.onLeave(b.me)
    b.onLeave(a.me)
    members.splice(members.indexOf(a), 1)
    meanwhile()
    members.push(a)
    a.onJoin(b.me, true)
    b.onJoin(a.me, false)
  }

  return { join, drop }
}

/** What a person sees, one line for each row. */
const screen = (chat: Chat) =>
  timeline(chat.getSnapshot()).map((item) => {
    if (item.kind === "notice") return item.notice.text
    const { author, text, rev, deleted } = item.message
    if (deleted) return `${author.name}: deleted`
    return `${author.name}: ${text}${rev ? " (edited)" : ""}`
  })

const delivery = (chat: Chat) => {
  const snapshot = chat.getSnapshot()
  const message = snapshot.messages[lastId(chat)]
  return describeDelivery(snapshot, message, true)
}

const lastId = (chat: Chat) =>
  timeline(chat.getSnapshot()).findLast((item) => item.kind === "message")!.id

test("everyone gets a message, its edit and its delete", () => {
  const { join } = setup()
  const [ann, bob, cat] = [join("Ann"), join("Bob"), join("Cat")]

  ann.send("  helo  ")
  for (const chat of [ann, bob, cat])
    expect(screen(chat)).toContain("Ann: helo")

  ann.edit(lastId(ann), "hello")
  for (const chat of [ann, bob, cat])
    expect(screen(chat)).toContain("Ann: hello (edited)")

  ann.remove(lastId(ann))
  for (const chat of [ann, bob, cat])
    expect(screen(chat)).toContain("Ann: deleted")
})

test("you can't change someone else's message", () => {
  const { join } = setup()
  const [ann, bob] = [join("Ann"), join("Bob")]
  ann.send("mine")
  bob.remove(lastId(bob))
  expect(screen(ann)).toContain("Ann: mine")
  expect(screen(bob)).toContain("Ann: mine")
})

test("an edit or delete that isn't allowed is not sent", () => {
  const { join } = setup()
  const [ann, bob] = [join("Ann"), join("Bob")]
  ann.send("mine")
  const id = lastId(ann)
  const before = ann.getSnapshot()

  for (const other of [id, "unknown"]) {
    bob.edit(other, "yours")
    bob.remove(other)
  }
  // Even an ignored event would give Ann a new snapshot.
  expect(ann.getSnapshot()).toBe(before)

  ann.remove(id)
  ann.edit(id, "back again")
  expect(screen(bob)).toEqual(["Ann: deleted"])
})

test("an empty message is not sent", () => {
  const { join } = setup()
  const [ann, bob] = [join("Ann"), join("Bob")]
  ann.send("   ")
  expect(screen(bob)).toEqual([])
})

test("people see who joins and leaves", () => {
  const { join } = setup()
  const ann = join("Ann")
  const bob = join("Bob")
  expect(ann.getSnapshot().others).toEqual([bob.me])
  expect(bob.getSnapshot().others).toEqual([ann.me])

  bob.leave()
  expect(ann.getSnapshot().others).toEqual([])
  // Bob was the newcomer, so Bob is not told that Ann joined.
  expect(screen(ann)).toEqual(["Bob joined", "Bob left"])
  expect(screen(bob)).toEqual([])
})

test("someone whose connection was repaired is back, not new", () => {
  const { join, drop } = setup()
  const [ann, bob] = [join("Ann"), join("Bob")]
  drop(ann, bob)
  expect(screen(ann)).toEqual(["Bob joined", "Bob left", "Bob is back"])
  expect(screen(bob)).toEqual(["Ann left", "Ann is back"])
})

test("a newcomer gets a long history, also from people who left", () => {
  const { join } = setup()
  const [ann, bob] = [join("Ann"), join("Bob")]
  for (let i = 1; i <= 50; i++) ann.send(`message ${i}`)
  ann.leave()

  const cat = join("Cat")
  expect(screen(cat)).toHaveLength(50)
  expect(screen(cat)[49]).toBe("Ann: message 50")

  cat.send("thanks")
  expect(screen(bob).at(-1)).toBe("Cat: thanks")
})

test("the history also fits when every letter takes several bytes", () => {
  const { join } = setup()
  const ann = join("Ann")
  for (let i = 1; i <= 60; i++) ann.send("漢".repeat(1990) + i)
  const bob = join("Bob")
  expect(screen(bob)).toHaveLength(60)
  expect(ann.getSnapshot().others).toEqual([bob.me])
})

test("typing shows for the others, and ends by itself or with the message", () => {
  vi.useFakeTimers()
  const { join } = setup()
  const [ann, bob] = [join("Ann"), join("Bob")]

  ann.typing()
  expect(bob.getSnapshot().typing).toEqual([ann.me])
  expect(ann.getSnapshot().typing).toEqual([])
  vi.advanceTimersByTime(5000)
  expect(bob.getSnapshot().typing).toEqual([])

  ann.typing()
  ann.send("done")
  expect(bob.getSnapshot().typing).toEqual([])
  vi.useRealTimers()
})

test("a message is delivered when the others confirm it", () => {
  const { join } = setup()
  const ann = join("Ann")
  ann.send("hello?")
  expect(delivery(ann)).toBe("Will send when you're back online")

  const bob = join("Bob")
  expect(delivery(ann)).toBe("Delivered")
  join("Cat")
  ann.edit(lastId(ann), "hello!")
  expect(delivery(ann)).toBe("Delivered")
  bob.leave()
  expect(delivery(ann)).toBe("Delivered")
})

test("what you write or edit offline is delivered when you are back", () => {
  const { join, drop } = setup()
  const [ann, bob] = [join("Ann"), join("Bob")]
  ann.send("before")
  const before = lastId(ann)
  drop(ann, bob, () => {
    ann.edit(before, "changed")
    expect(delivery(ann)).toBe("Will send when you're back online")
    ann.send("offline")
    expect(delivery(ann)).toBe("Will send when you're back online")
  })
  expect(delivery(ann)).toBe("Delivered")
  expect(screen(bob)).toContain("Ann: changed (edited)")
  expect(screen(bob)).toContain("Ann: offline")
})

test("DEV mode sees if someone has the same messages", () => {
  vi.useFakeTimers()
  const { join } = setup()
  const [ann, bob] = [join("Ann"), join("Bob")]
  ann.send("hello")
  const stop = ann.syncCheck.start()
  const bobs = () => ann.syncCheck.getSnapshot()[bob.me.id]
  expect(bobs()).toEqual({ state: "same", theirCount: 1 })

  bob.send("hi")
  vi.advanceTimersByTime(3000)
  expect(bobs()).toEqual({ state: "same", theirCount: 2 })
  bob.leave()
  expect(bobs()).toBeUndefined()
  stop()
  vi.useRealTimers()
})

/** Asks nobody, and calls every page "About" and its address. */
const fakePreview = async (url: string) => ({ title: `About ${url}` })
const previewOf = (chat: Chat) =>
  chat.getSnapshot().messages[lastId(chat)].preview?.title
const later = () => new Promise((resolve) => setTimeout(resolve))

test("only the sender asks for a preview, and everyone gets it", async () => {
  const getPreview = vi.fn(fakePreview)
  const { join } = setup(getPreview)
  const [ann, bob] = [join("Ann"), join("Bob")]
  ann.send("see https://a.example, or https://b.example")
  expect(screen(bob)).toContain(
    "Ann: see https://a.example, or https://b.example"
  )
  expect(previewOf(bob)).toBeUndefined()

  await later()
  expect(previewOf(bob)).toBe("About https://a.example")
  expect(previewOf(join("Cat"))).toBe("About https://a.example")
  expect(getPreview).toHaveBeenCalledTimes(1)
})

test("a preview follows the link when the message changes", async () => {
  const { join } = setup(fakePreview)
  const [ann, bob] = [join("Ann"), join("Bob")]
  ann.send("https://a.example")
  await later()
  ann.edit(lastId(ann), "look: https://a.example")
  expect(previewOf(bob)).toBe("About https://a.example")

  // The first of these two answers is too late: the text is already another one.
  ann.edit(lastId(ann), "https://b.example")
  expect(previewOf(bob)).toBeUndefined()
  ann.edit(lastId(ann), "https://c.example")
  await later()
  expect(previewOf(bob)).toBe("About https://c.example")

  ann.remove(lastId(ann))
  expect(previewOf(bob)).toBeUndefined()
})

test("a message arrives without a preview when the server doesn't answer", async () => {
  const { join } = setup(() => Promise.reject(new Error("no network")))
  const [ann, bob] = [join("Ann"), join("Bob")]
  ann.send("https://a.example")
  await later()
  expect(screen(bob)).toContain("Ann: https://a.example")
  expect(previewOf(bob)).toBeUndefined()
})

test("nobody sees a preview that the others would refuse", async () => {
  const { join } = setup(async () => ({ title: "x".repeat(201) }))
  const [ann, bob] = [join("Ann"), join("Bob")]
  ann.send("https://a.example")
  await later()
  expect(previewOf(ann)).toBeUndefined()
  expect(previewOf(bob)).toBeUndefined()
})

test("everyone knows who the others are connected to", () => {
  const { join, drop } = setup()
  const [ann, bob, cat] = [join("Ann"), join("Bob"), join("Cat")]
  const seenByAnn = (person: Chat) =>
    ann.getSnapshot().connectedTo[person.me.id]
  expect(seenByAnn(bob)).toEqual([ann.me.id, cat.me.id])
  expect(seenByAnn(cat)).toEqual([ann.me.id, bob.me.id])

  drop(cat, bob, () => expect(seenByAnn(bob)).toEqual([ann.me.id]))
  expect(seenByAnn(bob)).toContain(cat.me.id)

  bob.leave()
  expect(seenByAnn(bob)).toBeUndefined()
  expect(seenByAnn(cat)).toEqual([ann.me.id])
})

test("only someone who never got in is a newcomer", () => {
  let room!: Options
  const chat = createChat("Ann", "standup", (options) => {
    room = options
    return { send() {}, leave() {} }
  })
  expect(chat.getSnapshot()).toMatchObject({
    hasJoined: false,
    isUnreachable: false,
  })
  room.onOnline(false, false)
  expect(chat.getSnapshot()).toMatchObject({
    hasJoined: false,
    isUnreachable: true,
  })
  room.onOnline(true, false)
  room.onOnline(false, false)
  expect(chat.getSnapshot()).toMatchObject({
    hasJoined: true,
    isUnreachable: true,
  })
})
