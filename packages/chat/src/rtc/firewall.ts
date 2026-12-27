/**
 * What a strict firewall lets through, for a demo: only TLS to port 443, which looks
 * like normal web traffic. A TURN server on that port is the only way out.
 */
export const onPort443 = (iceServers: RTCIceServer[]): RTCIceServer[] =>
  iceServers
    .map((server) => ({
      ...server,
      urls: [server.urls].flat().filter((url) => /^turns:.+:443\b/.test(url)),
    }))
    .filter((server) => server.urls.length > 0)
