import { useNavigate } from "react-router-dom";
import { useAuth } from "./auth.jsx";

/** Where a fresh session goes: onboarding for new students, the portal for everyone else. */
export function useFinishSignIn() {
  const { completeSignIn } = useAuth();
  const navigate = useNavigate();
  return async (session) => {
    const user = await completeSignIn(session);
    navigate(user.role === "student" && !user.onboarded ? "/start" : "/app", { replace: true });
  };
}
