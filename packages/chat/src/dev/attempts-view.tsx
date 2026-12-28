import { cn } from "@workspace/ui/lib/utils"
import { STEPS, type Attempt, type History } from "../rtc/attempts"
import {
  describeDuration,
  describeEnd,
  describeServerError,
  describeStep,
} from "./describe-attempt"
import { describeCandidate } from "./describe-link"

const clockTime = new Intl.DateTimeFormat("en-GB", { timeStyle: "medium" })

/** How connecting to one person went: the latest attempt, and the ones before it. */
export function AttemptsView({ history }: { history: History }) {
  const { total, attempts } = history
  const latest = attempts[attempts.length - 1]
  const earlier = attempts.slice(0, -1).toReversed()
  const forgotten = total - attempts.length
  // While we try again, the reason that it failed before is still the news.
  const isTrying = !latest.ended && latest.steps.open === undefined
  const before = isTrying && earlier.length > 0 && describeEnd(earlier[0])

  return (
    <div className="mt-4 flex flex-col gap-2">
      {before && before.isFailure && (
        <p className="font-medium text-destructive">
          Trying again. Last time: {before.text}
        </p>
      )}
      <AttemptRow attempt={latest} number={total} />
      {earlier.length > 0 && (
        <details>
          <summary className="cursor-pointer text-xs text-muted-foreground">
            Earlier attempts ({total - 1}
            {forgotten > 0 && `, the oldest ${forgotten} are forgotten`})
          </summary>
          <div className="mt-2 flex flex-col gap-3">
            {earlier.map((attempt, i) => (
              <AttemptRow
                key={total - i}
                attempt={attempt}
                number={total - 1 - i}
              />
            ))}
          </div>
        </details>
      )}
    </div>
  )
}

function AttemptRow({ attempt, number }: { attempt: Attempt; number: number }) {
  const { startedAt, steps, ended, serverErrors } = attempt
  const outcome = describeEnd(attempt)
  const kinds = (all: string[]) =>
    all.map((kind) => describeCandidate(kind)).join(", ") || "none"

  return (
    <div role="group" aria-label={`Attempt ${number}`}>
      <p className="text-xs text-muted-foreground tabular-nums">
        Attempt {number}, started {clockTime.format(startedAt)}
        {ended && `, ended after ${describeDuration(ended.after)}`}
      </p>
      <ol className="my-1 flex flex-wrap gap-x-5 gap-y-1">
        {STEPS.map((step) => {
          const after = steps[step]
          return (
            <li
              key={step}
              className={cn(after === undefined && "text-muted-foreground")}
            >
              <span className="text-xs">{describeStep(step, attempt)}</span>{" "}
              <span className="font-medium tabular-nums">
                {after === undefined ? "–" : describeDuration(after)}
              </span>
            </li>
          )
        })}
      </ol>
      {outcome && (
        <p
          className={cn(
            outcome.isFailure
              ? "font-medium text-destructive"
              : "text-muted-foreground"
          )}
        >
          {outcome.text}
        </p>
      )}
      {outcome?.isFailure && (
        <p className="text-xs text-muted-foreground">
          Tried from here: {kinds(attempt.ourCandidates)}. To them:{" "}
          {kinds(attempt.theirCandidates)}.
        </p>
      )}
      {serverErrors.map((error) => (
        <p
          key={`${error.server} ${error.code}`}
          className="text-xs text-muted-foreground"
        >
          {describeServerError(error)}
        </p>
      ))}
    </div>
  )
}
