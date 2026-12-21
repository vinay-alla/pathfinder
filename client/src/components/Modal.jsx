import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Accessible dialog: announced as a modal dialog, closes on Escape or backdrop click,
 * keeps keyboard focus inside while open, and returns focus where it came from.
 */
export default function Modal({ label, onClose, children, className = "", align = "center" }) {
  const panel = useRef(null);
  // Callers pass inline handlers; keep the latest one without re-running the setup effect
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const previous = document.activeElement;
    const node = panel.current;
    // Focus the first field/button, else the dialog itself
    (node.querySelector("input, textarea, select") || node).focus();

    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close.current();
      } else if (e.key === "Tab") {
        const items = [...node.querySelectorAll(FOCUSABLE)];
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);

  return createPortal(
    <div className={`fixed inset-0 z-50 overflow-y-auto p-4 ${align === "center" ? "grid place-items-center" : ""}`}>
      <button type="button" tabIndex={-1} aria-label="Close dialog" className="theme-fixed fixed inset-0 cursor-default bg-ink-950/40 backdrop-blur-sm" onClick={() => close.current()} />
      <div ref={panel} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} className={`relative outline-none ${className}`}>
        {children}
      </div>
    </div>,
    document.body
  );
}
