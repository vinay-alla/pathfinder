import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

const Recognition = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

// Browser speech-to-text (Chrome / Edge). Calls onFinal(text) for each finished phrase,
// and keeps listening through pauses until stop() is called.
export function useSpeechInput(onFinal) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const rec = useRef(null);
  const wanted = useRef(false);
  const cb = useRef(onFinal);
  // Always call the latest callback without restarting recognition
  useLayoutEffect(() => {
    cb.current = onFinal;
  });

  const stop = useCallback(() => {
    wanted.current = false;
    rec.current?.stop();
    setInterim("");
  }, []);

  const start = useCallback(() => {
    if (!Recognition) return false;
    wanted.current = true;
    const r = new Recognition();
    r.continuous = true;
    r.interimResults = true;
    r.lang = "en-IN";
    r.onresult = (e) => {
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) cb.current(t.trim());
        else live += t;
      }
      setInterim(live);
    };
    // Chrome ends sessions after silence; restart while the user still wants to talk
    r.onend = () => {
      if (wanted.current) {
        try {
          r.start();
          return;
        } catch {
          /* fall through */
        }
      }
      setListening(false);
      setInterim("");
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") wanted.current = false;
    };
    r.start();
    rec.current = r;
    setListening(true);
    return true;
  }, []);

  useEffect(() => () => stop(), [stop]);

  return { supported: Boolean(Recognition), listening, interim, start, stop };
}
