/** Someone in a room. They keep their id when they lose their connection. */
export type Peer = { id: string; name: string }

/** The first thing a browser says to the signaling server. */
export type Join = { type: "join"; room: string; peer: Peer }

/** The answer: everyone who was in the room before you. */
export type Welcome = { type: "welcome"; peers: Peer[] }
