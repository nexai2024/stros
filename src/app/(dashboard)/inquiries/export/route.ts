import { NextResponse } from "next/server";
import { db } from "@/prisma/db";
import { getCurrentMembership } from "@/lib/auth";

function cell(value: unknown) {
  const text =
    value === null || value === undefined
      ? ""
      : value instanceof Date
        ? value.toISOString()
        : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export async function GET() {
  const membership = await getCurrentMembership();
  if (!membership) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { org } = membership;

  const [inquiries, properties] = await Promise.all([
    db.orm.public.RepeatInquiry.where({ organizationId: org.id })
      .orderBy((i) => i.createdAt.desc())
      .all(),
    db.orm.public.Property.where({ organizationId: org.id }).all(),
  ]);

  const names = new Map(properties.map((p) => [p.id, p.name]));

  const header = [
    "created_at",
    "name",
    "email",
    "phone",
    "property",
    "check_in",
    "check_out",
    "guests",
    "status",
    "notes",
    "message",
  ];

  const rows = inquiries.map((i) =>
    [
      i.createdAt,
      i.name,
      i.email,
      i.phone,
      names.get(i.propertyId) ?? "",
      i.checkIn,
      i.checkOut,
      i.guests,
      i.status,
      i.notes,
      i.message,
    ]
      .map(cell)
      .join(",")
  );

  const csv = [header.join(","), ...rows].join("\r\n");
  const stamp = new Date().toISOString().slice(0, 10);

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="repeat-requests-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
