// Google Gemini (REST). Returns the raw text of the model's JSON reply.
const API = "https://generativelanguage.googleapis.com/v1beta/models";

export const gemini = {
  name: "gemini",
  configured: () => Boolean(process.env.GEMINI_API_KEY),
  model: () => process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  async complete({ prompt, temperature = 0.8, signal }) {
    const res = await fetch(`${API}/${this.model()}:generateContent`, {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature },
      }),
    });
    if (!res.ok) throw Object.assign(new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`), { status: res.status });
    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") ?? "";
  },
};
