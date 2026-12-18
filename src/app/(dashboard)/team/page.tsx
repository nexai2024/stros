import { requireOwner } from "@/lib/auth";
import { db } from "@/prisma/db";
import { getRequestAppUrl } from "@/lib/app-url";
import { SubmitButton } from "@/components/submit-button";
import {
  cancelInviteAction,
  inviteMemberAction,
  removeMemberAction,
} from "./actions";

const inputClass =
  "w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";

export default async function TeamPage() {
  const { org } = await requireOwner();

  const [members, invites] = await Promise.all([
    db.orm.public.Member.where({ organizationId: org.id })
      .orderBy((m) => m.createdAt.asc())
      .all(),
    db.orm.public.Invite.where({ organizationId: org.id })
      .orderBy((i) => i.createdAt.desc())
      .all(),
  ]);

  const users = await Promise.all(
    members.map((m) => db.orm.public.User.where({ id: m.userId }).first())
  );

  const origin = await getRequestAppUrl();
  const pending = invites.filter((i) => !i.acceptedAt && i.expiresAt > new Date());

  return (
    <div className="max-w-3xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-zinc-900">Team</h1>
        <p className="text-sm text-zinc-500 mt-0.5">
          Add a cohost or cleaner. They sign in with their own email.
        </p>
      </div>

      <div className="rounded-2xl border border-zinc-200 bg-white p-5 mb-6 text-sm text-zinc-600">
        <h2 className="font-semibold text-zinc-900 mb-2">What each role can do</h2>
        <ul className="space-y-1">
          <li><strong>Owner</strong> — full access, team and settings.</li>
          <li><strong>Cohost</strong> — all guest, property and marketing pages. No team or settings.</li>
          <li><strong>Cleaner</strong> — turnover tasks and the calendar only. No guest data.</li>
        </ul>
      </div>

      <div className="rounded-2xl border border-zinc-200 bg-white p-5 mb-6">
        <h2 className="font-semibold text-zinc-900 mb-3">Members</h2>
        <ul className="divide-y divide-zinc-100">
          {members.map((m, i) => {
            const user = users[i];
            return (
              <li key={m.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-medium text-zinc-900">
                    {user?.name ?? user?.email ?? "Member"}
                  </p>
                  <p className="text-xs text-zinc-500">{user?.email}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 capitalize">
                    {m.role}
                  </span>
                  {m.role === "owner" ? null : (
                    <form action={removeMemberAction}>
                      <input type="hidden" name="memberId" value={m.id} />
                      <SubmitButton
                        pendingText="Removing…"
                        loadingMessage="Removing member…"
                        successMessage="Member removed."
                        className="text-xs text-zinc-400 hover:text-red-600 transition-colors"
                      >
                        Remove
                      </SubmitButton>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <form
        action={inviteMemberAction}
        className="rounded-2xl border border-zinc-200 bg-white p-5 mb-6 space-y-3"
      >
        <h2 className="font-semibold text-zinc-900">Invite someone</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            name="email"
            type="email"
            required
            placeholder="name@example.com"
            className={`${inputClass} sm:col-span-2`}
          />
          <select name="role" defaultValue="cohost" className={inputClass}>
            <option value="cohost">Cohost</option>
            <option value="cleaner">Cleaner</option>
          </select>
        </div>
        <SubmitButton
          pendingText="Sending…"
          loadingMessage="Sending invite…"
          successMessage="Invite sent."
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
        >
          Send invite
        </SubmitButton>
      </form>

      <div className="rounded-2xl border border-zinc-200 bg-white p-5">
        <h2 className="font-semibold text-zinc-900 mb-3">
          Pending invites ({pending.length})
        </h2>

        {pending.length === 0 ? (
          <p className="text-sm text-zinc-400">No pending invites.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {pending.map((invite) => (
              <li key={invite.id} className="py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-900">{invite.email}</p>
                    <p className="text-xs text-zinc-500 capitalize">
                      {invite.role} · expires{" "}
                      {new Date(invite.expiresAt).toLocaleDateString()}
                    </p>
                    <p className="mt-1 text-xs text-zinc-400 break-all">
                      {origin}/join/{invite.token}
                    </p>
                  </div>
                  <form action={cancelInviteAction}>
                    <input type="hidden" name="inviteId" value={invite.id} />
                    <SubmitButton
                      pendingText="Cancelling…"
                      loadingMessage="Cancelling invite…"
                      successMessage="Invite cancelled."
                      className="text-xs text-zinc-400 hover:text-red-600 transition-colors"
                    >
                      Cancel
                    </SubmitButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
