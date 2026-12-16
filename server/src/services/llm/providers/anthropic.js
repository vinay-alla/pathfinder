// Anthropic Claude (Messages API). Returns the raw text of the model's JSON reply.
const API = "https://api.anthropic.com/v1/messages";

export const anthropic = {
  name: "anthropic",
  configured: () => Boolean(process.env.ANTHROPIC_API_KEY),
  model: () => process.env.ANTHROPIC_MODEL || "claude-opus-5-5",
  async complete({ prompt, signal }) {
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
        system: "You are the AI engine of Pathfinder, a student placement-preparation app. Reply with a single valid JSON object only: no prose, no markdown fences.",
        messages: [{ role: "user", content: prompt }],
      }),
    });
    if (!res.ok) throw Object.assign(new Error(`Anthropic ${res.status}: ${(await res.text()).slice(0, 300)}`), { status: res.status });
    const data = await res.json();
    return (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
  },
};
