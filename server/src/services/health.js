// What /api/health says. Only the database decides whether the server is healthy: a quiet job feed
// or a failing AI provider is reported, but must not make the host restart the site.
import mongoose from "mongoose";
import { realtimeStatus } from "../realtime.js";
import { cacheStatus } from "./cache.js";
import { clearMarketCache, enabledFeeds, marketStatus } from "./jobFeeds/index.js";
import { aiEnabled, llmHealth } from "./llm/index.js";

const REMEMBER = 60_000; // the host asks every few seconds
let feeds = { at: 0, value: null };

async function feedHealth() {
  if (!enabledFeeds().length) return { status: "off", updatedAt: null };
  if (Date.now() - feeds.at < REMEMBER) return feeds.value;
  // Claimed first, so a slow database gets one question and not one per health check
  feeds = { at: Date.now(), value: feeds.value || { status: "unknown", updatedAt: null } };
  const { stale, updatedAt, sources } = await marketStatus();
  const status = !updatedAt ? "never" : stale ? "stale" : sources.some((s) => s.failing) ? "partial" : "ok";
  feeds = { at: Date.now(), value: { status, updatedAt } };
  return feeds.value;
}
export const forgetFeedHealth = () => {
  clearMarketCache();
  feeds = { at: 0, value: null };
};

export async function health() {
  const up = mongoose.connection.readyState === 1;
  const jobs = up ? await Promise.race([feedHealth(), new Promise((r) => setTimeout(r, 1000, { status: "unknown", updatedAt: null }))]).catch(() => ({ status: "unknown", updatedAt: null })) : { status: "unknown", updatedAt: null };
  return { ok: up, db: up ? "connected" : "disconnected", ai: aiEnabled(), llm: llmHealth(), realtime: realtimeStatus().on ? "on" : "off", cache: cacheStatus(), jobs, uptime: Math.round(process.uptime()) };
}
