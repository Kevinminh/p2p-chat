# @workspace/ui

The shared components, built with [UI SDK](https://ui-sdk.dev) and Tailwind 4. They know
nothing about chat.

The core of UI SDK (`@ui-sdk/core`) is framework-agnostic and holds the behavior. These
components use its React adapter (`@ui-sdk/react`), so they are for React only. UI SDK is
in beta, so both versions are pinned. Its docs are in `node_modules/@ui-sdk/react/docs`.

## Use it

Import the styles once, in the stylesheet of the app:

```css
@import "@workspace/ui/globals.css";
```

Then import what you need, each from its own file:

```tsx
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
```

## What is here

| Where                    | What                                        |
| ------------------------ | ------------------------------------------- |
| `src/components`         | The components                              |
| `src/hooks`              | Hooks that the components use               |
| `src/lib/utils.ts`       | `cn`, which joins class names               |
| `src/styles/globals.css` | Tailwind, the font, and the standard colors |

An app or package can set its own colors after this stylesheet. `packages/chat` does
that in its `styles.css`.
