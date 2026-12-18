import Link from "next/link";
import { BrandMark } from "@/components/brand";
import { SubmitButton } from "@/components/submit-button";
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
      >
        <div className="mt-6">
          <Link
            href="/login"
            className="block w-full rounded-xl bg-blue-600 px-5 py-2.5 text-center text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors"
          >
            Go to sign in
          </Link>
        </div>
      </Message>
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
            className="block w-full rounded-xl bg-blue-600 px-5 py-2.5 text-center text-sm font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-blue-700 transition-colors"
          >
            Sign in
          </Link>
          <Link
            href={`/register?next=${next}`}
            className="block w-full rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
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
        <SubmitButton
          pendingText="Joining…"
          loadingMessage="Accepting invite…"
          successMessage={null}
          className="w-full rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 hover:bg-blue-700 transition-colors"
        >
          Accept invite
        </SubmitButton>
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
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100/80 text-slate-900 flex flex-col items-center justify-center px-4 py-12">
      <Link href="/" className="mb-8 flex items-center gap-2.5">
        <BrandMark className="h-9 w-9" />
        <span className="text-lg font-bold tracking-tight text-slate-900">
          Roomkey
        </span>
      </Link>
      <div className="w-full max-w-sm rounded-3xl border border-slate-200/90 bg-white p-8 shadow-xl shadow-slate-900/5">
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {title}
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">{body}</p>
        </div>
        {children}
      </div>
    </div>
  );
}
