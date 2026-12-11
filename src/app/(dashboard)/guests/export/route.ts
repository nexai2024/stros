import { NextResponse } from "next/server";
import { db } from "@/prisma/db";
import { getCurrentMembership, canManage } from "@/lib/auth";
import { csvCell } from "@/lib/csv";

export const dynamic = "force-dynamic";

export async function GET() {
  const membership = await getCurrentMembership();
  if (!membership) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!canManage(membership.member.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { org } = membership;

  const guests = await db.orm.public.Guest.where({ organizationId: org.id })
    .orderBy((g) => g.createdAt.desc())
    .all();

  const header = [
    "email",
    "first_name",
    "last_name",
    "phone",
    "source",
    "created_at",
    "opted_out",
  ];

  const rows = guests.map((g) =>
    [
      g.email,
      g.firstName,
      g.lastName,
      g.phone,
      g.source,
      g.createdAt,
      g.optOutAt ? "yes" : "no",
    ]
      .map(csvCell)
      .join(",")
  );

  const csv = [header.join(","), ...rows].join("\r\n");
  const stamp = new Date().toISOString().slice(0, 10);

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="guests-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
