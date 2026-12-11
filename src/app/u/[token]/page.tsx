import { db } from "@/prisma/db";
import { optOutAction } from "./actions";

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
          <p className="text-4xl mb-4">🔗</p>
          <h1 className="text-xl font-bold text-zinc-900 mb-2">
            This link is not valid
          </h1>
          <p className="text-sm text-zinc-500 leading-relaxed">
            The unsubscribe link may be old or copied wrong. Reply to any email
            from your host and ask them to remove you from the list.
          </p>
        </div>
      </div>
    );
  }

  if (guest.optOutAt) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="w-full max-w-sm text-center">
          <p className="text-4xl mb-4">✅</p>
          <h1 className="text-xl font-bold text-zinc-900 mb-2">
            You are unsubscribed
          </h1>
          <p className="text-sm text-zinc-500 leading-relaxed">
            You will not get follow-up or repeat-stay emails. Your Wi-Fi access
            and any current booking do not change.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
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
          <button
            type="submit"
            className="w-full rounded-xl bg-zinc-900 px-4 py-3 text-sm font-semibold text-white hover:bg-zinc-800 transition-colors"
          >
            Unsubscribe me
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-zinc-400">
          Changed your mind? Close this page.
        </p>
      </div>
    </div>
  );
}
