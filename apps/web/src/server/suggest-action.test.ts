import { afterEach, expect, test, vi } from "vitest"
import { suggestAction } from "./suggest-action"

const jevAnswers = (choice: string, probability: number, status = 200) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json(
        {
          answers: {
            action: { choice, probabilities: { [choice]: probability } },
          },
        },
        { status }
      )
    )
  )
afterEach(() => void vi.unstubAllGlobals())

test("a likely action is suggested", async () => {
  jevAnswers("create_document", 0.95)
  expect(await suggestAction("I will write the doc", "key")).toEqual({
    action: "create_document",
  })
})

test.each([
  ["Jev is not sure", "create_document", 0.5],
  ["it is only a message", "only_a_message", 0.99],
  ["Jev names something we don't know", "delete_everything", 0.99],
])("nothing is suggested when %s", async (_, choice, probability) => {
  jevAnswers(choice, probability)
  expect(await suggestAction("some text", "key")).toEqual({})
})

test("an error from Jev is not a suggestion", async () => {
  jevAnswers("create_document", 0.95, 500)
  await expect(suggestAction("some text", "key")).rejects.toThrow("500")
})
