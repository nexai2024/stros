import Link from "next/link";
import { BrandMark } from "@/components/brand";
import { SubmitButton } from "@/components/submit-button";
import { db } from "@/prisma/db";
import { optOutAction } from "./actions";

function PoweredBy() {
  return (
    <p className="mt-8 text-center text-[11px] text-slate-400">
      Powered by{" "}
      <Link href="/" className="font-semibold text-slate-500 hover:text-slate-700">
        Roomkey
      </Link>
    </p>
  );
}

export default async function UnsubscribePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const guest = await db.orm.public.Guest.where({
    unsubscribeToken: token,
  }).first();

  if (!guest) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="w-full max-w-sm text-center">
          <div className="mb-6 flex justify-center">
            <BrandMark className="h-8 w-8" />
          </div>
          <p className="text-4xl mb-4">🔗</p>
          <h1 className="text-xl font-bold text-zinc-900 mb-2">
            This link is not valid
          </h1>
          <p className="text-sm text-zinc-500 leading-relaxed">
            The unsubscribe link may be old or copied wrong. Reply to any email
            from your host and ask them to remove you from the list.
          </p>
          <PoweredBy />
        </div>
      </div>
    );
  }

  if (guest.optOutAt) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="w-full max-w-sm text-center">
          <div className="mb-6 flex justify-center">
            <BrandMark className="h-8 w-8" />
          </div>
          <p className="text-4xl mb-4">✅</p>
          <h1 className="text-xl font-bold text-zinc-900 mb-2">
            You are unsubscribed
          </h1>
          <p className="text-sm text-zinc-500 leading-relaxed">
            You will not get follow-up or repeat-stay emails. Your Wi-Fi access
            and any current booking do not change.
          </p>
          <PoweredBy />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <BrandMark className="h-8 w-8" />
        </div>
        <div className="text-center mb-6">
          <p className="text-4xl mb-4">📭</p>
          <h1 className="text-xl font-bold text-zinc-900 mb-2">
            Stop these emails?
          </h1>
          <p className="text-sm text-zinc-500 leading-relaxed">
            You will stop getting thank-you notes, local tips and repeat-stay
            offers from this host. Your Wi-Fi access stays the same.
          </p>
        </div>

        <form action={optOutAction}>
          <input type="hidden" name="token" value={token} />
          <SubmitButton
            pendingText="Unsubscribing…"
            loadingMessage="Updating your preferences…"
            successMessage={null}
            className="w-full rounded-xl bg-zinc-900 px-4 py-3 text-sm font-semibold text-white hover:bg-zinc-800 transition-colors"
          >
            Unsubscribe me
          </SubmitButton>
        </form>

        <p className="mt-4 text-center text-xs text-zinc-400">
          Changed your mind? Close this page.
        </p>

        <PoweredBy />
      </div>
    </div>
  );
}
