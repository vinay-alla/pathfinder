// Thin wrapper around the Gemini REST API that always returns parsed JSON.
// When GEMINI_API_KEY is missing (or the call fails) it falls back to sample
// data so the app stays usable during development.

const API = "https://generativelanguage.googleapis.com/v1beta/models";

export const aiEnabled = () => Boolean(process.env.GEMINI_API_KEY);

export async function generateJSON(prompt, fallback) {
  if (!aiEnabled()) return { ...fallback(), _mock: true };

  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  try {
    const res = await fetch(`${API}/${model}:generateContent`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.8 },
      }),
    });
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);

    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") ?? "";
    return JSON.parse(stripFences(text));
  } catch (err) {
    console.error("[gemini] falling back to sample data:", err.message);
    return { ...fallback(), _mock: true };
  }
}

function stripFences(text) {
  return text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
}
