import { expect, test } from "vitest"
import { onPort443 } from "./firewall"

test("only TLS to a TURN server on port 443 gets through", () => {
  const login = { username: "user", credential: "password" }
  const servers = [
    { urls: "stun:stun.example.com:443" },
    {
      urls: [
        "turn:turn.example.com:3478?transport=udp",
        "turn:turn.example.com:443?transport=tcp",
        "turns:turn.example.com:5349?transport=tcp",
        "turns:turn.example.com:443?transport=tcp",
      ],
      ...login,
    },
  ]
  expect(onPort443(servers)).toEqual([
    { urls: ["turns:turn.example.com:443?transport=tcp"], ...login },
  ])
  expect(onPort443([servers[0]])).toEqual([])
})
