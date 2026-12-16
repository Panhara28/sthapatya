import type { Packet, ProtocolSpec } from "./types";

/**
 * The devices a packet visits, in order. Explicit `via` hops win; otherwise traffic
 * between the client and a remote host goes through the home router when the scene has one.
 */
export function packetPath(spec: Pick<ProtocolSpec, "devices">, p: Packet): string[] {
  if (p.via?.length) return [p.from, ...p.via, p.to];
  const type = (id: string) => spec.devices.find((d) => d.id === id)?.type;
  const hasRouter = spec.devices.some((d) => d.id === "router");
  const leavesLan = p.from === "client" || p.to === "client";
  if (hasRouter && leavesLan && type(p.from) !== "router" && type(p.to) !== "router") return [p.from, "router", p.to];
  return [p.from, p.to];
}
