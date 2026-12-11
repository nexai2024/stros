import { NextResponse } from "next/server";
import { db } from "@/prisma/db";
import { buildPropertyIcalFeed } from "@/lib/ical";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const cleanSlug = slug.replace(/\.ics$/i, "");

  const property = await db.orm.public.Property.where({
    slug: cleanSlug,
  }).first();

  if (!property) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  const bookings = await db.orm.public.Booking.where({
    propertyId: property.id,
    status: "confirmed",
  }).all();

  const ics = buildPropertyIcalFeed(property.name, bookings);

  return new NextResponse(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `inline; filename="${property.slug}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
