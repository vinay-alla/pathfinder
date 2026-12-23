import Spinner from "./Spinner.jsx";
import { useBusy } from "../lib/busy.js";

/** Shown while the server is full and requests are waiting to be tried again. */
export default function BusyNotice() {
  const busy = useBusy();
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
      {busy && (
        <p role="status" className="flex items-center gap-2.5 rounded-full border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-800 shadow-lg">
          <Spinner className="size-4" /> The server is busy. Retrying…
        </p>
      )}
    </div>
  );
}
