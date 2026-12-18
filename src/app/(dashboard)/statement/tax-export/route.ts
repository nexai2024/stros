import { NextResponse } from "next/server";
import { db } from "@/prisma/db";
import { getCurrentMembership, canManage } from "@/lib/auth";
import { csvCell } from "@/lib/csv";

export const dynamic = "force-dynamic";

/** Tax included in a booking total at a whole-percent rate. */
function taxIncludedInTotal(totalCents: number, ratePercent: number): number {
  if (ratePercent <= 0) return 0;
  return Math.round((totalCents * ratePercent) / (100 + ratePercent));
}

function monthKey(date: Date): string {
  const d = new Date(date);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function GET(req: Request) {
  const membership = await getCurrentMembership();
  if (!membership) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!canManage(membership.member.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { org } = membership;
  const yearParam = new URL(req.url).searchParams.get("year");

  const [properties, bookings] = await Promise.all([
    db.orm.public.Property.where({ organizationId: org.id })
      .orderBy((p) => p.createdAt.asc())
      .all(),
    db.orm.public.Booking.where({ organizationId: org.id, status: "confirmed" }).all(),
  ]);

  const propertyById = new Map(properties.map((p) => [p.id, p]));
  const groups = new Map<
    string,
    {
      month: string;
      property: string;
      rate: number;
      taxableCents: number;
      taxCents: number;
      bookings: number;
    }
  >();

  for (const booking of bookings) {
    const property = propertyById.get(booking.propertyId);
    if (!property) continue;

    const rate = property.taxRatePercent;
    if (rate <= 0) continue;

    const month = monthKey(new Date(booking.checkIn));
    if (yearParam && month.slice(0, 4) !== yearParam) continue;

    const taxCents = taxIncludedInTotal(booking.totalAmount, rate);
    if (taxCents <= 0) continue;

    const key = `${month}|${property.id}`;
    const group =
      groups.get(key) ??
      {
        month,
        property: property.name,
        rate,
        taxableCents: 0,
        taxCents: 0,
        bookings: 0,
      };
    group.taxableCents += booking.totalAmount - taxCents;
    group.taxCents += taxCents;
    group.bookings += 1;
    groups.set(key, group);
  }

  const rows = [...groups.values()].sort(
    (a, b) => a.month.localeCompare(b.month) || a.property.localeCompare(b.property)
  );

  const header = [
    "month",
    "property",
    "tax_rate_percent",
    "taxable_revenue_usd",
    "tax_collected_usd",
    "bookings",
  ];

  const body = rows.map((r) =>
    [
      r.month,
      r.property,
      r.rate,
      (r.taxableCents / 100).toFixed(2),
      (r.taxCents / 100).toFixed(2),
      r.bookings,
    ]
      .map(csvCell)
      .join(",")
  );

  const csv = [header.join(","), ...body].join("\r\n");
  const stamp = new Date().toISOString().slice(0, 10);
  const suffix = yearParam ? `-${yearParam}` : "";

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="lodging-tax${suffix}-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
