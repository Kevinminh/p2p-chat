import {
  createLocalStorage,
  createPreference,
} from "@workspace/ui/components/preferences"

/** It sends what someone writes to a server, so each person can turn it off. */
export const suggestions = createPreference({
  values: ["off", "on"],
  defaultValue: "on",
  attribute: "data-suggestions",
  storage: createLocalStorage("chat-suggestions"),
})
