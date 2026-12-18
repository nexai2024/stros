export function PageLoading({ label = "Loading…" }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[45vh] flex-col items-center justify-center gap-3 py-16 text-slate-500"
    >
      <span
        aria-hidden="true"
        className="h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600"
      />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}
