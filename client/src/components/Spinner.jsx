import { Loader2 } from "lucide-react";

export default function Spinner({ className = "size-6 text-aubergine-600" }) {
  return <Loader2 className={`animate-spin ${className}`} />;
}
