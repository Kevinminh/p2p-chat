import { expect, test } from "vitest"
import {
  describeBytes,
  describeCarrier,
  describeCipher,
  describeProtection,
  describeVersion,
} from "./describe-layers"

test("names a cipher by the part that encrypts", () => {
  expect(describeCipher("TLS_AES_128_GCM_SHA256")).toBe("AES-128-GCM")
  expect(describeCipher("TLS_CHACHA20_POLY1305_SHA256")).toBe(
    "CHACHA20-POLY1305"
  )
  expect(describeCipher("TLS_ECDHE_ECDSA_WITH_AES_256_CBC_SHA")).toBe(
    "AES-256-CBC"
  )
  expect(describeCipher("SOMETHING_NEW")).toBe("SOMETHING_NEW")
  expect(describeCipher()).toBeUndefined()
})

test("names the version of DTLS", () => {
  expect(describeVersion("FEFD")).toBe("DTLS 1.2")
  expect(describeVersion("fefc")).toBe("DTLS 1.3")
  expect(describeVersion("0001")).toBe("0001")
})

test("a browser can allow messages of any size", () => {
  expect(describeBytes(262_144)).toBe("262.1 kB")
  expect(describeBytes(1_073_741_823)).toBe("1.1 GB")
  expect(describeBytes(Infinity)).toBe("No limit")
})

test("only says what the browser told us", () => {
  const path = { local: "relay", remote: "host", protocol: "tls" }
  const encryption = { version: "FEFC", cipher: "TLS_AES_128_GCM_SHA256" }
  expect(describeCarrier("udp")).toBe("UDP")
  expect(describeProtection({ path, encryption })).toBe(
    "packets go over TLS (on TCP), encrypted with AES-128-GCM (DTLS 1.3)"
  )
  expect(describeProtection({ path })).toBe("packets go over TLS (on TCP)")
  expect(describeProtection({})).toBeUndefined()
})
