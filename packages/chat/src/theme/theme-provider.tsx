import type { ReactNode } from "react"
import { Preferences } from "@workspace/ui/components/preferences"
import { colorScheme, theme } from "./themes"

/**
 * Puts the chosen theme on <html>. Around a page that is rendered on a server, it
 * does that before the first paint, so a dark page doesn't start with a white flash.
 */
export const ThemeProvider = ({ children }: { children: ReactNode }) => (
  <Preferences preferences={[colorScheme, theme]}>{children}</Preferences>
)
