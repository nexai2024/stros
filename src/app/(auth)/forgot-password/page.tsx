import Link from "next/link";
import { BrandMark } from "@/components/brand";
import { SubmitButton } from "@/components/submit-button";
import { forgotPasswordAction } from "./actions";

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; expired?: string }>;
}) {
  const { sent, expired } = await searchParams;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100/80 text-slate-900 flex flex-col items-center justify-center px-4 py-12">
      <Link href="/" className="mb-8 flex items-center gap-2.5">
        <BrandMark className="h-9 w-9" />
        <span className="text-lg font-bold tracking-tight text-slate-900">
          Roomkey
        </span>
      </Link>

      <div className="w-full max-w-sm rounded-3xl border border-slate-200/90 bg-white p-8 shadow-xl shadow-slate-900/5">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Reset your password
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Enter your email and we will send a reset link.
          </p>
        </div>

        {expired === "1" && (
          <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm font-medium text-amber-900">
            That reset link has expired. Request a new one below.
          </div>
        )}

        {sent === "1" && !expired ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-900 leading-relaxed">
            If that email has an account, a reset link is on the way. The link
            works for one hour.
          </div>
        ) : (
          <form action={forgotPasswordAction} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Email
              </label>
              <input
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <SubmitButton
              pendingText="Sending…"
              loadingMessage="Sending reset link…"
              successMessage={null}
              className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-blue-700 transition-colors"
            >
              Send reset link
            </SubmitButton>
          </form>
        )}
      </div>

      <p className="mt-6 text-center text-sm text-slate-600">
        <Link
          href="/login"
          className="font-semibold text-blue-600 hover:text-blue-700 hover:underline"
        >
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
