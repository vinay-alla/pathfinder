import { createContext, useContext, useEffect, useState } from "react";
import { api, endSession, finishLogout, hasSession, post } from "./api.js";
import { loadOnboarding } from "./onboarding.js";
import { startLive, stopLive, useLive } from "./realtime.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(hasSession);

  useEffect(() => {
    const onSignedOut = () => setUser(null);
    window.addEventListener("pf:signed-out", onSignedOut);
    return () => window.removeEventListener("pf:signed-out", onSignedOut);
  }, []);

  useEffect(() => {
    if (!hasSession()) {
      finishLogout();
      return;
    }
    api("/auth/me")
      .then((d) => setUser(d.user))
      // api() already ends the session on 401; a network blip shouldn't sign the user out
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
    setUser(d.user);
    return d.user;
  };

  const value = {
    user,
    loading,
    setUser,
    login: (email, password, role) => post("/auth/login", { email, password, role }).then(finish),
    register: (payload) => post("/auth/register", payload).then((d) => (d.user ? { user: finish(d) } : d)), // or { message }: finish by email,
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
      setUser(null);
      endSession();
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
