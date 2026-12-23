// Structured logs. In production every line is JSON with the id of the request it belongs to, which
// is also sent back as X-Request-Id, so one problem can be followed from the browser to the log.
// Requests are logged without query strings, bodies or headers: those carry tokens and personal data.
import { AsyncLocalStorage } from "node:async_hooks";
import crypto from "node:crypto";
import pino from "pino";
import { reportError } from "./monitoring.js";

const context = new AsyncLocalStorage();
export const requestId = () => context.getStore()?.id;

const NAMES = { 20: "debug", 30: "info", 40: "warn", 50: "error", 60: "fatal" };
// Easier to read while developing
const readable = {
  write(line) {
    const { level, time, msg, err, pid: _p, hostname: _h, ...rest } = JSON.parse(line);
    const extra = Object.entries(rest).map(([k, v]) => `${k}=${typeof v === "object" ? JSON.stringify(v) : v}`).join(" ");
    process.stdout.write(`${new Date(time).toLocaleTimeString("en-GB")} ${NAMES[level]} ${msg || ""} ${extra}\n${err ? `${err.stack || err.message}\n` : ""}`);
  },
};

const testing = Boolean(process.env.NODE_TEST_CONTEXT);
export const createLogger = (stream) =>
  pino({ level: process.env.LOG_LEVEL || (testing ? "silent" : "info"), base: null, mixin: () => (requestId() ? { req: requestId() } : {}) }, stream);
export const log = createLogger(process.env.NODE_ENV === "production" ? undefined : readable);

/** For problems we should fix: logged, and reported to Sentry if it's set up. */
export function logError(err, msg, extra = {}) {
  log.error({ err, ...extra }, msg);
  reportError(err, { ...extra, message: msg, requestId: requestId() });
}

export function requestLog(logger = log) {
  return (req, res, next) => {
    const id = crypto.randomUUID();
    const started = performance.now();
    const path = req.originalUrl.split("?")[0].slice(0, 200);
    res.set("X-Request-Id", id);
    context.run({ id }, () => {
      res.on("close", () => {
        // The health check runs every few seconds; it only matters when it fails
        const level = res.locals?.busy ? "warn" : res.statusCode >= 500 ? "error" : path === "/api/health" ? "debug" : "info";
        context.run({ id }, () => logger[level]({ method: req.method, path, status: res.statusCode, ms: Math.round(performance.now() - started), ...(!res.writableFinished && { cut: true }) }, "request"));
      });
      next();
    });
  };
}
