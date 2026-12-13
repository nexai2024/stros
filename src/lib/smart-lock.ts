/**
 * Smart lock access code provisioning.
 * Generates time-bound 6-digit access codes for direct bookings.
 * When SEAM_API_KEY and a Seam device ID are configured, provisions the code
 * directly on August / Yale / Schlage / SmartThings locks via Seam REST API.
 */

export function generatePinCode(): string {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return String(100000 + (bytes[0] % 900000));
}

export async function provisionDoorCode({
  provider,
  deviceId,
  guestName,
  startsAt,
  endsAt,
}: {
  provider: string | null | undefined;
  deviceId: string | null | undefined;
  guestName: string;
  startsAt: Date;
  endsAt: Date;
}): Promise<{ code: string; syncedToLock: boolean }> {
  const code = generatePinCode();
  const seamKey = process.env.SEAM_API_KEY;

  if (provider === "seam" && deviceId && seamKey) {
    try {
      const res = await fetch("https://connect.getseam.com/access_codes/create", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${seamKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          device_id: deviceId,
          name: `Roomkey: ${guestName}`.slice(0, 60),
          code,
          starts_at: startsAt.toISOString(),
          ends_at: endsAt.toISOString(),
        }),
      });
      if (res.ok) {
        return { code, syncedToLock: true };
      }
    } catch (err) {
      console.warn("[smart-lock] Seam provisioning failed, using manual code:", err);
    }
  }

  return { code, syncedToLock: false };
}
