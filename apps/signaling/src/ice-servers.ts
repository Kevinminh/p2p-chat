import type { Log } from "./log.ts"

/** STUN tells a browser its own public address. It never sees a message. */
const STUN_ONLY: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }]

const API = "https://rtc.live.cloudflare.com/v1/turn/keys"
const VALID_SECONDS = 24 * 60 * 60
const REFRESH_MS = 60 * 60 * 1000
const TRY_AGAIN_MS = 60 * 1000

/**
 * The servers that help browsers find a path to each other. With a key for
 * Cloudflare, that includes TURN servers, which pass the encrypted traffic on when
 * two networks don't allow a direct path.
 *
 * Browsers never get the key. They get a password that works for a day. It is
 * renewed every hour, so nobody has to wait for Cloudflare when they join.
 */
export async function startIceServers(
  env: Record<string, string | undefined>,
  log: Log = console.log
): Promise<() => RTCIceServer[]> {
  const keyId = env.CLOUDFLARE_TURN_KEY_ID
  const token = env.CLOUDFLARE_TURN_API_TOKEN
  let iceServers = STUN_ONLY

  async function refresh() {
    let next = REFRESH_MS
    try {
      iceServers = await askCloudflare(keyId!, token!)
      log("[turn] new password, valid for a day")
    } catch (error) {
      log(`[turn] no new password, trying again soon: ${error}`)
      next = TRY_AGAIN_MS
    }
    setTimeout(refresh, next).unref()
  }

  if (keyId && token) await refresh()
  else log("[turn] no key, so only direct connections are possible")
  return () => iceServers
}

async function askCloudflare(keyId: string, token: string) {
  const url = `${API}/${keyId}/credentials/generate-ice-servers`
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ ttl: VALID_SECONDS }),
    signal: AbortSignal.timeout(5000),
  })
  if (!response.ok) throw new Error(`Cloudflare answered ${response.status}`)
  const body = (await response.json()) as { iceServers: RTCIceServer[] }
  return body.iceServers
}
