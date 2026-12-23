// One entry point for every AI feature: generateJSON(prompt, fallback).
//
// - Provider is chosen by LLM_PROVIDER = gemini | anthropic | none. Unset = the first provider
//   with a key (Gemini, then Anthropic), else offline.
// - Offline (or after a failure) the feature's sample response is returned with _mock: true.
// - Every reply is parsed and validated against the sample's shape (see schema.js). An invalid
//   reply is retried once with the validation errors fed back to the model.
import { log } from "../log.js";
import { schemaFrom, validate } from "./schema.js";
import { partialJSON } from "./sse.js";
import { gemini } from "./providers/gemini.js";
import { anthropic } from "./providers/anthropic.js";

const PROVIDERS = { gemini, anthropic };

export function activeProvider() {
  const wanted = (process.env.LLM_PROVIDER || "").toLowerCase();
  if (wanted === "none" || wanted === "offline") return null;
  if (wanted) {
    const p = PROVIDERS[wanted];
    if (!p) throw new Error(`Unknown LLM_PROVIDER "${wanted}". Use gemini, anthropic or none.`);
    return p.configured() ? p : null;
  }
  return Object.values(PROVIDERS).find((p) => p.configured()) || null;
}

export const aiEnabled = () => Boolean(activeProvider());
export const providerLabel = () => {
  const p = activeProvider();
  return p ? `${p.name} (${p.model()})` : "offline samples";
};

// Counters for the admin console and the eval scripts
const stats = { calls: 0, ok: 0, retries: 0, invalid: 0, errors: 0, fallbacks: 0 };
export const llmStats = () => ({ ...stats });
const last = { okAt: null, errorAt: null };
export const resetLlmStats = () => {
  Object.keys(stats).forEach((k) => (stats[k] = 0));
  Object.assign(last, { okAt: null, errorAt: null });
};
/** off: no key. idle: not used since the server started. */
export function llmHealth() {
  const provider = activeProvider();
  const status = !provider ? "off" : !last.okAt && !last.errorAt ? "idle" : last.okAt >= last.errorAt ? "ok" : "failing";
  return { status, provider: provider?.name || null, lastOkAt: last.okAt };
}

/** Pulls the JSON object out of a reply that may have fences or stray prose around it. */
export function extractJSON(text) {
  const t = String(text).replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  try {
    return JSON.parse(t);
  } catch {
    const start = t.search(/[{[]/);
    const end = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]"));
    if (start >= 0 && end > start) return JSON.parse(t.slice(start, end + 1));
    throw new Error("Reply was not JSON");
  }
}

/** For anything that gives a score: the same answer should get the same mark, so no randomness.
 *  (Claude has no such setting for its newest models; the scale in the prompt does the work there.) */
export const GRADING = { temperature: 0 };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * @param {string} prompt
 * @param {() => object} fallback  offline sample; also defines the response schema
 * @param {{ schema?: object, retries?: number, temperature?: number, provider?: object, signal?: AbortSignal,
 *   onPartial?: (soFar: object | null) => void }} [opts]
 *   onPartial streams the reply: it gets the JSON written so far, or null when a retry starts over.
 *   Aborting `signal` throws instead of returning the sample.
 */
export async function generateJSON(prompt, fallback, opts = {}) {
  const provider = opts.provider ?? activeProvider();
  const sample = fallback();
  if (!provider) return { ...sample, _mock: true };

  stats.calls++;
  const schema = opts.schema || schemaFrom(sample);
  const retries = opts.retries ?? Number(process.env.LLM_RETRIES ?? 1);
  let ask = prompt;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) {
      stats.retries++;
      opts.onPartial?.(null);
    }
    try {
      const timeout = AbortSignal.timeout(60_000);
      const call = { prompt: ask, temperature: opts.temperature, signal: opts.signal ? AbortSignal.any([opts.signal, timeout]) : timeout };
      let text = "";
      if (opts.onPartial && provider.stream) {
        for await (const piece of provider.stream(call)) {
          text += piece;
          const soFar = partialJSON(text);
          if (soFar) opts.onPartial(soFar);
        }
      } else text = await provider.complete(call);
      let parsed;
      try {
        parsed = extractJSON(text);
      } catch {
        stats.invalid++;
        ask = `${prompt}\n\nYour previous reply was not valid JSON. Reply again with ONLY the JSON object, nothing else.`;
        continue;
      }
      const v = validate(parsed, schema);
      if (v.ok) {
        stats.ok++;
        last.okAt = new Date();
        return v.value;
      }
      stats.invalid++;
      log.warn({ provider: provider.name, attempt: attempt + 1, problems: v.errors.slice(0, 4) }, "AI reply failed validation");
      ask = `${prompt}\n\nYour previous reply did not match the required JSON shape:\n- ${v.errors.join("\n- ")}\nReply again with ONLY the corrected JSON object.`;
    } catch (err) {
      if (opts.signal?.aborted) throw Object.assign(new Error("Stopped"), { name: "AbortError" });
      stats.errors++;
      last.errorAt = new Date();
      log.warn({ provider: provider.name, status: err.status, reason: err.message }, "AI call failed");
      // Rate limits and server errors are worth one more try; bad keys and bad requests are not
      if (!(err.status === 429 || err.status >= 500 || err.name === "TimeoutError")) break;
      await sleep(800 * (attempt + 1));
    }
  }
  stats.fallbacks++;
  return { ...sample, _mock: true };
}
