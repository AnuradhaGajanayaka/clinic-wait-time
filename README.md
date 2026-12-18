# Clinic wait time

A mobile web app where patients check their clinic waiting time with their booking reference. No account, no sign-in.

This is **version 1: the patient app only**. Bookings are test data, and a plain demo page stands in for the future staff app.

## What patients see

- **Find my wait** (`/`): one box for the 6-character booking reference and a large **Show my wait** button.
- **My wait** (`/b/AB7K29`): the estimated wait, patients before you and your queue number, with **Refresh** and **Call clinic** buttons.
  - Updates live when staff check a patient in or out, refreshes every 5 minutes, and keeps the last known wait on screen if the connection drops.
  - Other states: *It's your turn*, *Consultation complete*, *Doctor starts at …*.
- **Warnings** for a wrong reference or a cancelled booking always show the clinic's phone number and a **Call clinic** button, and stay on screen.

**Estimate:** time left in the current consultation + 15 minutes for each waiting patient ahead. The queue is ordered by the time each booking was made.

## Demo

Open `/demo` (not linked from the patient app):

- **Reset demo data** rebuilds today's queue around the current time, so every state can be shown at any hour.
- **Check out current & call next**, **Check in next** and **Check out current** move a doctor's queue on. Watch an open patient screen update.

| Reference | Shows |
|---|---|
| `AB7K29` | Next in line (one patient in consultation) |
| `MV2HKF` | Waiting further back (4 before you) |
| `JMX9RT` | It's your turn |
| `KTB4MX` | Consultation complete |
| `XY8CNR` | Cancelled warning |
| `GH8QWZ` | Doctor not started yet (second doctor) |
| `ZZZZ22` | Not found warning |

Suggested script for a demo: open `MV2HKF` on a phone, then press **Check out current & call next** on `/demo` a few times on a laptop. The phone updates by itself each time.

## Run locally

```bash
npm install
npm run dev
```

Without Supabase settings the app uses built-in test data held in memory, and patient screens check for changes every 15 seconds instead of live.

## Tests

```bash
npm test
```

```bash
npm run build && npm run test:e2e
```

- `tests/unit`: queue order, wait estimate, staff actions, reference format.
- `tests/e2e`: acceptance tests 1–3 and the live behaviour, on an emulated Pixel 7. Test 1 runs on a 4× slower CPU and a ~400 kbps, 400 ms connection and must show the wait in under 30 seconds.

To run the browser tests against your own Supabase instead of the in-memory data, set the Supabase variables below and add `E2E_KEEP_ENV=1`. The tests reset the demo data.

## Deploy (Vercel + Supabase, free tiers)

1. **Import the repository in Vercel:** Add New → Project → pick `clinic-wait-time` → Deploy. It runs straight away on the in-memory test data.
2. **Add Supabase:** in the Vercel project, open **Storage** (or **Integrations**) → **Supabase** → create a free database and connect it to this project. This sets `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. **Create the tables:** in the Supabase dashboard, open **SQL Editor**, paste the contents of `supabase/migrations/20261218000000_schema.sql` and run it.
4. **Redeploy** in Vercel so the new settings apply, then open `/demo` and press **Reset demo data**.
5. **Optional:** set `DEMO_PASSWORD` in Vercel to protect `/demo`, and set the clinic details (below).

If patient screens don't update live, check that Realtime allows public channels in the Supabase dashboard (Realtime settings). Screens still refresh on the Refresh button and every 5 minutes either way.

### Settings

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_CLINIC_NAME` | Clinic name shown on every screen. Default: Sunrise Family Clinic (sample). |
| `NEXT_PUBLIC_CLINIC_PHONE` | Phone number in warnings and **Call clinic**. Default: 011 555 0100 (sample). |
| `NEXT_PUBLIC_CLINIC_ADDRESS` | Address shown in warnings. Default: 12 Lake Road, Springfield (sample). |
| `DEMO_PASSWORD` | If set, `/demo` needs this password. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Server-side database access. Set by the Vercel–Supabase integration. |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Live updates in the browser. Set by the integration. |

One deployment serves one clinic. Each clinic gets its own Vercel project, Supabase project and subdomain.

## How it is put together

- `app/page.tsx` (Find my wait) and `app/b/[ref]/page.tsx` (My wait): patient screens.
- `app/api/bookings/[ref]`: returns the wait for one reference. Holds no personal details, never cached, rate-limited per IP.
- `app/api/demo` and `app/demo`: stand-in for the staff app.
- `lib/queue.ts`: queue order and the wait estimate. `lib/actions.ts`: check-in and check-out.
- `lib/store.ts`: Supabase when configured, otherwise in-memory test data. `lib/demoData.ts`: the test data.
- `lib/live.ts`: live updates over Supabase Realtime.
- `supabase/migrations`: tables, security, and the trigger that tells waiting phones the queue changed.

**Security:** only the server reads the database, using the service role key. Row-level security blocks the public key entirely. The live-update message carries no booking data; each phone re-fetches its own wait.

## Not in version 1

The staff app and its sign-in, creating bookings, skip/no-show, "Notify me" alerts, sending booking links by SMS or WhatsApp, and other languages.
