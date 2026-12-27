import {
  createColorScheme,
  createLocalStorage,
  createPreference,
} from "@workspace/ui/components/preferences"

/** The colors are in `themes.css`. A new theme needs a line here and a block there. */
export const THEMES = [
  { value: "classic", label: "Classic" },
  { value: "ocean", label: "Ocean" },
  { value: "forest", label: "Forest" },
  { value: "sunset", label: "Sunset" },
  { value: "grape", label: "Grape" },
] as const

/** Both end up on <html>, because menus and dialogs open outside the chat. */
export const theme = createPreference({
  values: THEMES.map(({ value }) => value),
  defaultValue: "classic",
  attribute: "data-theme",
  global: true,
  storage: createLocalStorage("chat-theme"),
})

/** Starts light, like the design mockups, and not with what the computer prefers. */
export const colorScheme = createColorScheme({
  defaultValue: "light",
  global: true,
  storage: createLocalStorage("chat-color-scheme"),
})
