import Link from "next/link";
import { db } from "@/prisma/db";
import { getCurrentUser } from "@/lib/auth";
import { acceptInviteAction } from "./actions";

export default async function JoinPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const invite = await db.orm.public.Invite.where({ token }).first();
  const user = await getCurrentUser();

  if (!invite) {
    return (
      <Message title="Invite not found" body="Ask the host for a new invite link." />
    );
  }

  if (invite.acceptedAt) {
    return (
      <Message
        title="Invite already used"
        body="This invite is already accepted. Sign in to open your workspace."
      />
    );
  }

  if (invite.expiresAt < new Date()) {
    return (
      <Message
        title="Invite expired"
        body="Invites work for 7 days. Ask the host for a new one."
      />
    );
  }

  const org = await db.orm.public.Organization.where({
    id: invite.organizationId,
  }).first();

  if (!user) {
    const next = encodeURIComponent(`/join/${token}`);
    return (
      <Message
        title={`Join ${org?.name ?? "the workspace"}`}
        body={`You are invited as ${invite.role}. Sign in or create an account with ${invite.email}.`}
      >
        <div className="mt-6 space-y-3">
          <Link
            href={`/login?next=${next}`}
            className="block w-full rounded-lg bg-blue-600 px-5 py-2.5 text-center text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
          >
            Sign in
          </Link>
          <Link
            href={`/register?next=${next}`}
            className="block w-full rounded-lg border border-zinc-200 px-5 py-2.5 text-center text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
          >
            Create an account
          </Link>
        </div>
      </Message>
    );
  }

  return (
    <Message
      title={`Join ${org?.name ?? "the workspace"}`}
      body={`You are signed in as ${user.email}. Accept to work in this workspace as ${invite.role}.`}
    >
      <form action={acceptInviteAction} className="mt-6">
        <input type="hidden" name="token" value={token} />
        <button
          type="submit"
          className="w-full rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
        >
          Accept invite
        </button>
      </form>
    </Message>
  );
}

function Message({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold text-zinc-900">{title}</h1>
          <p className="mt-2 text-sm text-zinc-500 leading-relaxed">{body}</p>
        </div>
        {children}
      </div>
    </div>
  );
}
