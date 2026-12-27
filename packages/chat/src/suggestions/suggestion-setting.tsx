import { SparklesIcon } from "lucide-react"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@workspace/ui/components/field"
import { InputGroupButton } from "@workspace/ui/components/input-group"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover"
import { usePreference } from "@workspace/ui/components/preferences"
import { Switch } from "@workspace/ui/components/switch"
import { cn } from "@workspace/ui/lib/utils"
import { suggestions } from "./setting"

/** The switch, and what it means for your privacy. */
export function SuggestionSetting() {
  const isOn = usePreference(suggestions).value === "on"
  return (
    <Popover>
      <PopoverTrigger
        render={
          <InputGroupButton
            size="icon-sm"
            aria-label={`Suggestions, ${isOn ? "on" : "off"}`}
            title="Suggestions"
          />
        }
      >
        <SparklesIcon className={cn("size-5", isOn && "text-primary")} />
      </PopoverTrigger>
      <PopoverContent side="top" align="start">
        <Field orientation="horizontal">
          <FieldContent>
            <FieldLabel htmlFor="suggestions">Suggest actions</FieldLabel>
            <FieldDescription id="suggestions-note">
              While you write, your text goes to our server and to Jev, an AI
              service, before you send it. Other people see nothing of this.
            </FieldDescription>
          </FieldContent>
          <Switch
            id="suggestions"
            aria-describedby="suggestions-note"
            checked={isOn}
            onCheckedChange={(checked) =>
              suggestions.set(checked ? "on" : "off")
            }
          />
        </Field>
      </PopoverContent>
    </Popover>
  )
}
