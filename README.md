# Demo Hotel Operations Suite

Philippine small-hotel front desk demo. Amounts in **PHP (₱)**.

Built for **one person at the reception desk** — not for housekeeping on a tablet. HK still gets told by radio / Messenger; the desk updates room status afterward so the board matches reality.

## How a real shift uses it

1. **Check in** — tap an Available room → guest name + nights (phone optional).
2. **During stay** — add charges (towels, late fee, minibar) on the folio from the same room panel.
3. **Check out** — collect GCash/Maya/cash/card → room flips to **To clean**. Radio HK.
4. **When HK says done** — tap **Room is clean**. No HK login required.
5. **Shift handover** — room counts, who is leaving today, and guest requests are at the top of Front Desk. Each occupied room shows what is left to pay.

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
