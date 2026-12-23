import { useEffect, useRef, useSyncExternalStore } from "react";
import { hasSession } from "./api.js";

// The live connection. The server only says that something changed; pages then refetch it.
// While it's down, notifications fall back to checking every minute (see notifications.js).
let socket = null;
let status = "off"; // off | connecting | live | offline
let wanted = 0; // bumped by start/stop, so a slow load can't connect after signing out
let connectedBefore = false;
const watchers = new Set();
const handlers = new Map(); // event -> Set of functions

const setStatus = (s) => {
  if (s === status) return;
  status = s;
  watchers.forEach((w) => w());
};
const EVENTS = ["notification", "applications", "pipeline", "mentoring", "mentees", "account", "market", "bank"];
const run = (event, data) => handlers.get(event)?.forEach((fn) => fn(data));

export async function startLive() {
  const mine = ++wanted;
  setStatus("connecting");
  try {
    const { io } = await import("socket.io-client");
    if (mine !== wanted) return;
    // Signed in by the session cookie, like every other request
    socket = io({ path: "/api/socket", reconnectionDelayMax: 30_000 });
    socket.on("connect", () => {
      setStatus("live");
      // Catch up on anything missed while disconnected
      if (connectedBefore) EVENTS.forEach((e) => run(e));
      connectedBefore = true;
    });
    socket.on("disconnect", (reason) => {
      setStatus("offline");
      // The server hangs up when sessions are revoked: reconnect if this browser has a new one, and
      // otherwise this person signed out in another tab
      if (reason === "io server disconnect")
        setTimeout(() => {
          if (mine !== wanted) return;
          if (hasSession()) socket?.connect();
          else window.dispatchEvent(new Event("pf:signed-out"));
        }, 1000);
    });
    socket.on("connect_error", () => {
      setStatus("offline");
      // Network trouble is retried automatically; a refusal isn't, so try again
      if (!socket?.active) setTimeout(() => mine === wanted && socket?.connect(), 10_000);
    });
    for (const e of EVENTS) socket.on(e, (data) => run(e, data));
  } catch {
    if (mine === wanted) setStatus("offline");
  }
}

export function stopLive() {
  wanted++;
  socket?.close();
  socket = null;
  connectedBefore = false;
  setStatus("off");
}

const subscribe = (fn) => {
  watchers.add(fn);
  return () => watchers.delete(fn);
};
export const useLiveStatus = () => useSyncExternalStore(subscribe, () => status);

/** Runs `fn` when the server says `event` happened, and after reconnecting. */
export function useLive(event, fn) {
  const latest = useRef(fn);
  useEffect(() => {
    latest.current = fn;
  });
  useEffect(() => {
    const h = (data) => latest.current(data);
    if (!handlers.has(event)) handlers.set(event, new Set());
    handlers.get(event).add(h);
    return () => handlers.get(event).delete(h);
  }, [event]);
}
