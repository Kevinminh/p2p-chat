import { MonitorIcon, MoonIcon, PaletteIcon, SunIcon } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { usePreference } from "@workspace/ui/components/preferences"
import { colorScheme, theme, THEMES } from "./themes"

const SCHEMES = [
  { value: "light", label: "Light", Icon: SunIcon },
  { value: "dark", label: "Dark", Icon: MoonIcon },
  { value: "system", label: "Same as computer", Icon: MonitorIcon },
] as const

type Scheme = (typeof SCHEMES)[number]["value"]
type Theme = (typeof THEMES)[number]["value"]

/** Stays open after a choice, so you can try them. */
export function ThemeMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Choose a theme"
            title="Choose a theme"
          />
        }
      >
        <PaletteIcon className="size-5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuRadioGroup
          value={usePreference(colorScheme).value}
          onValueChange={(value) => colorScheme.set(value as Scheme)}
        >
          <DropdownMenuLabel>Appearance</DropdownMenuLabel>
          {SCHEMES.map(({ value, label, Icon }) => (
            <DropdownMenuRadioItem key={value} value={value}>
              <Icon />
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup
          value={usePreference(theme).value}
          onValueChange={(value) => theme.set(value as Theme)}
        >
          <DropdownMenuLabel>Theme</DropdownMenuLabel>
          {THEMES.map(({ value, label }) => (
            <DropdownMenuRadioItem key={value} value={value}>
              {/* With its own `data-theme`, it shows the colors of that theme. */}
              <span
                data-theme={value}
                className="size-4 rounded-full border-4 border-primary bg-card"
              />
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
