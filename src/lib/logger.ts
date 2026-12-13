/**
 * Structured logger for Roomkey.
 * Emits single-line JSON in production (friendly to Vercel / Cloudflare / Datadog)
 * and readable output in development, while redacting secrets and sensitive fields.
 */

type LogLevel = "info" | "warn" | "error";

const REDACT_KEYS = new Set([
  "password",
  "passwordhash",
  "token",
  "secret",
  "authorization",
  "cookie",
  "apikey",
  "stripe_secret_key",
  "better_auth_secret",
]);

function serializeError(err: unknown): Record<string, unknown> {
  if (err instanceof Error) {
    return {
      name: err.name,
      message: err.message,
      ...(process.env.NODE_ENV !== "production" && err.stack
        ? { stack: err.stack }
        : {}),
    };
  }
  return { message: String(err) };
}

function sanitize(meta?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    if (REDACT_KEYS.has(k.toLowerCase())) {
      out[k] = "[REDACTED]";
    } else if (v instanceof Error) {
      out[k] = serializeError(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

function emit(
  level: LogLevel,
  scope: string,
  message: string,
  meta?: Record<string, unknown>
) {
  const entry = {
    ts: new Date().toISOString(),
    level,
    scope,
    msg: message,
    ...(meta ? { meta: sanitize(meta) } : {}),
  };

  const sink =
    level === "error"
      ? console.error
      : level === "warn"
        ? console.warn
        : console.info;

  if (process.env.NODE_ENV === "production") {
    sink(JSON.stringify(entry));
  } else {
    sink(`[${scope}] ${message}`, entry.meta ?? "");
  }
}

export const logger = {
  info: (scope: string, message: string, meta?: Record<string, unknown>) =>
    emit("info", scope, message, meta),
  warn: (scope: string, message: string, meta?: Record<string, unknown>) =>
    emit("warn", scope, message, meta),
  error: (scope: string, message: string, meta?: Record<string, unknown>) =>
    emit("error", scope, message, meta),
};
