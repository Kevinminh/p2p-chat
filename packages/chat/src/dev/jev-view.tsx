import { useSyncExternalStore } from "react"
import {
  isAction,
  type Option,
  type Suggestion,
} from "@workspace/protocol/suggestion"
import { usePreference } from "@workspace/ui/components/preferences"
import { cn } from "@workspace/ui/lib/utils"
import {
  getProgress,
  subscribeToProgress,
  type Check,
  type Step,
} from "../suggestions/progress"
import { suggestions } from "../suggestions/setting"
import { LOOKS } from "../suggestions/suggestion-card"
import { MIN_TEXT } from "../suggestions/use-suggestion"
import { Facts } from "./facts"
import { StateLabel, type Tone } from "./state-label"

const STEPS: Record<Step, { tone: Tone; text: string }> = {
  empty: { tone: "waiting", text: "Waiting for you to write" },
  "too short": {
    tone: "waiting",
    text: `Too short, it needs ${MIN_TEXT} characters`,
  },
  writing: { tone: "waiting", text: "Waiting until you pause" },
  asking: { tone: "waiting", text: "Asking Jev" },
  done: { tone: "good", text: "Answered" },
}

const MAX_OPTIONS = 5
/** Most options get about 0%, and those say nothing. */
const MIN_SHOWN = 0.005

/** What Jev makes of the text in the composer, also when it suggests nothing. */
export function JevView() {
  const isOn = usePreference(suggestions).value === "on"
  const { step, last } = useSyncExternalStore(subscribeToProgress, getProgress)

  if (!isOn)
    return (
      <p className="p-4 text-muted-foreground">
        Suggestions are off, so Jev doesn't get what you write. The sparkles
        button below the text field turns them on.
      </p>
    )

  const hasFailed = step === "done" && last?.error !== undefined
  return (
    <div className="flex flex-col gap-4 p-4">
      <StateLabel tone={hasFailed ? "bad" : STEPS[step].tone}>
        {hasFailed ? "No answer" : STEPS[step].text}
      </StateLabel>
      {last && <LastCheck check={last} />}
    </div>
  )
}

function LastCheck({ check }: { check: Check }) {
  const { text, ms, answer, error } = check
  return (
    <>
      <div className="grid gap-4 @2xl:grid-cols-2">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">Last text checked</p>
          <p className="mb-3 line-clamp-4 wrap-anywhere">{text}</p>
          <p className="text-xs text-muted-foreground">Result</p>
          <p className="font-medium">
            {error ??
              (answer.action
                ? `Suggests “${labelOf(answer.action)}”`
                : "Suggests nothing")}
          </p>
          {answer && <p className="text-muted-foreground">{explain(answer)}</p>}
        </div>
        {answer && <Options answer={answer} />}
      </div>
      <Facts
        facts={{
          "Total time": `${ms} ms`,
          "Time at Jev": answer && `${answer.why.ms} ms`,
          "Tokens read": answer?.why.tokens,
          Model: answer?.why.model,
        }}
      />
    </>
  )
}

/** The most likely options, each with a bar. */
function Options({ answer }: { answer: Suggestion }) {
  return (
    <ol aria-label="Most likely options" className="flex flex-col gap-2">
      {rank(answer)
        .filter(([, probability]) => probability >= MIN_SHOWN)
        .slice(0, MAX_OPTIONS)
        .map(([option, probability]) => (
          <li key={option}>
            <div className="flex justify-between gap-2">
              <span>{labelOf(option)}</span>{" "}
              <span className="tabular-nums">{percent(probability)}</span>
            </div>
            <div aria-hidden className="h-1.5 rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full",
                  option === answer.action
                    ? "bg-primary"
                    : "bg-muted-foreground/50"
                )}
                style={{ width: percent(probability) }}
              />
            </div>
          </li>
        ))}
    </ol>
  )
}

function explain(answer: Suggestion) {
  const [option, probability] = rank(answer)[0]
  const needed = percent(answer.why.minProbability)
  if (answer.action)
    return `Jev is ${percent(probability)} sure. It needs ${needed}.`
  if (option === "only_a_message") return "Jev thinks it is only a message."
  return `“${labelOf(option)}” is the most likely, but ${percent(probability)} is less than the ${needed} it needs.`
}

const rank = ({ why }: Suggestion) =>
  (Object.entries(why.probabilities) as [Option, number][]).sort(
    ([, a], [, b]) => b - a
  )

/** A newer server can have options that are not in this version yet. */
const labelOf = (option: Option) =>
  option === "only_a_message"
    ? "Only a message"
    : isAction(option)
      ? LOOKS[option].label
      : String(option)

const percent = (probability: number) => `${Math.round(probability * 100)}%`
