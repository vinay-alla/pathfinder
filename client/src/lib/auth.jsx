import { createContext, useContext, useEffect, useState } from "react";
import { api, getToken, post, setToken } from "./api.js";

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
    updateProfile: (profile) => api("/auth/profile", { method: "PUT", body: profile }).then((d) => setUser(d.user)),
    logout: () => {
      setToken(null);
      setUser(null);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

// Onboarding answers are kept until the user creates an account
const ONBOARD_KEY = "pf_onboarding";
export const saveOnboarding = (data) => {
  try {
    sessionStorage.setItem(ONBOARD_KEY, JSON.stringify(data));
  } catch {
    /* storage blocked: onboarding answers just won't carry over */
  }
};
export const loadOnboarding = () => {
  try {
    return JSON.parse(sessionStorage.getItem(ONBOARD_KEY)) || null;
  } catch {
    return null;
  }
};
