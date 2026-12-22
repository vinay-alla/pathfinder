// Google Gemini (REST). Returns the raw text of the model's JSON reply.
import { sseData } from "../sse.js";

const API = "https://generativelanguage.googleapis.com/v1beta/models";

const textOf = (data) => data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";

export const gemini = {
  name: "gemini",
  configured: () => Boolean(process.env.GEMINI_API_KEY),
  model: () => process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  async request(method, { prompt, temperature = 0.8, signal }) {
    const res = await fetch(`${API}/${this.model()}:${method}`, {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature },
      }),
    });
    if (!res.ok) throw Object.assign(new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`), { status: res.status });
    return res;
  },
  async complete(call) {
    return textOf(await (await this.request("generateContent", call)).json());
  },
  async *stream(call) {
    for await (const event of sseData(await this.request("streamGenerateContent?alt=sse", call))) {
      if (event.error) throw Object.assign(new Error(`Gemini stream: ${event.error.message}`), { status: event.error.code });
      const text = textOf(event);
      if (text) yield text;
    }
  },
};
