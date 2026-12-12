"use server";

import { redirect } from "next/navigation";
import { requireManager, isValidEmail } from "@/lib/auth";
import { db } from "@/prisma/db";
import { parseCsv } from "@/lib/csv";

const MAX_ROWS = 500;

function findColumn(header: string[], names: string[]) {
  return header.findIndex((cell) =>
    names.some((name) => cell === name || cell.includes(name))
  );
}

export async function importGuestsAction(formData: FormData) {
  const { org } = await requireManager();

  let text = String(formData.get("csv") ?? "");

  const uploaded = formData.get("file");
  if (
    uploaded &&
    typeof uploaded === "object" &&
    "text" in uploaded &&
    "size" in uploaded &&
    (uploaded as File).size > 0
  ) {
    try {
      text = await (uploaded as File).text();
    } catch {
      redirect("/guests/import?error=file");
    }
  }

  if (!text.trim()) redirect("/guests/import?error=empty");

  const rows = parseCsv(text);
  if (rows.length === 0) redirect("/guests/import?error=empty");

  const first = rows[0].map((cell) => cell.toLowerCase().trim());
  const headerHasEmail = first.some((cell) => cell.includes("email"));

  const dataRows = headerHasEmail ? rows.slice(1) : rows;

  const emailIndex = headerHasEmail
    ? findColumn(first, ["email"])
    : rows[0].findIndex((cell) => cell.includes("@"));

  if (emailIndex < 0) redirect("/guests/import?error=noemail");

  const firstNameIndex = headerHasEmail
    ? findColumn(first, ["first_name", "first name", "firstname"])
    : -1;
  const nameIndex = headerHasEmail
    ? findColumn(first, ["name", "guest"])
    : -1;
  const phoneIndex = headerHasEmail
    ? findColumn(first, ["phone", "mobile", "cell"])
    : -1;
  const sourceIndex = headerHasEmail
    ? findColumn(first, ["source", "channel"])
    : -1;

  const existing = await db.orm.public.Guest.where({
    organizationId: org.id,
  }).all();
  const known = new Set(
    existing
      .map((g) => g.email?.toLowerCase())
      .filter((email): email is string => Boolean(email))
  );

  let created = 0;
  let invalid = 0;
  let duplicate = 0;

  for (const row of dataRows.slice(0, MAX_ROWS)) {
    const email = (row[emailIndex] ?? "").trim().toLowerCase();

    if (!email || !isValidEmail(email)) {
      invalid++;
      continue;
    }

    if (known.has(email)) {
      duplicate++;
      continue;
    }

    let firstName: string | null = null;
    let lastName: string | null = null;

    if (firstNameIndex >= 0) {
      firstName = (row[firstNameIndex] ?? "").trim() || null;
    } else if (nameIndex >= 0) {
      const parts = (row[nameIndex] ?? "").trim().split(/\s+/);
      firstName = parts[0] || null;
      lastName = parts.slice(1).join(" ") || null;
    }

    const phone = phoneIndex >= 0 ? (row[phoneIndex] ?? "").trim() || null : null;
    const source =
      sourceIndex >= 0 ? (row[sourceIndex] ?? "").trim() || "import" : "import";

    try {
      await db.orm.public.Guest.create({
        organizationId: org.id,
        email,
        phone,
        firstName,
        lastName,
        source,
        otaMasked: false,
        notes: null,
        unsubscribeToken: null,
        optOutAt: null,
      });
      known.add(email);
      created++;
    } catch {
      // A race or a unique clash: count it as a duplicate, not a crash.
      duplicate++;
    }
  }

  const skipped = invalid + duplicate;

  redirect(
    `/guests/import?created=${created}&skipped=${skipped}&invalid=${invalid}&duplicate=${duplicate}`
  );
}
