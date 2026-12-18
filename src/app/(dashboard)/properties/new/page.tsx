import Link from "next/link";
import { createPropertyAction } from "./actions";
import { SubmitButton } from "@/components/submit-button";

const ERRORS: Record<string, string> = {
  name: "Give the property a name.",
  url: "URL fields must start with http:// or https://.",
};

export default async function NewPropertyPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const message = error ? ERRORS[error] : null;

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-bold text-zinc-900 mb-6">Add Property</h1>

      {message && (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {message}
        </p>
      )}

      <form action={createPropertyAction} className="space-y-5">
        <div>
          <label className="block text-sm font-medium text-zinc-700 mb-1">
            Property name *
          </label>
          <input
            name="name"
            type="text"
            required
            placeholder="e.g. Beachside Cottage"
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-zinc-700 mb-1">
            Address
          </label>
          <input
            name="address"
            type="text"
            placeholder="123 Ocean Ave, Miami FL 33101"
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">
              Check-in time
            </label>
            <input
              name="checkInTime"
              type="time"
              defaultValue="15:00"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">
              Check-out time
            </label>
            <input
              name="checkOutTime"
              type="time"
              defaultValue="11:00"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-zinc-700 mb-1">
            Market type
          </label>
          <select
            name="marketType"
            defaultValue="drive_to"
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="drive_to">Drive-to vacation (cabin, coastal, lake, ski)</option>
            <option value="urban">Urban / one-off city stays</option>
            <option value="other">Other</option>
          </select>
          <p className="mt-1 text-xs text-zinc-400">
            Repeat bookings are high in drive-to markets and low for urban stays.
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-zinc-700 mb-1">
            Wi-Fi network name (SSID)
          </label>
          <input
            name="wifiSsid"
            type="text"
            placeholder="BeachCottage_Guest"
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-zinc-700 mb-1">
            Wi-Fi password
          </label>
          <input
            name="wifiPassword"
            type="text"
            placeholder="beachsunset2024"
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-zinc-700 mb-1">
            Direct booking URL{" "}
            <span className="text-zinc-400 font-normal">(optional)</span>
          </label>
          <input
            name="directBookingUrl"
            type="url"
            placeholder="https://yoursite.com/book"
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-zinc-700 mb-1">
            Airbnb / VRBO iCal URL{" "}
            <span className="text-zinc-400 font-normal">(optional)</span>
          </label>
          <input
            name="icalUrl"
            type="url"
            placeholder="https://www.airbnb.com/calendar/ical/..."
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <p className="mt-1 text-xs text-zinc-400">
            In Airbnb: Listing → Availability → Export Calendar
          </p>
        </div>

        <div className="flex gap-3 pt-2">
          <SubmitButton
            pendingText="Creating property…"
            loadingMessage="Creating property…"
            successMessage={null}
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
          >
            Save Property
          </SubmitButton>
          <Link
            href="/properties"
            className="rounded-lg border border-zinc-200 px-5 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
