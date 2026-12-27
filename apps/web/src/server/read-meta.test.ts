import { expect, test } from "vitest"
import { readMeta } from "./read-meta"

test("Open Graph comes before what else the page says", () => {
  const html = `<html><head><title>Notes | Example</title>
    <meta name="description" content="For search engines">
    <meta content='Notes &amp; "more"' property='og:title'>
    <meta property="og:description" content="For previews">
    <meta property="og:image" content="/notes.png"></head>`
  expect(readMeta(html)).toEqual({
    title: 'Notes & "more"',
    description: "For previews",
    image: "/notes.png",
  })
})

test("a page without Open Graph still has a title", () => {
  const html = `<title> Plain &amp; simple </title><svg><title>Icon</title></svg>`
  expect(readMeta(html).title).toBe("Plain & simple")
})
