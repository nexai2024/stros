"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type ToastKind = "loading" | "success" | "error" | "info";

export interface ToastOptions {
  message: string;
  kind?: ToastKind;
}

interface ToastItem {
  id: string;
  message: string;
  kind: ToastKind;
}

interface ToastContextValue {
  pushToast: (input: ToastOptions) => string;
  updateToast: (id: string, input: ToastOptions) => void;
  removeToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

/** Shared toast API for form saves, sends, deletes, and client-side fetches. */
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used inside ToastProvider");
  }
  return ctx;
}

const TOAST_STYLE: Record<ToastKind, string> = {
  loading: "border-slate-200 bg-white text-slate-700",
  success: "border-emerald-200 bg-emerald-50 text-emerald-900",
  error: "border-red-200 bg-red-50 text-red-800",
  info: "border-blue-200 bg-blue-50 text-blue-900",
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const clearTimer = useCallback((id: string) => {
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const removeToast = useCallback(
    (id: string) => {
      clearTimer(id);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    },
    [clearTimer]
  );

  const scheduleDismiss = useCallback(
    (id: string) => {
      clearTimer(id);
      const timer = setTimeout(() => {
        timers.current.delete(id);
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3500);
      timers.current.set(id, timer);
    },
    [clearTimer]
  );

  const pushToast = useCallback(
    ({ message, kind = "info" }: ToastOptions) => {
      const id = `toast-${++seq.current}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, kind }]);
      if (kind !== "loading") scheduleDismiss(id);
      return id;
    },
    [scheduleDismiss]
  );

  const updateToast = useCallback(
    (id: string, { message, kind = "info" }: ToastOptions) => {
      setToasts((prev) =>
        prev.map((t) => (t.id === id ? { ...t, message, kind } : t))
      );
      clearTimer(id);
      if (kind !== "loading") scheduleDismiss(id);
    },
    [clearTimer, scheduleDismiss]
  );

  const value = useMemo(
    () => ({ pushToast, updateToast, removeToast }),
    [pushToast, updateToast, removeToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-end gap-2 px-4 sm:bottom-6 sm:right-6 sm:left-auto sm:px-0"
        aria-live="polite"
        aria-atomic="false"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex max-w-sm items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium shadow-lg shadow-slate-900/10 ${TOAST_STYLE[toast.kind]}`}
          >
            {toast.kind === "loading" ? (
              <span
                aria-hidden="true"
                className="h-4 w-4 flex-none animate-spin rounded-full border-2 border-slate-200 border-t-blue-600"
              />
            ) : toast.kind === "success" ? (
              <span aria-hidden="true" className="text-emerald-600">
                ✓
              </span>
            ) : toast.kind === "error" ? (
              <span aria-hidden="true" className="text-red-600">
                !
              </span>
            ) : (
              <span aria-hidden="true" className="text-blue-600">
                i
              </span>
            )}
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              aria-label="Dismiss notification"
              className="ml-1 flex-none rounded px-1 text-base leading-none opacity-50 hover:opacity-100"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
