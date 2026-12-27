import { HeadContent, Scripts, createRootRoute } from "@tanstack/react-router"

import { ThemeProvider } from "@workspace/chat/theme"
import appCss from "../styles.css?url"

const NAME = "Peer-to-peer chat"
const DESCRIPTION = "Messages go straight to the people in the room."

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1",
      },
      {
        title: "Chat",
      },
      { name: "description", content: DESCRIPTION },

      // The card that other apps show for a link to this page. There is no
      // `og:url`, because it would drop the room from an invite link.
      { property: "og:type", content: "website" },
      { property: "og:title", content: NAME },
      { property: "og:description", content: DESCRIPTION },
      // Has to be a full address: relative ones are ignored.
      { property: "og:image", content: "https://p2p-chat.notert.io/og.png" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      {
        property: "og:image:alt",
        content: "Two people joined by a line, with a message on it",
      },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),
  notFoundComponent: () => (
    <main className="container mx-auto p-4 pt-16">
      <h1>404</h1>
      <p>The requested page could not be found.</p>
    </main>
  ),
  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
        <Scripts />
      </body>
    </html>
  )
}
