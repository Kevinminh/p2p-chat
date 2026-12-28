import { expect, test } from "vitest"
import type { LinkInfo } from "../rtc/inspect"
import { describeMesh, describePeople } from "./describe-room"

const bob = { id: "b", name: "Bob" }
const cat = { id: "c", name: "Cat" }
const dan = { id: "d", name: "Dan" }

const link = (peer: LinkInfo["peer"], isOpen = true): LinkInfo => ({
  peer,
  weCalled: true,
  connection: isOpen ? "connected" : "connecting",
  ice: isOpen ? "connected" : "checking",
  channel: isOpen ? "open" : "connecting",
})

test("someone without a connection still counts as a person", () => {
  const people = describePeople({
    members: [bob, cat, dan],
    links: [link(bob), link(cat, false)],
  })
  expect(people.others).toHaveLength(3)
  expect(people.connected).toEqual([bob])
  expect(people.notConnected).toEqual([cat, dan])
  expect(people.withoutLink).toEqual([dan])
})

test("someone who only lost the signaling server still counts", () => {
  const people = describePeople({ members: [], links: [link(bob)] })
  expect(people.connected).toEqual([bob])
})

test("the room has a full mesh when everyone says so", () => {
  const info = { members: [bob, cat], links: [link(bob), link(cat)] }
  expect(describeMesh(info, { b: ["a", "c"], c: ["a", "b"] })).toMatchObject({
    connected: 3,
    total: 3,
    isComplete: true,
  })
})

test("two others who can't connect are missing from the room", () => {
  const everyone = [bob, cat, dan]
  const info = { members: everyone, links: everyone.map((p) => link(p)) }
  const mesh = describeMesh(info, {
    b: ["a", "d"],
    // One side can notice it later than the other.
    c: ["a", "b", "d"],
    d: ["a", "b", "c"],
  })
  expect(mesh).toMatchObject({ connected: 5, total: 6, hasGap: true })
  expect(mesh.missing).toEqual([[bob, cat]])
})

test("a connection that nobody told us about is unknown, not missing", () => {
  const info = { members: [bob, cat], links: [] }
  expect(describeMesh(info, {})).toMatchObject({
    connected: 0,
    total: 3,
    unknown: 1,
    missing: [],
  })
})
