import { Component } from "react";
import { AlertTriangle } from "lucide-react";
import { reportError } from "../lib/monitoring.js";

// Catches render errors so one broken page shows a recovery screen instead of a blank app
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("UI error:", error, info.componentStack);
    reportError(error);
  }

  componentDidUpdate(prev) {
    // Navigating to another page clears the error
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="grid place-items-center px-4 py-24 text-center">
        <div className="max-w-md">
          <AlertTriangle className="mx-auto size-12 text-amber-500" />
          <h1 className="mt-4 text-2xl font-extrabold text-ink-900">Something went wrong on this page</h1>
          <p className="mt-2 text-sm text-slate-500">Your data is safe. Try reloading the page; if it keeps happening, go back to the dashboard.</p>
          <div className="mt-6 flex justify-center gap-3">
            <button className="btn-primary" onClick={() => window.location.reload()}>
              Reload page
            </button>
            <a href="/app" className="btn-ghost">
              Dashboard
            </a>
          </div>
        </div>
      </div>
    );
  }
}
