import type { LinkStats } from "./inspect"

/** What carries the packets. To a TURN server that can also be TCP or TLS. */
export function describeCarrier(protocol: string) {
  return protocol === "tls" ? "TLS (on TCP)" : protocol.toUpperCase()
}

const VERSIONS: Record<string, string | undefined> = {
  FEFF: "DTLS 1.0",
  FEFD: "DTLS 1.2",
  FEFC: "DTLS 1.3",
}

/** Browsers give the version as the number that DTLS itself sends. */
export const describeVersion = (version?: string) =>
  version && (VERSIONS[version.toUpperCase()] ?? version)

/** Only the part that encrypts: "TLS_AES_128_GCM_SHA256" is AES-128-GCM. */
export const describeCipher = (cipher?: string) =>
  /AES_\d+_\w+?(?=_SHA|$)|CHACHA20_POLY1305/
    .exec(cipher ?? "")?.[0]
    .replaceAll("_", "-") ?? cipher

export function describeBytes(bytes: number) {
  if (!Number.isFinite(bytes)) return "No limit"
  if (bytes < 1000) return `${bytes} B`
  if (bytes < 1e6) return `${(bytes / 1000).toFixed(1)} kB`
  if (bytes < 1e9) return `${(bytes / 1e6).toFixed(1)} MB`
  return `${(bytes / 1e9).toFixed(1)} GB`
}

/** For the log, once everything is connected. */
export function describeProtection({ path, encryption }: LinkStats) {
  const parts = [
    path && `packets go over ${describeCarrier(path.protocol)}`,
    encryption &&
      `encrypted with ${describeCipher(encryption.cipher)} (${describeVersion(encryption.version) ?? "DTLS"})`,
  ].filter(Boolean)
  return parts.length > 0 ? parts.join(", ") : undefined
}
