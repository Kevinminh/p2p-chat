import { createFileRoute } from "@tanstack/react-router"
import { createLimit } from "@/server/limit"
import { getPageInfo } from "@/server/link-preview"

const isAllowed = createLimit(60)

/** `{ url }` in, and a `PageInfo` out, or nothing when there is no preview. */
export const Route = createFileRoute("/api/link-preview")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = await request.json().catch(() => undefined)
        if (typeof body?.url !== "string" || body.url.length > 2000)
          return new Response(null, { status: 400 })
        if (!isAllowed()) return new Response(null, { status: 429 })

        // The reason stays here: it could tell a stranger what is on our network.
        const page = await getPageInfo(body.url).catch(() => undefined)
        return page ? Response.json(page) : new Response(null, { status: 204 })
      },
    },
  },
})
