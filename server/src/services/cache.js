// A small cache for answers that are costly to work out and may be a minute old.
//
// Kept in memory by default. With REDIS_URL set, it's shared by every running copy of the server,
// and so are live updates (realtime.js). Redis is never required: if it can't be reached, each copy
// carries on with its own memory.
import { log } from "./log.js";

const MAX_ENTRIES = 1000;
const REDIS_WAIT_MS = 300;
const PREFIX = "pf:";

let redis = null; // { pub, sub } once connected
let warnedAt = 0;
const memory = new Map(); // key -> { value, until }, oldest first
const stamps = new Map();
const working = new Map();

const late = (ms) => new Promise((_, fail) => setTimeout(fail, ms, new Error("Redis was too slow")).unref());
/** Runs a Redis command, or `fallback` when Redis is off, broken or slow. */
async function withRedis(command, fallback) {
  if (!redis?.pub.isReady) return fallback();
  try {
    return await Promise.race([command(redis.pub), late(REDIS_WAIT_MS)]);
  } catch (e) {
    if (Date.now() - warnedAt > 60_000) {
      warnedAt = Date.now();
      log.warn({ reason: e.message }, "Redis failed, using memory");
    }
    return fallback();
  }
}

function keep(key, seconds, value) {
  memory.delete(key);
  memory.set(key, { value, until: Date.now() + seconds * 1000 });
  if (memory.size > MAX_ENTRIES) memory.delete(memory.keys().next().value);
}
function recall(key) {
  const hit = memory.get(key);
  if (!hit) return undefined;
  if (hit.until > Date.now()) return hit.value;
  memory.delete(key);
}

/** A cached value, or undefined. Treat it as read-only: in memory it's the object itself. */
export const read = (key) => withRedis(async (r) => JSON.parse((await r.get(PREFIX + key)) ?? "null") ?? undefined, () => recall(key));
export const write = (key, seconds, value) => withRedis((r) => r.set(PREFIX + key, JSON.stringify(value), { expiration: { type: "EX", value: seconds } }), () => keep(key, seconds, value));

/** The cached value, or make() it once however many ask together. */
export async function remember(key, seconds, make) {
  const hit = await read(key);
  if (hit !== undefined) return hit;
  if (!working.has(key))
    working.set(
      key,
      (async () => {
        const value = await make();
        await write(key, seconds, value);
        return value;
      })().finally(() => working.delete(key))
    );
  return working.get(key);
}

/**
 * A mark that changes when `name` does. Put it in a key, and bump(name) makes every key that has it
 * out of date at once, on every copy of the server.
 */
export const stamp = (name) => withRedis(async (r) => `r${(await r.get(`${PREFIX}stamp:${name}`)) || 0}`, () => `m${stamps.get(name) || 0}`);
export async function bump(name) {
  stamps.set(name, (stamps.get(name) || 0) + 1);
  await withRedis((r) => r.incr(`${PREFIX}stamp:${name}`), () => {});
}

export const cacheStatus = () => (redis ? (redis.pub.isReady && redis.sub.isReady ? "redis" : "redis down, using memory") : "memory");
/** The two connections, for Socket.IO's adapter */
export const redisClients = () => redis;

/** Connects if REDIS_URL is set. Never throws and never holds up the start for long. */
export async function connectCache(url = process.env.REDIS_URL) {
  if (!url) return false;
  const { createClient } = await import("@redis/client");
  const make = () => {
    const c = createClient({ url, disableOfflineQueue: true, socket: { connectTimeout: 5000, reconnectStrategy: (tries) => (tries >= 2 && !redis ? false : Math.min(100 * 2 ** tries, 15_000)) } });
    let down = false;
    c.on("error", (e) => {
      if (!down) log.warn({ reason: e.code || e.message }, "Redis connection lost");
      down = true;
    });
    c.on("ready", () => (down = false));
    return c;
  };
  const [pub, sub] = [make(), make()];
  try {
    await Promise.race([Promise.all([pub.connect(), sub.connect()]), late(8000)]);
    redis = { pub, sub };
    return true;
  } catch (e) {
    for (const c of [pub, sub]) c.destroy();
    log.error({ reason: e.code || e.message }, "Can't reach Redis, so this server keeps its cache and live updates to itself until it restarts");
    return false;
  }
}
export async function closeCache() {
  const old = redis;
  redis = null;
  memory.clear();
  for (const c of old ? [old.pub, old.sub] : []) c.destroy();
}
