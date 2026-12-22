import { createContext, useContext, useEffect, useState } from "react";
import { api, getToken, post, setToken } from "./api.js";
import { loadOnboarding } from "./onboarding.js";
import { startLive, stopLive, useLive } from "./realtime.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(getToken()));

  useEffect(() => {
    const onSignedOut = () => setUser(null);
    window.addEventListener("pf:signed-out", onSignedOut);
    return () => window.removeEventListener("pf:signed-out", onSignedOut);
  }, []);

  useEffect(() => {
    if (!getToken()) return;
    api("/auth/me")
      .then((d) => setUser(d.user))
      // api() already clears the token on 401; a network blip shouldn't sign the user out
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // One live connection per signed-in user
  const userId = user?._id;
  useEffect(() => {
    if (!userId) return;
    startLive();
    return stopLive;
  }, [userId]);
  useLive("account", () => userId && api("/auth/me").then((d) => setUser(d.user)).catch(() => {}));

  const finish = (d) => {
    setToken(d.token);
    setUser(d.user);
    return d.user;
  };

  const value = {
    user,
    loading,
    setUser,
    login: (email, password, role) => post("/auth/login", { email, password, role }).then(finish),
    register: (payload) => post("/auth/register", payload).then(finish),
    // Google/Apple/GitHub/email-link sessions; applies onboarding answers made before signing up
    completeSignIn: async (session) => {
      const user = finish(session);
      const pending = loadOnboarding();
      if (user.role !== "student" || user.onboarded || !pending) return user;
      const d = await api("/auth/profile", { method: "PUT", body: { ...pending, onboarded: true } });
      setUser(d.user);
      return d.user;
    },
    updateProfile: (profile) => api("/auth/profile", { method: "PUT", body: profile }).then((d) => setUser(d.user)),
    logout: () => {
      setToken(null);
      setUser(null);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
