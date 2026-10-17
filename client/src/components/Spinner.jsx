import { Loader2 } from "lucide-react";

export default function Spinner({ className = "size-6 text-brand-500" }) {
  return <Loader2 className={`animate-spin ${className}`} />;
}
