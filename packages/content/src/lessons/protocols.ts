/**
 * Module 13 · Internet Protocols — the Protocol Explorer lessons.
 *
 * Each protocol is authored packet-by-packet and compiled into an ordinary Lesson:
 * step label/caption carry the title and explanation (so search, thumbnails, progress
 * and translations work unchanged), and `lesson.protocol` carries the packet detail the
 * explorer UI animates.
 */
import { packetPath } from "../protocol";
import type {
  Difficulty, Flow, FlowKind, Lesson, Packet, PacketKind, ProtocolCategory, ProtocolDevice, ProtocolSpec, SceneComponent, Step,
} from "../types";

/* ───────────────────────── devices ───────────────────────── */

const DEVICES: Record<string, Omit<ProtocolDevice, "pos">> = {
  client: { id: "client", label: "Client", ip: "192.168.1.10", type: "client" },
  router: { id: "router", label: "Router", ip: "192.168.1.1", type: "router" },
  isp: { id: "isp", label: "ISP Router", ip: "100.64.0.1", type: "router" },
  dns: { id: "dns", label: "DNS Resolver", ip: "8.8.8.8", type: "dns" },
  root: { id: "root", label: "Root NS", ip: "198.41.0.4", type: "dns" },
  tld: { id: "tld", label: ".com TLD", ip: "192.5.6.30", type: "dns" },
  auth: { id: "auth", label: "Authoritative NS", ip: "199.43.135.53", type: "dns" },
  web: { id: "web", label: "Web Server", ip: "93.184.216.34", type: "server" },
  media: { id: "media", label: "Media Server", ip: "203.0.113.7", type: "server" },
  smtp: { id: "smtp", label: "SMTP Server", ip: "198.51.100.25", type: "server" },
  mx: { id: "mx", label: "Recipient MX", ip: "203.0.113.50", type: "server" },
  mail: { id: "mail", label: "Mail Server", ip: "198.51.100.30", type: "server" },
  ftp: { id: "ftp", label: "FTP Server", ip: "198.51.100.21", type: "server" },
  ssh: { id: "ssh", label: "SSH Host", ip: "198.51.100.22", type: "server" },
};

/** Screen-space layout (px around the origin) → isometric grid coordinates. */
const toGrid = (x: number, y: number): [number, number] => {
  const u = x / 56, v = y / 28;
  const r = (n: number) => Math.round(n * 100) / 100;
  return [r((u + v) / 2), r((v - u) / 2)];
};
type Layout = [id: string, x: number, y: number][];
const chain2 = (a: string, b: string): Layout => [[a, -210, 10], [b, 210, -10]];
const chain3 = (a: string, b: string, c: string): Layout => [[a, -270, 45], [b, 0, -40], [c, 270, 45]];
const chain4 = (a: string, b: string, c: string, d: string): Layout => [[a, -330, 50], [b, -110, -40], [c, 110, 50], [d, 330, -40]];

/* ───────────────────────── authoring helpers ───────────────────────── */

type Extra = Partial<Pick<Packet, "via" | "lost" | "src" | "dst">>;
const P = (from: string, to: string, kind: PacketKind, protocol: string, info: string, size: number, extra: Extra = {}): Packet =>
  ({ from, to, kind, protocol, info, size, ...extra });

interface StepDef {
  title: string;
  sub: string;
  body: string;
  fields: [string, string][];
  packets: Packet[];
}

interface ProtoDef {
  id: string;
  name: string;
  full: string;
  category: ProtocolCategory;
  port: string;
  layer: string;
  difficulty: Difficulty;
  minutes: number;
  hook: string;
  concepts: string[];
  layout: Layout;
  steps: StepDef[];
}

const FLOW_KIND: Record<PacketKind, FlowKind> = {
  dns: "request", tcp: "background", request: "request", response: "response", encrypted: "request", error: "error",
};

/** Compile a protocol definition into a regular Lesson (scene steps power thumbnails + search). */
function compile(def: ProtoDef): Lesson {
  const devices: ProtocolDevice[] = def.layout.map(([id, x, y]) => ({ ...DEVICES[id], pos: toGrid(x, y) }));
  const spec: ProtocolSpec = {
    name: def.name, fullName: def.full, category: def.category, port: def.port, layer: def.layer, devices,
    steps: def.steps.map((s) => ({ subtitle: s.sub, fields: s.fields, packets: s.packets })),
  };
  const steps: Step[] = def.steps.map((s) => {
    const active = new Set<string>();
    const flows = new Map<string, Flow>();
    for (const p of s.packets) {
      const path = packetPath(spec, p);
      path.forEach((d) => active.add(d));
      const kind: FlowKind = p.lost ? "error" : p.kind === "dns" && p.to === "client" ? "response" : FLOW_KIND[p.kind];
      for (let i = 0; i < path.length - 1; i++) {
        const key = `${path[i]}>${path[i + 1]}:${kind}`;
        if (!flows.has(key)) flows.set(key, { from: path[i], to: path[i + 1], kind, rate: 1 });
      }
    }
    const components: SceneComponent[] = devices.map((d) => ({
      id: d.id, type: d.type, pos: d.pos, label: d.label, state: active.has(d.id) ? "active" : "normal",
    }));
    return { label: s.title, caption: s.body, components, flows: [...flows.values()], metrics: {} };
  });
  // Thumbnail: the busiest step reads best at card size.
  const thumbStep = steps.reduce((best, s, i) => (s.flows.length > steps[best].flows.length ? i : best), 0);
  return {
    id: def.id, module: "protocols", title: def.name, hook: def.hook, difficulty: def.difficulty, minutes: def.minutes,
    concepts: def.concepts, status: "full", thumbStep, metrics: [], steps, protocol: spec,
  };
}

/* ───────────────────────── protocols ───────────────────────── */

