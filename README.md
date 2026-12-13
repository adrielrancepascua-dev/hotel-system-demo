# Demo Hotel Operations Suite

Philippine small-hotel front desk demo. Amounts in **PHP (₱)**.

Built for **one person at the reception desk** — not for housekeeping on a tablet. HK still gets told by radio / Messenger; the desk updates room status afterward so the board matches reality.

## How a real shift uses it

1. **Check in** — tap a Ready room → guest name + **Overnight** (nights) or **Short time** (3 / 6 / 12 hrs). Key deposit is one checkbox; valid ID (type + last 4) is optional under More details.
2. **During stay** — add charges (extra person, extra bed, towels, late checkout). Short-time rooms show a countdown on the board and a **+1 hour** button.
3. **Check out** — apply **Senior / PWD** discount if needed (VAT removed on their share, then 20% off; ID no. required). Tap Cash / GCash / Maya / Card / Bank and type the **ref no.** from their screenshot. Paying less than the balance records a part-payment, so cash + GCash splits just work. You're reminded to return the key deposit. Room flips to **Dirty**.
4. **When HK says done** — tap **Ready to sell**. No HK login required.
5. **Shift handover** — Reports shows today's collections per method and the cash that should be in the drawer (payments + deposits held).

## Make it yours

Edit `HOTEL` in `src/lib/constants.ts`: WiFi, checkout time, key deposit, and your Facebook Page / Viber number. The guest page's Messenger and Viber buttons (with the room number pre-typed) only appear once those are filled in. Short-time packages and extra-hour rates live in `ROOM_TYPES` in `src/lib/demo.ts`.

## Routes

| Route | Who |
|-------|-----|
| `/ops` | Front desk home (default) |
| `/reservations` | Future bookings |
| `/reports` | Owner glance (ADR / RevPAR) |
| `/billing/[id]` | Full receipt if needed |
| `/room/[n]` | Guest QR demo |
| `/requests` | Optional guest asks list |

## Run

```bash
npm install
npm run dev
```

Open `http://localhost:3000` → redirects to Front Desk.
