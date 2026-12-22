// Anthropic Claude (Messages API). Returns the raw text of the model's JSON reply.
import { sseData } from "../sse.js";

const API = "https://api.anthropic.com/v1/messages";

export const anthropic = {
  name: "anthropic",
  configured: () => Boolean(process.env.ANTHROPIC_API_KEY),
  model: () => process.env.ANTHROPIC_MODEL || "claude-opus-5-5",
  async request({ prompt, signal }, stream) {
    const res = await fetch(API, {
      method: "POST",
      signal,
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: this.model(),
        max_tokens: 8192,
        stream,
        system: "You are the AI engine of Pathfinder, a student placement-preparation app. Reply with a single valid JSON object only: no prose, no markdown fences.",
        messages: [{ role: "user", content: prompt }],
      }),
    });
    if (!res.ok) throw Object.assign(new Error(`Anthropic ${res.status}: ${(await res.text()).slice(0, 300)}`), { status: res.status });
    return res;
  },
  async complete(call) {
    const data = await (await this.request(call, false)).json();
    return (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
  },
  async *stream(call) {
    for await (const event of sseData(await this.request(call, true))) {
      // Errors can arrive after a 200; overload is worth retrying
      if (event.type === "error") throw Object.assign(new Error(`Anthropic stream: ${event.error?.message}`), { status: event.error?.type === "overloaded_error" ? 529 : 500 });
      if (event.type === "content_block_delta" && event.delta?.type === "text_delta") yield event.delta.text;
    }
  },
};
