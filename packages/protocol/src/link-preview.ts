import { z } from "zod"

/** The size limit of a picture, as text. A data channel can't send much more at once. */
export const MAX_IMAGE = 80_000

/**
 * What a card under a message shows. It comes from another browser, so it is checked
 * like everything else. It has no address: the card opens the link in the message
 * itself, so a preview can't lead to another place than the text says. The picture is
 * inside, and can only be a JPEG, so showing it doesn't contact any website.
 */
export const previewSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(300).optional(),
  image: z
    .object({
      src: z
        .string()
        .max(MAX_IMAGE)
        .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/),
      width: z.int().positive(),
      height: z.int().positive(),
    })
    .optional(),
})
export type Preview = z.infer<typeof previewSchema>

/** What our own server found on a page. The browser still has to shrink the picture. */
export type PageInfo = { title: string; description?: string; image?: string }
