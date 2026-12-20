import { useState } from "react";
import { Link } from "react-router-dom";
import { MailWarning, UsersRound } from "lucide-react";
import { post } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";

// One quiet line under the header for things about this account the person should know
export default function AccountNotice() {
  const { user, logout } = useAuth();
  const [state, setState] = useState({ busy: false, text: "" });

  if (user.isDemo)
    return (
      <Bar icon={UsersRound}>
        You're in a shared demo account. Anyone can use it, so please don't enter personal details.{" "}
        <Link to="/start" onClick={logout} className="font-semibold underline">
          Create your own account
        </Link>
      </Bar>
    );
  if (!user.needsEmailVerification) return null;

  const send = async () => {
    setState({ busy: true, text: "" });
    try {
      setState({ busy: false, text: (await post("/auth/verify-email/send", {})).message });
    } catch (e) {
      setState({ busy: false, text: e.message });
    }
  };
  return (
    <Bar icon={MailWarning}>
      Confirm your email to appear to recruiters and link a college or mentor. We sent a link to {user.email}.{" "}
      {state.text ? (
        <b>{state.text}</b>
      ) : (
        <button type="button" className="font-semibold underline" disabled={state.busy} onClick={send}>
          {state.busy ? "Sending..." : "Send it again"}
        </button>
      )}
    </Bar>
  );
}

function Bar({ icon: Icon, children }) {
  return (
    <div className="flex items-start gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800 md:px-6">
      <Icon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}
