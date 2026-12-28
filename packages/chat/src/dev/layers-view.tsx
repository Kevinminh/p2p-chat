import type { ReactNode } from "react"
import {
  describeBytes,
  describeCarrier,
  describeCipher,
  describeVersion,
} from "../rtc/describe-layers"
import type { LinkInfo } from "../rtc/inspect"
import { describeTraffic } from "./describe-link"
import { Facts } from "./facts"

/**
 * What a message goes through on its way out, from top to bottom. The bytes grow on the
 * way down, because every layer adds something of its own.
 */
export function LayersView({ link }: { link: LinkInfo }) {
  const { peer, path, packets, encryption, sctp, dtls, waitingBytes } = link
  const starter: Record<string, string | undefined> = {
    client: "You",
    server: peer.name,
  }

  return (
    <section className="mt-4">
      <h4 className="text-xs text-muted-foreground">
        Layers, from the chat down to the network
      </h4>
      <ol className="mt-2 divide-y rounded-md border">
        <Layer name="Data channel" does="Carries the events of the chat">
          <Facts
            facts={{
              State: link.channel,
              Sent: describeTraffic("event", link.messagesSent, link.bytesSent),
              Received: describeTraffic(
                "event",
                link.messagesReceived,
                link.bytesReceived
              ),
            }}
          />
        </Layer>
        <Layer
          name="SCTP"
          does="Splits long messages, sends lost parts again and keeps the order"
        >
          <Facts
            facts={{
              State: sctp?.state,
              "Largest message": sctp && describeBytes(sctp.maxMessageSize),
              "Waiting to be sent":
                waitingBytes === undefined
                  ? undefined
                  : describeBytes(waitingBytes),
            }}
          />
        </Layer>
        <Layer
          name="DTLS"
          does="Checks the key of the other browser, then encrypts everything"
        >
          <Facts
            facts={{
              State: dtls,
              Version: describeVersion(encryption?.version),
              Encryption: describeCipher(encryption?.cipher),
              "Handshake started by": starter[encryption?.role ?? ""],
            }}
          />
        </Layer>
        <Layer
          name={path ? describeCarrier(path.protocol) : "Network"}
          does={
            path?.protocol === "udp"
              ? "Carries the packets, but doesn't promise that they arrive"
              : "Carries the packets"
          }
        >
          <Facts
            facts={{
              Sent: describeTraffic(
                "packet",
                packets?.sent,
                packets?.bytesSent
              ),
              Received: describeTraffic(
                "packet",
                packets?.received,
                packets?.bytesReceived
              ),
            }}
          />
        </Layer>
      </ol>
    </section>
  )
}

type LayerProps = { name: string; does: string; children: ReactNode }

const Layer = ({ name, does, children }: LayerProps) => (
  <li aria-label={name} className="px-3 py-2.5">
    <p className="mb-2">
      <span className="font-medium">{name}</span>{" "}
      <span className="text-xs text-muted-foreground">{does}</span>
    </p>
    {children}
  </li>
)
