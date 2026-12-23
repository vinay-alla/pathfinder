// Costly requests take turns, and a crowd is told to come back instead of freezing the site.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import express from "express";

const { limited } = await import("../src/middleware/limited.js");
const one = limited({ at: 1, waiting: 5, forMs: 200 });
let server, url, running, most, release;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

before(async () => {
  const app = express();
  app.get("/slow", limited({ at: 2, waiting: 2, forMs: 200 }), async (_req, res) => {
    most = Math.max(most, ++running);
    await release;
    running--;
    res.json({ ok: true });
  });
  // Someone leaves while an earlier step (looking up who they are) is still busy
  app.get("/late", async (_req, _res, next) => (await wait(100), next()), one, (_req, res) => res.json({ ok: true }));
  app.get("/fast", (_req, res) => res.json({ ok: true }));
  server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  url = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());
const hold = () => {
  let open;
  [running, most] = [0, 0];
  release = new Promise((r) => (open = r));
  return open;
};

describe("taking turns", () => {
  test("runs two, queues two, and tells the rest when to come back", async () => {
    const open = hold();
    const asked = Array.from({ length: 6 }, () => fetch(`${url}/slow`));
    const refused = await Promise.race([Promise.any(asked), wait(1000)]);
    assert.equal(refused.status, 503);
    assert.ok(Number(refused.headers.get("retry-after")) >= 1);
    assert.deepEqual(await refused.json(), { busy: true, error: "The server is busy right now. Please try again in a moment." });
    assert.equal((await fetch(`${url}/fast`)).status, 200); // everything else still answers
    open();
    const all = (await Promise.all(asked)).map((r) => r.status).sort();
    assert.deepEqual(all, [200, 200, 200, 200, 503, 503]);
    assert.equal(most, 2);
  });
  test("nobody queues for ever", async () => {
    const open = hold();
    const asked = Array.from({ length: 3 }, () => fetch(`${url}/slow`));
    const first = await Promise.any(asked);
    assert.equal(first.status, 503);
    open();
    await Promise.all(asked);
  });
  test("someone who leaves gives up their place", async () => {
    const open = hold();
    const [one, two] = [fetch(`${url}/slow`), fetch(`${url}/slow`)];
    await wait(50);
    const gone = new AbortController();
    const left = [1, 2].map(() => fetch(`${url}/slow`, { signal: gone.signal }).catch(() => "left"));
    await wait(50);
    gone.abort();
    assert.deepEqual(await Promise.all(left), ["left", "left"]);
    await wait(50);
    const next = fetch(`${url}/slow`);
    await wait(50);
    open();
    assert.deepEqual((await Promise.all([one, two, next])).map((r) => r.status), [200, 200, 200]);
    assert.equal(running, 0);
  });
  test("someone who left before their turn began doesn't hold a place for ever", async () => {
    const gone = new AbortController();
    const left = fetch(`${url}/late`, { signal: gone.signal }).catch(() => "left");
    await wait(40);
    gone.abort();
    assert.equal(await left, "left");
    await wait(150);
    assert.equal((await fetch(`${url}/late`)).status, 200);
  });
});
