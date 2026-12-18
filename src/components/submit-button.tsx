"use client";

import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { useToast } from "./toast-provider";

interface Props extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type"> {
  children: ReactNode;
  pendingText?: string;
  loadingMessage?: string;
  /** Set to null to suppress the success toast (for redirects or sign-out). */
  successMessage?: string | null;
  /** Set to false to suppress all toasts and keep only the button state. */
  notify?: boolean;
}

/**
 * Universal submit button. Disables itself while the form action runs, shows a
 * spinner and pending label, and reports "Saving…" / "Saved." through toasts.
 * Works with Server Actions and client async form actions.
 */
export function SubmitButton({
  children,
  pendingText = "Saving…",
  loadingMessage,
  successMessage = "Saved.",
  notify = true,
  disabled,
  className,
  ...rest
}: Props) {
  const { pending } = useFormStatus();
  const { pushToast, updateToast, removeToast } = useToast();
  const toastId = useRef<string | null>(null);

  useEffect(() => {
    if (!notify) return;

    if (pending) {
      if (!toastId.current) {
        toastId.current = pushToast({
          kind: "loading",
          message: loadingMessage ?? pendingText,
        });
      }
      return;
    }

    if (toastId.current) {
      const id = toastId.current;
      toastId.current = null;
      if (successMessage === null) {
        removeToast(id);
      } else {
        updateToast(id, { kind: "success", message: successMessage });
      }
    }
  }, [
    pending,
    notify,
    loadingMessage,
    pendingText,
    successMessage,
    pushToast,
    updateToast,
    removeToast,
  ]);

  useEffect(() => {
    return () => {
      if (toastId.current) {
        const id = toastId.current;
        toastId.current = null;
        removeToast(id);
      }
    };
  }, [removeToast]);

  return (
    <button
      {...rest}
      type="submit"
      disabled={pending || disabled}
      aria-busy={pending || undefined}
      className={`${className ?? ""} ${pending ? "cursor-wait" : ""}`}
    >
      {pending ? (
        <span className="inline-flex items-center justify-center gap-2">
          <span
            aria-hidden="true"
            className="h-3.5 w-3.5 flex-none animate-spin rounded-full border-2 border-current/25 border-t-current"
          />
          {pendingText}
        </span>
      ) : (
        children
      )}
    </button>
  );
}
