import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";

const DATA_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.data");

// Pinned: newer MongoDB builds don't start on Windows 10, and server/.data was created with 7.0
const binary = { version: "7.0.24" };
const EMBEDDED_PORT = Number(process.env.EMBEDDED_MONGO_PORT) || 27027;

let memoryServer;
let memoryIsEphemeral = false;
let testFolder;

const portAnswers = (port) =>
  new Promise((resolve) => {
    const socket = net.connect({ port, host: "127.0.0.1" });
    const done = (up) => {
      socket.destroy();
      resolve(up);
    };
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
  });

/**
 * Never share the embedded port: we'd silently read and write another checkout's database.
 * Waits a little first, since a restarting dev server may still be letting go of the port.
 */
export async function assertPortFree(port, waitMs = 8000) {
  const deadline = Date.now() + waitMs;
  while (await portAnswers(port)) {
    if (Date.now() >= deadline)
      throw new Error(
        `Port ${port} is already in use, probably by another Pathfinder server's embedded MongoDB. Stop that server, or set EMBEDDED_MONGO_PORT to a free port (or MONGODB_URI to your own database).`
      );
    await new Promise((r) => setTimeout(r, 250));
  }
}

/**
 * A folder for a test database, named after this process. A test server that is killed (the only way to
 * stop one on Windows) can't delete its 300 MB, so each new one clears up after those no longer running.
 */
export function testDbFolder(root = path.join(os.tmpdir(), "pathfinder-test-db")) {
  fs.mkdirSync(root, { recursive: true });
  for (const name of fs.readdirSync(root)) {
    const pid = Number(/^(\d+)-/.exec(name)?.[1]);
    if (!pid) continue;
    try {
      process.kill(pid, 0); // only asks whether it is running
    } catch (e) {
      if (e.code !== "ESRCH") continue;
      try {
        fs.rmSync(path.join(root, name), { recursive: true, force: true });
      } catch {
        /* its database is still closing: next time */
      }
    }
  }
  return fs.mkdtempSync(path.join(root, `${process.pid}-`));
}

export async function connectDB({ ephemeral = false } = {}) {
  let uri = process.env.MONGODB_URI;

  if (ephemeral) {
    // Tests: a throwaway in-memory database on a random port
    const { MongoMemoryServer } = await import("mongodb-memory-server");
    testFolder = testDbFolder();
    memoryServer = await MongoMemoryServer.create({ binary, instance: { dbPath: testFolder } });
    memoryIsEphemeral = true;
    uri = memoryServer.getUri("pathfinder-test");
  } else if (!uri) {
    // Dev fallback: run an embedded MongoDB that persists to server/.data
    await assertPortFree(EMBEDDED_PORT);
    const { MongoMemoryServer } = await import("mongodb-memory-server");
    const dbPath = DATA_DIR;
    fs.mkdirSync(dbPath, { recursive: true });
    memoryServer = await MongoMemoryServer.create({
      binary,
      // syncdelay 5: checkpoint every 5s (default 60s) so a hard kill loses at most a few seconds
      instance: { dbPath, storageEngine: "wiredTiger", port: EMBEDDED_PORT, args: ["--syncdelay", "5"] },
    });
    uri = memoryServer.getUri("pathfinder");
    console.log("Using embedded MongoDB (set MONGODB_URI to use your own)");
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  // Build declared indexes (unique email, pipeline uniqueness) before serving traffic
  await mongoose.connection.syncIndexes?.().catch((e) => console.warn("Index sync:", e.message));
  if (!ephemeral) console.log("MongoDB connected");
}

export async function disconnectDB() {
  if (memoryServer && !memoryIsEphemeral) {
    // The embedded mongod is killed on stop (no clean shutdown on Windows), so
    // flush everything to disk first or the last minute of writes is lost.
    await mongoose.connection.db.admin().command({ fsync: 1 }).catch(() => {});
  }
  await mongoose.disconnect();
  // Keep server/.data between runs; throw away test databases
  if (memoryServer) await memoryServer.stop({ doCleanup: memoryIsEphemeral, force: memoryIsEphemeral });
  if (testFolder) fs.rmSync(testFolder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  testFolder = undefined;
  memoryServer = undefined;
}
