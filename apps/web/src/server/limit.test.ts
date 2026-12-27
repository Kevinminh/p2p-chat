import { expect, test, vi } from "vitest"
import { createLimit } from "./limit"

test("the limit starts again every minute", () => {
  vi.useFakeTimers()
  const isAllowed = createLimit(2)
  expect([isAllowed(), isAllowed(), isAllowed()]).toEqual([true, true, false])
  vi.advanceTimersByTime(60_000)
  expect(isAllowed()).toBe(true)
  vi.useRealTimers()
})
