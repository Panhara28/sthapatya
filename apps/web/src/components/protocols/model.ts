import { packetPath, type Packet, type PacketKind, type ProtocolSpec } from "@atlas/content";

/** Animation timing at 1× speed. */
export const PACKET_MS = 1400;
const PAUSE_MS = 1300;
const HOLD_MS = 650;

export const KIND_COLOR: Record<PacketKind, string> = {
  dns: "var(--pk-dns)",
  tcp: "var(--pk-tcp)",
  request: "var(--pk-request)",
  response: "var(--pk-response)",
  encrypted: "var(--pk-encrypted)",
  error: "var(--pk-error)",
};
export const KINDS: PacketKind[] = ["dns", "tcp", "request", "response", "encrypted", "error"];

/** A captured packet as shown in the log. */
export interface LoggedPacket extends Packet {
  no: number;
  step: number;
  /** Virtual capture time in seconds. */
  time: number;
  path: string[];
  srcIp: string;
  dstIp: string;
}

/**
 * One slice of the timeline: a packet in flight, a "processing on host" pause
 * (steps without packets) or the short hold that ends every step.
 */
export interface Seg {
  step: number;
  type: "packet" | "pause" | "hold";
  dur: number;
  packet: LoggedPacket | null;
}

export interface Timeline {
  segs: Seg[];
  packets: LoggedPacket[];
  /** First segment of each step. */
  stepStart: number[];
  /** Hold segment (last) of each step. */
  stepEnd: number[];
}

export function buildTimeline(spec: ProtocolSpec): Timeline {
  const ip = new Map(spec.devices.map((d) => [d.id, d.ip]));
  const segs: Seg[] = [];
  const packets: LoggedPacket[] = [];
  const stepStart: number[] = [];
  const stepEnd: number[] = [];
  let clock = 0;
  spec.steps.forEach((s, step) => {
    stepStart.push(segs.length);
    if (!s.packets.length) {
      segs.push({ step, type: "pause", dur: PAUSE_MS, packet: null });
      clock += 0.0125;
    }
    for (const p of s.packets) {
      const path = packetPath(spec, p);
      const lp: LoggedPacket = {
        ...p, no: packets.length + 1, step, time: clock, path,
        srcIp: p.src ?? ip.get(p.from) ?? p.from, dstIp: p.dst ?? ip.get(p.to) ?? p.to,
      };
      packets.push(lp);
      segs.push({ step, type: "packet", dur: PACKET_MS, packet: lp });
      // Rough wire time: per-hop latency plus serialisation.
      clock += (path.length - 1) * 0.0061 + p.size * 0.0000081 + 0.0003;
    }
    stepEnd.push(segs.length);
    segs.push({ step, type: "hold", dur: HOLD_MS, packet: null });
  });
  return { segs, packets, stepStart, stepEnd };
}

export interface Pos {
  seg: number;
  /** Progress through the segment, 0–1. */
  t: number;
}

/** Packets visible in the log at a position: everything before it, plus the one being sent. */
export function loggedCount(tl: Timeline, pos: Pos): number {
  let n = 0;
  for (let i = 0; i < pos.seg; i++) if (tl.segs[i].packet) n++;
  if (tl.segs[pos.seg]?.packet && pos.t > 0) n++;
  return n;
}

export const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** Lost packets fly half-way over the first 60% of their slot, then sit there, dropped. */
export function flight(packet: Packet, t: number): { frac: number; dropped: boolean } {
  if (!packet.lost) return { frac: easeInOut(Math.min(1, t)), dropped: false };
  const k = Math.min(1, t / 0.6);
  return { frac: easeInOut(k) * 0.5, dropped: t >= 0.6 };
}

export const pad2 = (n: number) => String(n).padStart(2, "0");
