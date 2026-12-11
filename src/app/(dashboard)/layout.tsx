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
    <div className="flex h-screen">
      <Sidebar
        orgName={org.name}
        role={member.role}
        enabledModules={org.modules}
        properties={properties.map((p) => ({ id: p.id, name: p.name }))}
      />
      <main className="flex-1 overflow-y-auto bg-zinc-50 p-6 md:p-8">
        {children}
      </main>
    </div>
  );
}
