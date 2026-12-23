// A tiny Redis: just the commands the cache and Socket.IO's adapter send, over the real protocol.
import net from "node:net";

const MATCH = (pattern, s) => new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replaceAll("*", ".*")}$`).test(s);
const bulk = (b) => (b === null ? "$-1\r\n" : Buffer.concat([Buffer.from(`$${Buffer.byteLength(b)}\r\n`), Buffer.from(b), Buffer.from("\r\n")]));
// Version 3 of the protocol, which the client asks for: subscriptions arrive as "push" messages
const push = (items) => Buffer.concat([Buffer.from(`>${items.length}\r\n`), ...items.map((x) => Buffer.from(typeof x === "number" ? `:${x}\r\n` : bulk(x)))]);

/** Splits complete commands off the front of the buffer. */
function parse(buffer) {
  const commands = [];
  for (;;) {
    let at = 0;
    const line = () => {
      const end = buffer.indexOf("\r\n", at);
      if (end < 0) return null;
      const s = buffer.toString("latin1", at, end);
      at = end + 2;
      return s;
    };
    const head = line();
    if (!head) return { commands, rest: buffer };
    const args = [];
    for (let i = 0; i < Number(head.slice(1)); i++) {
      const size = line();
      if (!size || buffer.length < at + Number(size.slice(1)) + 2) return { commands, rest: buffer };
      args.push(buffer.subarray(at, at + Number(size.slice(1))));
      at += Number(size.slice(1)) + 2;
    }
    commands.push(args);
    buffer = buffer.subarray(at);
  }
}

export async function fakeRedis() {
  const data = new Map();
  const clients = new Set();
  const seen = [];
  const server = net.createServer((socket) => {
    const me = { socket, channels: new Set(), patterns: new Set() };
    clients.add(me);
    let rest = Buffer.alloc(0);
    socket.on("error", () => {});
    socket.on("close", () => clients.delete(me));
    socket.on("data", (chunk) => {
      const r = parse(Buffer.concat([rest, chunk]));
      rest = r.rest;
      for (const args of r.commands) socket.write(run(me, args));
    });
  });
  function run(me, args) {
    const [name, key, ...more] = args.map(String);
    seen.push(name.toUpperCase());
    switch (name.toUpperCase()) {
      case "PING":
        return "+PONG\r\n";
      case "GET":
        return bulk(data.get(key) ?? null);
      case "SET":
        data.set(key, more[0]);
        return "+OK\r\n";
      case "INCR":
        data.set(key, String(Number(data.get(key) || 0) + 1));
        return `:${data.get(key)}\r\n`;
      case "SUBSCRIBE":
      case "PSUBSCRIBE": {
        const set = name.toUpperCase() === "SUBSCRIBE" ? me.channels : me.patterns;
        return Buffer.concat([key, ...more].map((c) => (set.add(c), push([name.toLowerCase(), c, me.channels.size + me.patterns.size]))));
      }
      case "PUBLISH": {
        let n = 0;
        for (const c of clients) {
          if (c.channels.has(key)) n += c.socket.write(push(["message", key, args[2]]));
          for (const p of c.patterns) if (MATCH(p, key)) n += c.socket.write(push(["pmessage", p, key, args[2]]));
        }
        return `:${n}\r\n`;
      }
      default:
        return "+OK\r\n"; // CLIENT SETINFO and the like
    }
  }
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  return {
    url: `redis://127.0.0.1:${server.address().port}`,
    data,
    seen,
    stop: () => {
      clients.forEach((c) => c.socket.destroy());
      return new Promise((r) => server.close(r));
    },
  };
}
