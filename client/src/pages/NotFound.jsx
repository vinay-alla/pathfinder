import { Link } from "react-router-dom";
import { Compass } from "lucide-react";

export default function NotFound({ inApp = false }) {
  return (
    <div className={`grid place-items-center px-4 text-center ${inApp ? "py-24" : "min-h-screen bg-white/50"}`}>
      <div>
        <Compass className="mx-auto size-14 text-aubergine-600" />
        <h1 className="mt-4 text-3xl font-extrabold text-aubergine-900">Page not found</h1>
        <p className="mt-2 text-slate-500">The page you're looking for doesn't exist or has moved.</p>
        <Link to={inApp ? "/app" : "/"} className="btn-primary mt-6">
          {inApp ? "Back to dashboard" : "Go home"}
        </Link>
      </div>
    </div>
  );
}
