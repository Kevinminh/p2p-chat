import { useState } from "react"
import { CheckIcon, LinkIcon } from "lucide-react"
import { Button } from "@workspace/ui/components/button"

/** Copies the address of this page, which leads to the same room. */
export function InviteButton({ className }: { className?: string }) {
  const [copied, setCopied] = useState(false)

  // Browsers only allow copying on https and on localhost.
  if (!window.isSecureContext) return null

  const copy = async () => {
    await navigator.clipboard.writeText(location.href)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Button variant="outline" size="lg" className={className} onClick={copy}>
      {copied ? (
        <CheckIcon data-icon="inline-start" />
      ) : (
        <LinkIcon data-icon="inline-start" />
      )}
      <span aria-live="polite">
        {copied ? "Link copied" : "Copy invite link"}
      </span>
    </Button>
  )
}
