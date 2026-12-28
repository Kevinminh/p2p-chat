import { PlusIcon } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { InputGroupButton } from "@workspace/ui/components/input-group"
import type { MenuItem } from "../extras"

/** Without items, the button is still there, but off. */
export function MoreMenu({ items = [] }: { items?: MenuItem[] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={items.length === 0}
        render={<InputGroupButton size="icon-sm" aria-label="More options" />}
      >
        <PlusIcon className="size-6" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="top"
        align="start"
        className="w-64 font-normal"
      >
        <DropdownMenuGroup>
          {items.map(({ label, icon, onClick }) => (
            <DropdownMenuItem key={label} onClick={onClick}>
              {icon}
              {label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