const DEFS: ProtoDef[] = [
  {
    id: "http", name: "HTTP", full: "Hypertext Transfer Protocol", category: "application", port: "TCP 80", layer: "Application (L7)",
    difficulty: "Beginner", minutes: 6,
    hook: "What actually crosses the wire when you open a web page: DNS, a TCP handshake, then a text request and response.",
    concepts: ["HTTP/1.1", "GET", "status codes", "keep-alive", "port 80"],
    layout: chain4("client", "router", "dns", "web"),
    steps: [
      { title: "Client Request", sub: "Browser prepares the request",
        body: "You type http://www.example.com and press Enter. The browser splits the URL into scheme, host and path and prepares a GET request. Packets are addressed to IP addresses, not names, so it first needs the server’s IP.",
        fields: [["URL", "http://www.example.com/"], ["Method", "GET"], ["Default port", "80 (http)"]], packets: [] },
      { title: "DNS Resolution", sub: "Finds the server’s IP address",
        body: "The OS asks its DNS resolver “what is the A record for www.example.com?” over UDP port 53. The resolver answers with the IP address, which the OS caches for the record’s TTL.",
        fields: [["Query", "A www.example.com"], ["Transport", "UDP 53"], ["Answer", "93.184.216.34"]],
        packets: [P("client", "dns", "dns", "DNS", "Standard query 0x1a2b A www.example.com", 74),
                  P("dns", "client", "dns", "DNS", "Standard query response 0x1a2b A 93.184.216.34", 90)] },
      { title: "TCP Connection", sub: "Establishes a reliable link",
        body: "Before any HTTP is sent, client and server open a TCP connection with the three-way handshake: SYN, SYN-ACK, ACK. It costs one round trip before the first byte of the request.",
        fields: [["Dst port", "80"], ["Handshake", "SYN · SYN-ACK · ACK"], ["Cost", "1 round trip"]],
        packets: [P("client", "web", "tcp", "TCP", "52344 → 80 [SYN] Seq=0 Win=64240 MSS=1460", 66),
                  P("web", "client", "tcp", "TCP", "80 → 52344 [SYN, ACK] Seq=0 Ack=1 Win=65535", 66),
                  P("client", "web", "tcp", "TCP", "52344 → 80 [ACK] Seq=1 Ack=1", 54)] },
      { title: "HTTP Exchange", sub: "Request and response messages",
        body: "The browser writes a plain-text request (method, path, Host and other headers) into the TCP stream. The server replies with a status line, headers and the HTML body. Anyone on the path can read it all, since plain HTTP is not encrypted.",
        fields: [["Request", "GET / HTTP/1.1"], ["Host", "www.example.com"], ["Status", "200 OK · text/html"]],
        packets: [P("client", "web", "request", "HTTP", "GET / HTTP/1.1", 412),
                  P("web", "client", "response", "HTTP", "HTTP/1.1 200 OK (text/html)", 1256)] },
      { title: "Page Rendering", sub: "Browser displays the content",
        body: "The browser parses the HTML into the DOM and discovers the stylesheet. It requests /style.css over the same connection (HTTP/1.1 keep-alive, so no new handshake), then lays out and paints the page.",
        fields: [["Subresource", "/style.css"], ["Connection", "keep-alive (reused)"], ["Result", "Page painted"]],
        packets: [P("client", "web", "request", "HTTP", "GET /style.css HTTP/1.1", 398),
                  P("web", "client", "response", "HTTP", "HTTP/1.1 200 OK (text/css)", 2048)] },
    ],
  },
  {
    id: "https", name: "HTTPS", full: "HTTP Secure", category: "security", port: "TCP 443", layer: "Application (L7) over TLS",
    difficulty: "Intermediate", minutes: 7,
    hook: "The same HTTP request, wrapped in a TLS 1.3 handshake that proves the server’s identity and encrypts every byte.",
    concepts: ["TLS 1.3", "SNI", "certificates", "certificate authority", "port 443"],
    layout: chain4("client", "router", "dns", "web"),
    steps: [
      { title: "DNS Lookup", sub: "Resolve the hostname",
        body: "Just like plain HTTP, the browser first resolves www.example.com to an IP address through its DNS resolver. Classic DNS is unencrypted, so this lookup is visible on the network.",
        fields: [["Query", "A www.example.com"], ["Answer", "93.184.216.34"]],
        packets: [P("client", "dns", "dns", "DNS", "Standard query 0x3c4d A www.example.com", 74),
                  P("dns", "client", "dns", "DNS", "Standard query response 0x3c4d A 93.184.216.34", 90)] },
      { title: "TCP Handshake", sub: "Connect to port 443",
        body: "A normal TCP three-way handshake, but to port 443, where the server expects TLS. Nothing secret has been sent yet.",
        fields: [["Dst port", "443"], ["Handshake", "SYN · SYN-ACK · ACK"]],
        packets: [P("client", "web", "tcp", "TCP", "52345 → 443 [SYN] Seq=0", 66),
                  P("web", "client", "tcp", "TCP", "443 → 52345 [SYN, ACK] Seq=0 Ack=1", 66),
                  P("client", "web", "tcp", "TCP", "52345 → 443 [ACK] Seq=1 Ack=1", 54)] },
      { title: "TLS 1.3 Handshake", sub: "Agree on keys in one round trip",
        body: "The ClientHello carries the supported ciphers, the server name (SNI) and an X25519 key share. The server answers with its key share, then — already encrypted — its certificate, a signature and Finished. Both sides derive the same session keys without ever sending them.",
        fields: [["Version", "TLS 1.3"], ["Key exchange", "ECDHE (X25519)"], ["SNI", "www.example.com"]],
        packets: [P("client", "web", "encrypted", "TLSv1.3", "Client Hello (SNI=www.example.com, key_share x25519)", 517),
                  P("web", "client", "encrypted", "TLSv1.3", "Server Hello, {Encrypted Extensions, Certificate, CertificateVerify, Finished}", 2890),
                  P("client", "web", "encrypted", "TLSv1.3", "{Finished}", 80)] },
      { title: "Certificate Check", sub: "Is this really example.com?",
        body: "Before sending its Finished, the browser checked the certificate: it must chain to a trusted root CA, be within its validity dates and list www.example.com in its Subject Alternative Names. The CertificateVerify signature proves the server holds the matching private key; any failure shows a warning page instead.",
        fields: [["Chain", "leaf → intermediate → root CA"], ["Hostname", "matches SAN"], ["Validity", "not expired"]], packets: [] },
      { title: "Encrypted Application Data", sub: "Request and response, encrypted",
        body: "The same GET and 200 OK as plain HTTP, but every byte is encrypted and authenticated with AES-GCM. An eavesdropper sees only IP addresses, sizes, timing and the SNI, labelled “Application Data”.",
        fields: [["Cipher", "TLS_AES_128_GCM_SHA256"], ["Visible on wire", "IPs · sizes · SNI"]],
        packets: [P("client", "web", "encrypted", "TLSv1.3", "Application Data (encrypted GET /)", 430),
                  P("web", "client", "encrypted", "TLSv1.3", "Application Data (encrypted 200 OK)", 1290)] },
    ],
  },
  {
    id: "tcp", name: "TCP", full: "Transmission Control Protocol", category: "core", port: "Any (per application)", layer: "Transport (L4)",
    difficulty: "Beginner", minutes: 6,
    hook: "How TCP turns an unreliable network into a reliable, ordered byte stream: handshake, ACKs, retransmission and teardown.",
    concepts: ["three-way handshake", "SYN", "ACK", "retransmission", "receive window", "FIN", "TIME_WAIT"],
    layout: chain3("client", "router", "web"),
    steps: [
      { title: "SYN", sub: "Client asks to connect",
        body: "The client picks a random initial sequence number and sends a segment with the SYN flag set, also advertising its window and maximum segment size. Wireshark shows sequence numbers relative to that random start, so it reads Seq=0.",
        fields: [["Flags", "SYN"], ["Seq", "x (random ISN)"], ["State", "SYN_SENT"]],
        packets: [P("client", "web", "tcp", "TCP", "52344 → 80 [SYN] Seq=0 Win=64240 Len=0 MSS=1460", 66)] },
      { title: "SYN-ACK", sub: "Server agrees",
        body: "The server acknowledges the client’s number plus one and sends its own random sequence number in the same segment.",
        fields: [["Flags", "SYN, ACK"], ["Seq / Ack", "y / x+1"], ["State", "SYN_RECEIVED"]],
        packets: [P("web", "client", "tcp", "TCP", "80 → 52344 [SYN, ACK] Seq=0 Ack=1 Win=65535 MSS=1460", 66)] },
      { title: "ACK", sub: "Connection established",
        body: "The client acknowledges y+1. Both sides now know each other’s sequence numbers, so the connection is ESTABLISHED and data can flow in both directions.",
        fields: [["Flags", "ACK"], ["Seq / Ack", "x+1 / y+1"], ["State", "ESTABLISHED"]],
        packets: [P("client", "web", "tcp", "TCP", "52344 → 80 [ACK] Seq=1 Ack=1 Win=64240", 54)] },
      { title: "Data & ACKs", sub: "Reliable, ordered delivery",
        body: "Every byte is numbered and the receiver ACKs the next byte it expects. Here the server’s first data segment is dropped; no ACK arrives before the retransmission timeout, so TCP sends it again. The advertised window caps how many unacknowledged bytes may be in flight.",
        fields: [["Reliability", "ACK + retransmit"], ["Flow control", "receive window (Win=)"], ["Lost segment", "Seq=1 Len=1460"]],
        packets: [P("client", "web", "request", "TCP", "52344 → 80 [PSH, ACK] Seq=1 Ack=1 Len=512", 566),
                  P("web", "client", "tcp", "TCP", "80 → 52344 [ACK] Seq=1 Ack=513", 54),
                  P("web", "client", "error", "TCP", "80 → 52344 [PSH, ACK] Seq=1 Ack=513 Len=1460", 1514, { lost: true }),
                  P("web", "client", "response", "TCP", "[TCP Retransmission] 80 → 52344 Seq=1 Len=1460", 1514),
                  P("client", "web", "tcp", "TCP", "52344 → 80 [ACK] Seq=513 Ack=1461", 54)] },
      { title: "Teardown", sub: "FIN / ACK in both directions",
        body: "Each side closes its half independently: FIN, ACK, then FIN, ACK the other way. The side that closed first waits in TIME_WAIT for twice the maximum segment lifetime so stray packets can’t confuse a new connection.",
        fields: [["Flags", "FIN · ACK × 2"], ["Closer state", "TIME_WAIT (2×MSL)"], ["Final", "CLOSED"]],
        packets: [P("client", "web", "tcp", "TCP", "52344 → 80 [FIN, ACK] Seq=513 Ack=1461", 54),
                  P("web", "client", "tcp", "TCP", "80 → 52344 [ACK] Seq=1461 Ack=514", 54),
                  P("web", "client", "tcp", "TCP", "80 → 52344 [FIN, ACK] Seq=1461 Ack=514", 54),
                  P("client", "web", "tcp", "TCP", "52344 → 80 [ACK] Seq=514 Ack=1462", 54)] },
    ],
  },
  {
    id: "udp", name: "UDP", full: "User Datagram Protocol", category: "core", port: "Any (per application)", layer: "Transport (L4)",
    difficulty: "Beginner", minutes: 5,
    hook: "No handshake, no ACKs, no retransmission: why games, voice and video choose UDP and handle loss themselves.",
    concepts: ["datagram", "connectionless", "packet loss", "QUIC", "HTTP/3"],
    layout: chain3("client", "router", "media"),
    steps: [
      { title: "No Handshake", sub: "The first packet carries data",
        body: "UDP has no connection setup: the very first datagram already carries application data. Its header is just 8 bytes (ports, length, checksum), which is why latency-sensitive apps like it.",
        fields: [["Setup cost", "0 round trips"], ["Header", "8 bytes"], ["Dst port", "4000"]],
        packets: [P("client", "media", "request", "UDP", "50000 → 4000 Len=32 (join stream)", 74)] },
      { title: "Stream Datagrams", sub: "Fire and forget",
        body: "The server pushes video frames as independent datagrams at its own pace. There are no ACKs and no ordering guarantees; each datagram stands alone.",
        fields: [["Ordering", "not guaranteed"], ["ACKs", "none"], ["Payload", "1200 bytes"]],
        packets: [P("media", "client", "response", "UDP", "4000 → 50000 Len=1200 frame #1", 1242),
                  P("media", "client", "response", "UDP", "4000 → 50000 Len=1200 frame #2", 1242)] },
      { title: "Packet Loss", sub: "Lost datagrams stay lost",
        body: "Frame #3 is dropped on a congested link. UDP neither notices nor retransmits it; frame #4 simply arrives next.",
        fields: [["Lost", "frame #3"], ["Retransmit", "never (by UDP)"]],
        packets: [P("media", "client", "error", "UDP", "4000 → 50000 Len=1200 frame #3", 1242, { lost: true }),
                  P("media", "client", "response", "UDP", "4000 → 50000 Len=1200 frame #4", 1242)] },
      { title: "App-level Recovery", sub: "Reliability is the app’s job",
        body: "The player hides the gap or asks for just what it needs, such as a fresh keyframe, in its own protocol. QUIC (the transport under HTTP/3) goes further and builds ACKs, retransmission and encryption on top of UDP.",
        fields: [["Recovery", "conceal / NACK / keyframe"], ["Built on UDP", "QUIC · RTP · DNS · games"]],
        packets: [P("client", "media", "request", "UDP", "50000 → 4000 Len=16 (NACK frame #3 → send keyframe)", 58)] },
    ],
  },
  {
    id: "ip", name: "IP", full: "Internet Protocol", category: "core", port: "No ports (L3)", layer: "Network (L3)",
    difficulty: "Intermediate", minutes: 6,
    hook: "Addresses, TTL, NAT and hop-by-hop routing: how a packet finds its way across networks it knows nothing about.",
    concepts: ["IPv4", "TTL", "default gateway", "NAT", "longest-prefix match", "routing"],
    layout: chain4("client", "router", "isp", "web"),
    steps: [
      { title: "Encapsulation", sub: "Wrap data in an IP header",
        body: "The OS wraps the TCP segment in an IPv4 header with the source and destination addresses, the protocol number and a TTL of 64. The TTL is a hop limit, so a packet caught in a routing loop eventually dies.",
        fields: [["Src", "192.168.1.10"], ["Dst", "93.184.216.34"], ["TTL", "64"], ["Protocol", "6 (TCP)"]], packets: [] },
      { title: "Default Gateway + NAT", sub: "Not on my subnet, so send to the router",
        body: "93.184.216.34 isn’t inside 192.168.1.0/24, so the host sends the packet to its default gateway. The home router performs NAT: it replaces the private source address with its public one, 203.0.113.9, and remembers the mapping.",
        fields: [["Subnet", "192.168.1.0/24"], ["Gateway", "192.168.1.1"], ["NAT", "192.168.1.10 → 203.0.113.9"]],
        packets: [P("client", "router", "request", "IPv4", "192.168.1.10 → 93.184.216.34 TTL=64 proto=TCP", 60)] },
      { title: "Routing Hops", sub: "Each router picks the next hop",
        body: "Each router looks up the destination in its routing table, picks the longest matching prefix and forwards the packet. Every hop decrements the TTL by one.",
        fields: [["Lookup", "longest-prefix match"], ["TTL", "64 → 63 → 62"], ["Src after NAT", "203.0.113.9"]],
        packets: [P("router", "isp", "request", "IPv4", "203.0.113.9 → 93.184.216.34 TTL=63", 60, { src: "203.0.113.9" }),
                  P("isp", "web", "request", "IPv4", "203.0.113.9 → 93.184.216.34 TTL=62", 60, { src: "203.0.113.9" })] },
      { title: "Reply and un-NAT", sub: "Back to the private address",
        body: "The server replies to the public address 203.0.113.9. The home router finds the mapping in its NAT table and rewrites the destination back to 192.168.1.10. IP itself is best-effort and stateless, so the return path may differ from the outbound one.",
        fields: [["Reply dst", "203.0.113.9"], ["un-NAT", "→ 192.168.1.10"], ["Delivery", "best effort"]],
        packets: [P("web", "isp", "response", "IPv4", "93.184.216.34 → 203.0.113.9 TTL=64", 60, { dst: "203.0.113.9" }),
                  P("isp", "router", "response", "IPv4", "93.184.216.34 → 203.0.113.9 TTL=63", 60, { dst: "203.0.113.9" }),
                  P("router", "client", "response", "IPv4", "93.184.216.34 → 192.168.1.10 TTL=62 (un-NAT)", 60)] },
    ],
  },
  {
    id: "dns", name: "DNS", full: "Domain Name System", category: "application", port: "UDP/TCP 53", layer: "Application (L7)",
    difficulty: "Beginner", minutes: 6,
    hook: "Follow one lookup from your laptop through the root, the .com TLD and the authoritative server, then watch it get cached.",
    concepts: ["recursive resolver", "root servers", "TLD", "authoritative server", "A record", "TTL", "caching"],
    layout: [["client", -330, 30], ["dns", -90, 30], ["root", 200, -95], ["tld", 300, 30], ["auth", 200, 155]],
    steps: [
      { title: "Cache Check", sub: "Browser → OS → resolver",
        body: "The browser and the operating system check their caches for www.example.com first. Nothing is cached, so the OS stub resolver will ask the configured recursive resolver.",
        fields: [["Browser cache", "miss"], ["OS cache", "miss"], ["Resolver", "8.8.8.8"]], packets: [] },
      { title: "Recursive Query", sub: "Ask the resolver to do the work",
        body: "The client sends one query with the “recursion desired” flag set and waits for a final answer. The resolver does all the remaining legwork.",
        fields: [["Type", "A"], ["Flags", "RD (recursion desired)"], ["Transport", "UDP 53"]],
        packets: [P("client", "dns", "dns", "DNS", "Standard query 0x5e6f A www.example.com", 74)] },
      { title: "Root Referral", sub: "Who handles .com?",
        body: "With an empty cache the resolver asks a root server. Root servers don’t know the answer; they refer it to the name servers for the .com top-level domain.",
        fields: [["Asked", "a.root-servers.net"], ["Answer", "referral → com. NS"]],
        packets: [P("dns", "root", "dns", "DNS", "Standard query A www.example.com", 74),
                  P("root", "dns", "dns", "DNS", "Referral: com. NS a.gtld-servers.net", 520)] },
      { title: "TLD Referral", sub: "Who handles example.com?",
        body: "The resolver asks a .com TLD server, which refers it to the authoritative name servers for example.com.",
        fields: [["Asked", "a.gtld-servers.net"], ["Answer", "referral → example.com. NS"]],
        packets: [P("dns", "tld", "dns", "DNS", "Standard query A www.example.com", 74),
                  P("tld", "dns", "dns", "DNS", "Referral: example.com. NS a.iana-servers.net", 260)] },
      { title: "Authoritative Answer", sub: "The real record",
        body: "The authoritative server holds the zone, so it answers with the A record and the AA (authoritative answer) flag. The TTL says how long anyone may cache it.",
        fields: [["Record", "A 93.184.216.34"], ["Flags", "AA"], ["TTL", "3600 s"]],
        packets: [P("dns", "auth", "dns", "DNS", "Standard query A www.example.com", 74),
                  P("auth", "dns", "dns", "DNS", "Standard query response A 93.184.216.34 TTL=3600 (AA)", 90)] },
      { title: "Answer and Cache", sub: "Client gets the IP",
        body: "The resolver caches the record and returns it to the client, which caches it too. Any lookup within the next hour is answered from cache without touching the root or TLD servers.",
        fields: [["Answer", "93.184.216.34"], ["Cached for", "TTL 3600 s"]],
        packets: [P("dns", "client", "dns", "DNS", "Standard query response 0x5e6f A 93.184.216.34", 90)] },
    ],
  },
  {
    id: "dhcp", name: "DHCP", full: "Dynamic Host Configuration Protocol", category: "application", port: "UDP 67/68", layer: "Application (L7)",
    difficulty: "Beginner", minutes: 5,
    hook: "A device joins Wi-Fi with no address at all. Four broadcasts later — DORA — it has an IP, a gateway and DNS.",
    concepts: ["DORA", "broadcast", "lease", "default gateway", "T1 renewal"],
    layout: chain2("client", "router"),
    steps: [
      { title: "Discover", sub: "Is there a DHCP server here?",
        body: "A new device has no IP address yet, so it broadcasts a Discover from 0.0.0.0 port 68 to 255.255.255.255 port 67. Every device on the local network receives it.",
        fields: [["Src", "0.0.0.0:68"], ["Dst", "255.255.255.255:67"], ["Client MAC", "a4:5e:60:12:34:56"]],
        packets: [P("client", "router", "request", "DHCP", "DHCP Discover - Transaction ID 0x3903f326", 342, { src: "0.0.0.0", dst: "255.255.255.255" })] },
      { title: "Offer", sub: "Server proposes an address",
        body: "The DHCP server, here built into the home router, offers a free address from its pool together with the subnet mask, gateway, DNS server and lease time.",
        fields: [["Offered IP", "192.168.1.10"], ["Mask", "255.255.255.0"], ["Lease", "86400 s (24 h)"]],
        packets: [P("router", "client", "response", "DHCP", "DHCP Offer 192.168.1.10 - Transaction ID 0x3903f326", 342, { dst: "255.255.255.255" })] },
      { title: "Request", sub: "I’ll take that one",
        body: "The client broadcasts a Request naming the offered address and the chosen server. Broadcasting it tells any other DHCP servers that their offers were declined.",
        fields: [["Requested IP", "192.168.1.10"], ["Server ID", "192.168.1.1"], ["Src", "still 0.0.0.0"]],
        packets: [P("client", "router", "request", "DHCP", "DHCP Request 192.168.1.10 - Transaction ID 0x3903f326", 342, { src: "0.0.0.0", dst: "255.255.255.255" })] },
      { title: "ACK", sub: "Lease confirmed",
        body: "The server confirms the lease. The client configures 192.168.1.10/24 with gateway 192.168.1.1 and DNS 8.8.8.8, and will try to renew at T1, half-way through the lease.",
        fields: [["Gateway", "192.168.1.1"], ["DNS", "8.8.8.8"], ["Lease", "24 h"], ["Renew at", "T1 = 12 h (50%)"]],
        packets: [P("router", "client", "response", "DHCP", "DHCP ACK 192.168.1.10 - Transaction ID 0x3903f326", 342)] },
    ],
  },
  {
    id: "icmp", name: "ICMP", full: "Internet Control Message Protocol", category: "core", port: "No ports (IP proto 1)", layer: "Network (L3)",
    difficulty: "Intermediate", minutes: 5,
    hook: "The network’s error and diagnostics channel: how ping measures round trips and traceroute maps every hop.",
    concepts: ["ping", "echo request", "traceroute", "TTL", "Time Exceeded"],
    layout: chain4("client", "router", "isp", "web"),
    steps: [
      { title: "Echo Request", sub: "ping 93.184.216.34",
        body: "ping sends an ICMP Echo Request (type 8). ICMP rides directly inside IP, so there are no ports, only a type, a code, an identifier and a sequence number.",
        fields: [["Type", "8 (Echo Request)"], ["Ports", "none"], ["TTL", "64"]],
        packets: [P("client", "web", "request", "ICMP", "Echo (ping) request id=0x0001 seq=1 ttl=64", 98, { via: ["router", "isp"] })] },
      { title: "Echo Reply", sub: "The host is alive",
        body: "The target answers with an Echo Reply (type 0) carrying the same identifier and sequence number. ping reports the round-trip time.",
        fields: [["Type", "0 (Echo Reply)"], ["RTT", "≈ 24 ms"]],
        packets: [P("web", "client", "response", "ICMP", "Echo (ping) reply id=0x0001 seq=1 ttl=56", 98, { via: ["isp", "router"] })] },
      { title: "Traceroute TTL=1", sub: "The probe expires at the router",
        body: "traceroute sends a probe with TTL=1 (Windows tracert uses ICMP echo; Linux traceroute -I does the same). The first router decrements the TTL to 0, drops the packet and returns Time Exceeded, revealing its address.",
        fields: [["Probe TTL", "1"], ["Reply", "Type 11 Time Exceeded"], ["Hop 1", "192.168.1.1"]],
        packets: [P("client", "router", "request", "ICMP", "Echo (ping) request seq=2 ttl=1", 98),
                  P("router", "client", "error", "ICMP", "Time-to-live exceeded (from 192.168.1.1)", 70)] },
      { title: "Traceroute TTL=2", sub: "Now it expires at the ISP",
        body: "The next probe gets one more hop before its TTL runs out, so the ISP router sends the Time Exceeded. Repeating this with TTL 3, 4, … maps the path one router at a time.",
        fields: [["Probe TTL", "2"], ["Hop 2", "100.64.0.1"]],
        packets: [P("client", "isp", "request", "ICMP", "Echo (ping) request seq=3 ttl=2", 98, { via: ["router"] }),
                  P("isp", "client", "error", "ICMP", "Time-to-live exceeded (from 100.64.0.1)", 70, { via: ["router"] })] },
      { title: "Destination Reached", sub: "Path mapped",
        body: "With TTL=3 the probe reaches the server itself, which answers with an Echo Reply instead of Time Exceeded. traceroute stops: the full path is known.",
        fields: [["Probe TTL", "3"], ["Hops", "3"], ["Hop 3", "93.184.216.34"]],
        packets: [P("client", "web", "request", "ICMP", "Echo (ping) request seq=4 ttl=3", 98, { via: ["router", "isp"] }),
                  P("web", "client", "response", "ICMP", "Echo (ping) reply seq=4 (destination reached)", 98, { via: ["isp", "router"] })] },
    ],
  },
  {
    id: "smtp", name: "SMTP", full: "Simple Mail Transfer Protocol", category: "application", port: "TCP 587 / 25", layer: "Application (L7)",
    difficulty: "Intermediate", minutes: 7,
    hook: "Sending an email is a conversation of three-digit codes: greet, encrypt, authenticate, envelope, data, relay.",
    concepts: ["EHLO", "STARTTLS", "AUTH", "envelope", "MX record", "relay", "reply codes"],
    layout: chain3("client", "smtp", "mx"),
    steps: [
      { title: "Greeting", sub: "220 · EHLO · 250",
        body: "The mail app connects to its provider’s submission port 587. The server greets with 220; the client introduces itself with EHLO and the server lists its extensions in 250 lines.",
        fields: [["Port", "587 (submission)"], ["Codes", "220 · 250"], ["Extensions", "STARTTLS, AUTH, SIZE"]],
        packets: [P("smtp", "client", "response", "SMTP", "S: 220 smtp.example.com ESMTP ready", 92),
                  P("client", "smtp", "request", "SMTP", "C: EHLO laptop.local", 74),
                  P("smtp", "client", "response", "SMTP", "S: 250-smtp.example.com 250-STARTTLS 250 AUTH PLAIN LOGIN", 140)] },
      { title: "STARTTLS + AUTH", sub: "Encrypt first, then log in",
        body: "STARTTLS upgrades the same connection to TLS before any password is sent. The client then repeats EHLO and logs in with AUTH. From here on everything is encrypted; later steps show the decrypted commands so you can follow along.",
        fields: [["Upgrade", "STARTTLS → 220 Ready"], ["Auth", "AUTH PLAIN (inside TLS)"], ["Result", "235 Authenticated"]],
        packets: [P("client", "smtp", "request", "SMTP", "C: STARTTLS", 66),
                  P("smtp", "client", "response", "SMTP", "S: 220 2.0.0 Ready to start TLS", 80),
                  P("client", "smtp", "encrypted", "TLSv1.3", "TLS handshake, then C: EHLO + AUTH PLAIN ••••••", 610),
                  P("smtp", "client", "encrypted", "TLSv1.3", "S: 235 2.7.0 Authentication successful", 90)] },
      { title: "MAIL FROM / RCPT TO", sub: "The envelope",
        body: "MAIL FROM and RCPT TO form the envelope, the addresses servers actually route on. They are separate from the From: and To: headers you see in the message.",
        fields: [["MAIL FROM", "<you@example.com>"], ["RCPT TO", "<friend@other.org>"], ["Reply", "250 OK"]],
        packets: [P("client", "smtp", "request", "SMTP", "C: MAIL FROM:<you@example.com>", 88),
                  P("smtp", "client", "response", "SMTP", "S: 250 2.1.0 OK", 60),
                  P("client", "smtp", "request", "SMTP", "C: RCPT TO:<friend@other.org>", 88),
                  P("smtp", "client", "response", "SMTP", "S: 250 2.1.5 OK", 60)] },
      { title: "DATA", sub: "Send the message",
        body: "After DATA the server replies 354, and the client streams the headers and body. A line containing only “.” ends the message, and the server accepts it into its queue with 250.",
        fields: [["Start", "DATA → 354"], ["Terminator", "<CRLF>.<CRLF>"], ["Result", "250 queued"]],
        packets: [P("client", "smtp", "request", "SMTP", "C: DATA", 60),
                  P("smtp", "client", "response", "SMTP", "S: 354 End data with <CR><LF>.<CR><LF>", 90),
                  P("client", "smtp", "request", "SMTP", "C: From: … Subject: Hi … <CRLF>.<CRLF>", 1800),
                  P("smtp", "client", "response", "SMTP", "S: 250 2.0.0 OK queued as 7A1F3", 70)] },
      { title: "Relay to MX", sub: "Server-to-server on port 25",
        body: "Your provider looks up the MX record for other.org and connects to that mail exchanger on port 25. It repeats the same dialogue: EHLO, STARTTLS, MAIL FROM, RCPT TO and DATA.",
        fields: [["Lookup", "MX other.org"], ["Port", "25 (relay)"], ["Result", "250 delivered"]],
        packets: [P("smtp", "mx", "request", "SMTP", "EHLO · MAIL FROM · RCPT TO · DATA (port 25)", 1900),
                  P("mx", "smtp", "response", "SMTP", "250 2.0.0 OK delivered to mailbox", 70)] },
      { title: "QUIT", sub: "Close the session",
        body: "The client ends its session with QUIT and the server answers 221 before closing the connection. The recipient will later read the message with IMAP or POP3.",
        fields: [["Command", "QUIT"], ["Reply", "221 Bye"]],
        packets: [P("client", "smtp", "request", "SMTP", "C: QUIT", 60),
                  P("smtp", "client", "response", "SMTP", "S: 221 2.0.0 Bye", 60)] },
    ],
  },
  {
    id: "pop3", name: "POP3", full: "Post Office Protocol v3", category: "application", port: "TCP 995 (TLS)", layer: "Application (L7)",
    difficulty: "Beginner", minutes: 5,
    hook: "The download-and-delete model of email: fetch everything to one device, then clear the server.",
    concepts: ["+OK / -ERR", "USER / PASS", "RETR", "DELE", "download and delete"],
    layout: chain2("client", "mail"),
    steps: [
      { title: "Greeting", sub: "+OK on port 995",
        body: "The client connects to port 995, where TLS is negotiated immediately (POP3S). The server greets with +OK. Every POP3 reply starts with +OK or -ERR.",
        fields: [["Port", "995 (POP3 over TLS)"], ["Replies", "+OK / -ERR"]],
        packets: [P("mail", "client", "response", "POP3", "S: +OK POP3 server ready", 80)] },
      { title: "USER / PASS", sub: "Log in",
        body: "Simple username and password commands. They are only safe because the whole connection is encrypted with TLS.",
        fields: [["Commands", "USER, PASS"], ["Protected by", "TLS"]],
        packets: [P("client", "mail", "request", "POP3", "C: USER you", 66),
                  P("mail", "client", "response", "POP3", "S: +OK", 60),
                  P("client", "mail", "encrypted", "POP3", "C: PASS ••••••", 66),
                  P("mail", "client", "response", "POP3", "S: +OK maildrop locked and ready", 70)] },
      { title: "STAT / LIST", sub: "What’s waiting?",
        body: "STAT returns the number of messages and their total size; LIST gives the size of each message.",
        fields: [["Messages", "2"], ["Total", "4210 octets"]],
        packets: [P("client", "mail", "request", "POP3", "C: STAT", 60),
                  P("mail", "client", "response", "POP3", "S: +OK 2 4210", 64),
                  P("client", "mail", "request", "POP3", "C: LIST", 60),
                  P("mail", "client", "response", "POP3", "S: +OK 1 2105 · 2 2105 · .", 80)] },
      { title: "RETR", sub: "Download the message",
        body: "RETR 1 downloads the complete message, headers and body, to the device. The multi-line reply ends with a line containing only “.”.",
        fields: [["Command", "RETR 1"], ["Size", "2105 octets"]],
        packets: [P("client", "mail", "request", "POP3", "C: RETR 1", 60),
                  P("mail", "client", "response", "POP3", "S: +OK 2105 octets … .", 2165)] },
      { title: "DELE + QUIT", sub: "Download-and-delete model",
        body: "DELE only marks the message; the server really deletes it when the client sends QUIT. The mail now lives on this one device, which is the key difference from IMAP.",
        fields: [["Model", "download & delete"], ["Deleted at", "QUIT (UPDATE state)"], ["Multi-device", "poor"]],
        packets: [P("client", "mail", "request", "POP3", "C: DELE 1", 60),
                  P("mail", "client", "response", "POP3", "S: +OK message 1 deleted", 70),
                  P("client", "mail", "request", "POP3", "C: QUIT", 60),
                  P("mail", "client", "response", "POP3", "S: +OK bye (1 message removed)", 72)] },
    ],
  },
  {
    id: "imap", name: "IMAP", full: "Internet Message Access Protocol", category: "application", port: "TCP 993 (TLS)", layer: "Application (L7)",
    difficulty: "Intermediate", minutes: 6,
    hook: "Mail that stays on the server: folders, flags and push, so your phone and laptop always agree.",
    concepts: ["tagged commands", "SELECT", "FETCH", "flags", "\\Seen", "IDLE"],
    layout: chain2("client", "mail"),
    steps: [
      { title: "Greeting", sub: "* OK on port 993",
        body: "The client connects to port 993 (IMAP over TLS). The untagged “* OK” greeting says the server is ready. Client commands carry tags like A1 and A2 so replies can be matched to them.",
        fields: [["Port", "993 (IMAPS)"], ["Tags", "A1, A2, …"]],
        packets: [P("mail", "client", "response", "IMAP", "* OK [CAPABILITY IMAP4rev1 IDLE] ready", 96)] },
      { title: "LOGIN", sub: "Authenticate",
        body: "The client logs in inside the encrypted connection, and the server completes the tagged command with A1 OK.",
        fields: [["Command", "A1 LOGIN"], ["Protected by", "TLS"]],
        packets: [P("client", "mail", "encrypted", "IMAP", "A1 LOGIN you ••••••", 80),
                  P("mail", "client", "response", "IMAP", "A1 OK LOGIN completed", 70)] },
      { title: "SELECT INBOX", sub: "Open a folder",
        body: "Mail stays on the server, organised in folders. SELECT opens one, reports how many messages exist and grants read-write access.",
        fields: [["Folder", "INBOX"], ["Messages", "12 EXISTS"]],
        packets: [P("client", "mail", "request", "IMAP", "A2 SELECT INBOX", 66),
                  P("mail", "client", "response", "IMAP", "* 12 EXISTS · A2 OK [READ-WRITE] SELECT completed", 180)] },
      { title: "FETCH", sub: "Read a message",
        body: "FETCH can pull only headers for the message list, or the full body when you open a message. BODY.PEEK[] reads it without changing any flags, and nothing is deleted.",
        fields: [["Command", "A3 FETCH 12 BODY.PEEK[]"], ["Server copy", "kept"]],
        packets: [P("client", "mail", "request", "IMAP", "A3 FETCH 12 BODY.PEEK[]", 70),
                  P("mail", "client", "response", "IMAP", "* 12 FETCH (BODY[] {2105} …) · A3 OK", 2200)] },
      { title: "STORE \\Seen", sub: "Server-side sync",
        body: "Marking the message read sets the \\Seen flag on the server. Every other device that opens this mailbox sees the same state.",
        fields: [["Flag", "\\Seen"], ["Stored on", "server (multi-device)"]],
        packets: [P("client", "mail", "request", "IMAP", "A4 STORE 12 +FLAGS (\\Seen)", 80),
                  P("mail", "client", "response", "IMAP", "* 12 FETCH (FLAGS (\\Seen)) · A4 OK", 90)] },
      { title: "IDLE Push", sub: "New mail arrives",
        body: "With IDLE the client tells the server to push changes instead of polling. When new mail lands, the server immediately sends an untagged EXISTS update.",
        fields: [["Command", "A5 IDLE"], ["Push", "* 13 EXISTS"]],
        packets: [P("client", "mail", "request", "IMAP", "A5 IDLE", 60),
                  P("mail", "client", "response", "IMAP", "+ idling", 60),
                  P("mail", "client", "response", "IMAP", "* 13 EXISTS (new message)", 70)] },
    ],
  },
  {
    id: "ftp", name: "FTP", full: "File Transfer Protocol", category: "application", port: "TCP 21 (+ data port)", layer: "Application (L7)",
    difficulty: "Intermediate", minutes: 6,
    hook: "Two connections and a plaintext password: how classic FTP moves files, and why SFTP replaced it.",
    concepts: ["control connection", "data connection", "passive mode", "plaintext credentials", "SFTP", "FTPS"],
    layout: chain3("client", "router", "ftp"),
    steps: [
      { title: "Control Connection", sub: "Log in on port 21",
        body: "FTP sends its commands over a control connection to port 21. Classic FTP has no encryption, so the password crosses the network in plain text, readable by anyone capturing traffic (shown in red).",
        fields: [["Port", "21 (control)"], ["Security", "none: plaintext ⚠"], ["Codes", "220 · 331 · 230"]],
        packets: [P("ftp", "client", "response", "FTP", "220 FTP server ready", 80),
                  P("client", "ftp", "request", "FTP", "USER alice", 66),
                  P("ftp", "client", "response", "FTP", "331 Password required for alice", 72),
                  P("client", "ftp", "error", "FTP", "PASS secret123 (plaintext, visible on the wire!)", 70),
                  P("ftp", "client", "response", "FTP", "230 Login successful", 72)] },
      { title: "PASV / 227", sub: "Where should data go?",
        body: "File bytes travel on a separate data connection. PASV asks the server to open a port and announce it; the last two numbers encode it as 195×256+90 = 50010. Passive mode works through client firewalls and NAT.",
        fields: [["Reply", "227 (h1,h2,h3,h4,p1,p2)"], ["Data port", "195×256+90 = 50010"]],
        packets: [P("client", "ftp", "request", "FTP", "PASV", 60),
                  P("ftp", "client", "response", "FTP", "227 Entering Passive Mode (198,51,100,21,195,90)", 110)] },
      { title: "Data Connection", sub: "A second TCP handshake",
        body: "The client opens a brand-new TCP connection to the announced port 50010. Commands keep flowing on port 21; file bytes will use this connection.",
        fields: [["Dst port", "50010"], ["Connections open", "2 (control + data)"]],
        packets: [P("client", "ftp", "tcp", "TCP", "52400 → 50010 [SYN]", 66),
                  P("ftp", "client", "tcp", "TCP", "50010 → 52400 [SYN, ACK]", 66),
                  P("client", "ftp", "tcp", "TCP", "52400 → 50010 [ACK]", 54)] },
      { title: "RETR", sub: "150 · data · 226",
        body: "RETR asks for the file. The server says 150 on the control connection, streams the bytes over the data connection, then closes it and reports 226 Transfer complete.",
        fields: [["Command", "RETR report.pdf"], ["Codes", "150 · 226"]],
        packets: [P("client", "ftp", "request", "FTP", "RETR report.pdf", 70),
                  P("ftp", "client", "response", "FTP", "150 Opening BINARY mode data connection", 80),
                  P("ftp", "client", "response", "FTP-DATA", "report.pdf bytes (data connection :50010)", 1514),
                  P("ftp", "client", "response", "FTP", "226 Transfer complete", 72)] },
      { title: "QUIT", sub: "Use SFTP or FTPS today",
        body: "QUIT ends the session with 221. Because credentials and files travel unencrypted, use SFTP (file transfer over SSH) or FTPS (FTP over TLS) instead.",
        fields: [["Reply", "221 Goodbye"], ["Use instead", "SFTP · FTPS"]],
        packets: [P("client", "ftp", "request", "FTP", "QUIT", 60),
                  P("ftp", "client", "response", "FTP", "221 Goodbye", 64)] },
    ],
  },
  {
    id: "ssh", name: "SSH", full: "Secure Shell", category: "security", port: "TCP 22", layer: "Application (L7)",
    difficulty: "Advanced", minutes: 7,
    hook: "From TCP handshake to encrypted shell: key exchange, host-key trust and public-key login without a password.",
    concepts: ["key exchange", "curve25519", "host key", "known_hosts", "publickey auth", "authorized_keys"],
    layout: chain3("client", "router", "ssh"),
    steps: [
      { title: "TCP to Port 22", sub: "Open the connection",
        body: "Running ssh admin@198.51.100.22 starts with an ordinary TCP three-way handshake to port 22.",
        fields: [["Dst port", "22"], ["Handshake", "SYN · SYN-ACK · ACK"]],
        packets: [P("client", "ssh", "tcp", "TCP", "52500 → 22 [SYN]", 66),
                  P("ssh", "client", "tcp", "TCP", "22 → 52500 [SYN, ACK]", 66),
                  P("client", "ssh", "tcp", "TCP", "52500 → 22 [ACK]", 54)] },
      { title: "Version Banners", sub: "Plain-text identification",
        body: "Both sides send an identification string such as SSH-2.0-OpenSSH_9.6. This is the only part of the session that is never encrypted.",
        fields: [["Client", "SSH-2.0-OpenSSH_9.6"], ["Server", "SSH-2.0-OpenSSH_9.6"]],
        packets: [P("client", "ssh", "request", "SSHv2", "Client: SSH-2.0-OpenSSH_9.6", 87),
                  P("ssh", "client", "response", "SSHv2", "Server: SSH-2.0-OpenSSH_9.6", 87)] },
      { title: "Key Exchange", sub: "ECDH and host-key check",
        body: "KEXINIT messages negotiate the algorithms, then an ECDH exchange on curve25519 creates a shared secret. The server signs the exchange with its host key, and the client checks that key against ~/.ssh/known_hosts (the fingerprint prompt on first connect).",
        fields: [["KEX", "curve25519-sha256"], ["Host key", "ssh-ed25519"], ["Trust", "~/.ssh/known_hosts"]],
        packets: [P("client", "ssh", "encrypted", "SSHv2", "Key Exchange Init (KEXINIT)", 1500),
                  P("ssh", "client", "encrypted", "SSHv2", "Key Exchange Init (KEXINIT)", 1100),
                  P("client", "ssh", "encrypted", "SSHv2", "Elliptic Curve Diffie-Hellman Key Exchange Init", 100),
                  P("ssh", "client", "encrypted", "SSHv2", "ECDH Key Exchange Reply (host key + signature), New Keys", 600)] },
      { title: "Public-key Auth", sub: "Login without a password",
        body: "Inside the encrypted tunnel the client signs the session identifier with its private key. The server checks the signature against the matching public key in ~/.ssh/authorized_keys, so no password ever crosses the wire.",
        fields: [["Method", "publickey (ed25519)"], ["Server file", "~/.ssh/authorized_keys"]],
        packets: [P("client", "ssh", "encrypted", "SSHv2", "Encrypted: userauth request publickey (signature)", 400),
                  P("ssh", "client", "encrypted", "SSHv2", "Encrypted: userauth success", 60)] },
      { title: "Encrypted Channel", sub: "Shell, tunnels, SFTP",
        body: "A session channel is opened for the shell. Every keystroke and every byte of output is encrypted and integrity-checked; the same connection can also carry port forwarding and SFTP.",
        fields: [["Channel", "session + pty"], ["Also carries", "port forwarding · SFTP"]],
        packets: [P("client", "ssh", "encrypted", "SSHv2", "Encrypted: channel data \"uptime\\n\"", 110),
                  P("ssh", "client", "encrypted", "SSHv2", "Encrypted: channel data (command output)", 180)] },
    ],
  },
  {
    id: "tls", name: "TLS/SSL", full: "Transport Layer Security", category: "security", port: "Over TCP (443 for HTTPS)", layer: "Between L4 and L7",
    difficulty: "Advanced", minutes: 7,
    hook: "The TLS 1.3 handshake message by message: one round trip to agree on keys, prove identity and start encrypting.",
    concepts: ["ClientHello", "ServerHello", "key share", "certificate chain", "1-RTT", "SSL deprecation"],
    layout: chain2("client", "web"),
    steps: [
      { title: "ClientHello", sub: "Here’s what I support",
        body: "The client lists the TLS versions and cipher suites it supports, a random value and the server name (SNI). In TLS 1.3 it also guesses the key-exchange group and sends a key share up front, which saves a round trip.",
        fields: [["Versions", "TLS 1.3, 1.2"], ["SNI", "www.example.com"], ["Key share", "X25519"]],
        packets: [P("client", "web", "encrypted", "TLSv1.3", "Client Hello (SNI=www.example.com)", 517)] },
      { title: "ServerHello", sub: "Pick a cipher, share a key",
        body: "The server picks the version and cipher suite and returns its own key share. Both sides can now compute the handshake keys with ECDHE.",
        fields: [["Cipher", "TLS_AES_128_GCM_SHA256"], ["Key exchange", "ECDHE (X25519)"]],
        packets: [P("web", "client", "encrypted", "TLSv1.3", "Server Hello", 122)] },
      { title: "Certificate · Verify · Finished", sub: "Already encrypted",
        body: "Still in the same flight, the server sends EncryptedExtensions, its certificate chain, a CertificateVerify signature over the handshake, and Finished. All of these are already encrypted with the handshake keys.",
        fields: [["Sent", "Certificate, CertificateVerify, Finished"], ["Encrypted with", "handshake keys"]],
        packets: [P("web", "client", "encrypted", "TLSv1.3", "{Encrypted Extensions, Certificate, Certificate Verify, Finished}", 2800)] },
      { title: "Client Finished", sub: "1-RTT handshake complete",
        body: "The client validates the chain against its trusted CAs, checks the signature and sends its own Finished. The whole handshake took one round trip; resumed sessions can even send data in the first flight (0-RTT).",
        fields: [["Round trips", "1 (0-RTT on resumption)"], ["Checks", "chain · hostname · signature"]],
        packets: [P("client", "web", "encrypted", "TLSv1.3", "Change Cipher Spec, {Finished}", 80)] },
      { title: "Application Data", sub: "Encrypted traffic",
        body: "From now on all records are encrypted with symmetric session keys. “SSL” is the deprecated predecessor: SSL 2.0/3.0 and TLS 1.0/1.1 are broken or obsolete and should be disabled in favour of TLS 1.2 and 1.3.",
        fields: [["Deprecated", "SSL 2/3, TLS 1.0/1.1"], ["Use", "TLS 1.2 / 1.3"]],
        packets: [P("client", "web", "encrypted", "TLSv1.3", "Application Data", 430),
                  P("web", "client", "encrypted", "TLSv1.3", "Application Data", 1290)] },
    ],
  },
];

export const protocolLessons: Lesson[] = DEFS.map(compile);
