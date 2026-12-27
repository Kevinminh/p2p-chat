import {
  createLocalStorage,
  createPreference,
} from "@workspace/ui/components/preferences"

/** Off until someone turns it on, because it sends what they write to a server. */
export const suggestions = createPreference({
  values: ["off", "on"],
  defaultValue: "off",
  attribute: "data-suggestions",
  storage: createLocalStorage("chat-suggestions"),
})
