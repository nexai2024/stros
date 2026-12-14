# Roomkey

Wi-Fi QR capture and repeat-booking tools for small short-term rental hosts.

Guests scan a QR code at the property, enter their email, and get the Wi-Fi password.
The host keeps the email and sends the repeat-stay offer.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Environment

| Variable | Use |
| --- | --- |
| `DATABASE_URL` | Postgres connection string. Required. |
| `NEXT_PUBLIC_APP_URL` | Public base URL used in QR codes and email links. |
| `RESEND_API_KEY` | Sends guest and host email. |
| `RESEND_FROM_EMAIL` | From address. Must be a verified domain. |
| `CRON_SECRET` | Protects the cron routes. |
| `STRIPE_SECRET_KEY` | Direct-booking deposits and plans. |
| `STRIPE_WEBHOOK_SECRET` | Verifies Stripe callbacks. |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` | Host SMS alerts. |

## Database

The schema lives in `src/prisma/contract.prisma` (Prisma 8 contract file).

```bash
npm run contract:emit   # regenerate the client types
npx prisma db update    # apply the contract to the database
```

## Brand files

- `public/brand/roomkey-mark.png` — logo mark, clear background.
- `public/brand/roomkey-lockup.png` — mark with the wordmark.
- `src/app/icon.png` — browser tab icon.

## Checks

```bash
npx tsc --noEmit
npm run build
```
# os-roomkey-early-access
