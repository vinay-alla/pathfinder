// Small wrappers around the browser's text-to-speech and speech recognition.
export const Recognition = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
export const canListen = Boolean(Recognition);
export const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

export function hasVoice(lang) {
  if (!canSpeak) return false;
  const base = lang.split("-")[0];
  return window.speechSynthesis.getVoices().some((v) => v.lang?.toLowerCase().startsWith(base));
}

export function speak(text, lang, rate = 0.9) {
  if (!canSpeak) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = rate;
  const base = lang.split("-")[0];
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang === lang) || window.speechSynthesis.getVoices().find((v) => v.lang?.startsWith(base));
  if (voice) u.voice = voice;
  window.speechSynthesis.speak(u);
}

/** Listens for one phrase and resolves with what was heard. */
export function listenOnce(lang, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    if (!Recognition) return reject(new Error("Speech recognition needs Chrome or Edge."));
    const r = new Recognition();
    r.lang = lang;
    r.interimResults = false;
    r.maxAlternatives = 3;
    let heard = "";
    const timer = setTimeout(() => r.stop(), timeoutMs);
    r.onresult = (e) => {
      heard = [...e.results[0]].map((a) => a.transcript).join("|");
    };
    r.onerror = (e) => {
      clearTimeout(timer);
      reject(new Error(e.error === "not-allowed" ? "Microphone access was blocked. Allow it in the address bar." : e.error === "no-speech" ? "Didn't hear anything. Try again." : `Speech recognition error: ${e.error}`));
    };
    r.onend = () => {
      clearTimeout(timer);
      resolve(heard);
    };
    r.start();
  });
}

const norm = (s) =>
  s
    .toLowerCase()
    .normalize("NFC")
    .replace(/[\p{P}\p{S}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();

function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/** 0-100 similarity between the target phrase and the best recognition alternative. */
export function pronunciationScore(target, heard) {
  const t = norm(target);
  return Math.max(
    0,
    ...String(heard)
      .split("|")
      .map((h) => {
        const x = norm(h);
        if (!x || !t) return 0;
        return Math.round((1 - distance(t, x) / Math.max(t.length, x.length)) * 100);
      })
  );
}
