import { requireMembership } from "@/lib/auth";
import { db } from "@/prisma/db";
import { Sidebar } from "@/components/sidebar";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { org, member } = await requireMembership();

  const properties = await db.orm.public.Property.where({
    organizationId: org.id,
  })
    .orderBy((p) => p.name.asc())
    .all();

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 text-slate-900">
      <Sidebar
        orgName={org.name}
        role={member.role}
        enabledModules={org.modules}
        properties={properties.map((p) => ({ id: p.id, name: p.name }))}
      />
      <main className="flex-1 min-w-0 overflow-y-auto px-4 py-6 sm:px-6 md:px-10 md:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
