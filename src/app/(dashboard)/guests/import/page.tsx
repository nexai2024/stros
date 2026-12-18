import Link from "next/link";
import { requireManager } from "@/lib/auth";
import { importGuestsAction } from "./actions";
import { SubmitButton } from "@/components/submit-button";

const inputClass =
  "w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500";

export default async function ImportGuestsPage({
  searchParams,
}: {
  searchParams: Promise<{
    created?: string;
    skipped?: string;
    invalid?: string;
    duplicate?: string;
    error?: string;
  }>;
}) {
  await requireManager();
  const params = await searchParams;

  return (
    <div className="max-w-2xl">
      <div className="mb-6">
        <Link href="/guests" className="text-sm text-blue-600 hover:underline">
          ← Back to guests
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-zinc-900">Import past guests</h1>
        <p className="text-sm text-zinc-500 mt-0.5">
          Start with a full list. Export a CSV from your PMS, a spreadsheet, or
          the guest emails you already have.
        </p>
      </div>

      {params.error === "empty" && (
        <p className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Paste some rows or choose a CSV file first.
        </p>
      )}

      {params.error === "noemail" && (
        <p className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          No email column found. Add a column named “email” or put emails in the
          first column.
        </p>
      )}

      {params.error === "file" && (
        <p className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          The file could not be read. Use a plain .csv file.
        </p>
      )}

      {params.created !== undefined && (
        <div className="mb-5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <p className="font-medium">
            {params.created} guest{params.created === "1" ? "" : "s"} added,{" "}
            {params.skipped ?? 0} skipped.
          </p>
          <p className="mt-1 text-xs text-green-700">
            Duplicate emails: {params.duplicate ?? 0}. Not a valid email:{" "}
            {params.invalid ?? 0}.
          </p>
        </div>
      )}

      <form
        action={importGuestsAction}
        className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-6"
      >
        <div>
          <label className="block text-sm font-medium text-zinc-700 mb-1">
            Upload a CSV file
          </label>
          <input
            name="file"
            type="file"
            accept=".csv,text/csv"
            className="block w-full text-sm text-zinc-600 file:mr-3 file:rounded-lg file:border-0 file:bg-zinc-100 file:px-3 file:py-2 file:text-sm file:font-medium hover:file:bg-zinc-200"
          />
        </div>

        <div className="flex items-center gap-3 text-xs text-zinc-400">
          <span className="h-px flex-1 bg-zinc-200" />
          or paste rows
          <span className="h-px flex-1 bg-zinc-200" />
        </div>

        <div>
          <label className="block text-sm font-medium text-zinc-700 mb-1">
            Paste CSV text
          </label>
          <textarea
            name="csv"
            rows={8}
            placeholder={"email,first_name,phone\nsarah@example.com,Sarah,+15551234567\nmike@example.com,Mike,"}
            className={`${inputClass} resize-y font-mono text-xs`}
          />
          <p className="mt-1 text-xs text-zinc-400">
            One row per guest. The first row is treated as a header when it has
            an “email” column. Up to 500 rows per import.
          </p>
        </div>

        <SubmitButton
          pendingText="Importing…"
          loadingMessage="Importing guests…"
          successMessage={null}
          className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
        >
          Import guests
        </SubmitButton>
      </form>

      <div className="mt-6 rounded-2xl border border-zinc-200 bg-zinc-50 p-5 text-sm text-zinc-600">
        <p className="font-medium text-zinc-900 mb-1">Where to get the list</p>
        <ul className="list-disc pl-5 space-y-1 text-xs leading-relaxed">
          <li>Your PMS or channel manager: look for “Export reservations” or “Guests CSV”.</li>
          <li>A spreadsheet you already keep for repeat guests.</li>
          <li>Guests whose email you have from past direct bookings.</li>
        </ul>
        <p className="mt-2 text-xs text-zinc-500">
          Imported guests get the source “import”. They are not emailed unless
          you start a campaign or an offer.
        </p>
      </div>
    </div>
  );
}
