import { createFileRoute } from "@tanstack/react-router"
import { MAX_TEXT } from "@workspace/protocol/chat"
import { createLimit } from "@/server/limit"
import { suggestAction } from "@/server/suggest-action"

/** Every question to Jev costs a little, and anyone can call this. */
const isAllowed = createLimit(120)

/** `{ text }` in, and a `Suggestion` out. The text is not logged or kept. */
export const Route = createFileRoute("/api/suggest-action")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = await request.json().catch(() => undefined)
        if (typeof body?.text !== "string" || body.text.length > MAX_TEXT)
          return new Response(null, { status: 400 })

        const key = process.env.TYPESAFE_API_KEY
        if (!key) return new Response(null, { status: 503 })
        if (!isAllowed()) return new Response(null, { status: 429 })
        try {
          return Response.json(await suggestAction(body.text, key))
        } catch (error) {
          console.warn(`[suggestions] no answer: ${error}`)
          return new Response(null, { status: 502 })
        }
      },
    },
  },
})
