import { useEffect, useState } from "react";

// "light", "dark" or "system" (follow the device). Only the signed-in app has a dark theme.
const KEY = "pf_theme";
const read = () => {
  try {
    return localStorage.getItem(KEY) || "system";
  } catch {
    return "system";
  }
};

const isDark = (theme) => theme === "dark" || (theme === "system" && !!window.matchMedia?.("(prefers-color-scheme: dark)").matches);

export function applyEarlyTheme() {
  if (location.pathname.startsWith("/app")) document.documentElement.classList.toggle("dark", isDark(read()));
}

export function useTheme() {
  const [theme, setTheme] = useState(read);

  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    const apply = () => document.documentElement.classList.toggle("dark", isDark(theme));
    apply();
    media?.addEventListener?.("change", apply);
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      /* the choice just isn't remembered */
    }
    return () => {
      media?.removeEventListener?.("change", apply);
      document.documentElement.classList.remove("dark");
    };
  }, [theme]);

  return [theme, setTheme];
}
