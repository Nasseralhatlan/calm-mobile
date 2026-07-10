# Host Bookings & Calendar — API + Frontend Brief

Mobile host bookings management page with two views (Calendar + List), plus the
home highlights headline.

## Conventions (every endpoint)
- Base: `/api`. Auth: `Authorization: Bearer <jwt>` (missing/invalid → 401).
- Envelope: `{ "status": int, "message": string, "data": payload|null }` — read `data`.
- Validation: 422 `{ "data": { "errors": { "<field>": ["msg"] } } }`.
- Money: `*_minor` = integer halalas (SAR×100) for math; non-minor = whole SAR for display.
- Localization: `title`/`title_ar`/`title_en` (or `name_ar`/`name_en`) → show the app-locale one,
  falling back to canonical `title`/`name_en`.
- Dates: `*_date` = `YYYY-MM-DD` (calendar dates, no TZ math); `*_at` = ISO-8601 instants.

## 1. Calendar window — `GET /api/host/calendar`
Sparse per-day summary over a date window. Only days that have something appear in `days`.

Query (all optional): `from` (YYYY-MM-DD, default today), `to` (default from+12mo, hard-capped
from+18mo), `place_id` (uuid; omit = all host's places; not-owned → 422).

```json
{ "data": {
  "from": "2026-07-01", "to": "2027-07-01", "place_id": null,
  "days": {
    "2026-07-03": { "bookings": 2, "check_ins": 1, "check_outs": 0, "manual_block": false, "external_block": false },
    "2026-07-10": { "bookings": 0, "check_ins": 0, "check_outs": 0, "manual_block": true,  "external_block": false }
  }
}}
```
Per-day: `bookings` (occupancy count; multi-night counts on every day check-in→check-out inclusive),
`check_ins`/`check_outs` (arrival/departure dots), `manual_block` (host blocked), `external_block`
(synced external calendar — always false today; render a distinct marker now so it "just works" later).

Rendering: render the month grid yourself; missing date = free. Marker rules: booking dot if
`bookings>0`; blocked style if `manual_block`; synced style if `external_block` (a day can have
several). Windowed scroll: load an initial window (~12mo); near an edge fetch an adjacent window
(`from = last to`, `to = +12mo`) and merge `days` into a local store (respect the 18-month cap per
request). Trust `data.from`/`data.to` (server clamps). Place filter re-fetches the visible window.

## 2. Day detail — `GET /api/host/calendar/day`
Query: `date` (YYYY-MM-DD, required), `place_id` (optional; 422 if not the host's).
```json
{ "data": {
  "date": "2026-07-04", "place_id": null,
  "bookings":  [ /* Booking (§5) */ ],
  "blockings": [ { "id":"uuid","place_id":"uuid","start_date":"2026-07-01","end_date":"2026-07-05","source":"manual","reason":"Maintenance" } ]
}}
```
Mid-stay day returns the spanning booking (inclusive). Empty day → both `[]`. Blocking `source` =
`manual` (or `ical` once sync ships); `reason` may be null.

## 3. Place filter — `GET /api/host/listings` (paginated)
Populate the "filter by place" selector. Item: `id`, `title`/`title_ar`/`title_en`,
`cover_photo_url`, `price`, `max_guests`, `status`, `review_status`, counts. Shape:
`{ data: { items:[...], pagination } }`.

## 4. List + highlights
- List: `GET /api/host/bookings` → `{ data: { items:[Booking], pagination } }`. Newest first, all statuses.
- Highlights: `GET /api/host/bookings/highlights` → `{ data: { ongoing:[Booking], today:[Booking],
  upcoming:[Booking], counts:{ongoing,today,upcoming} } }`. Confirmed only; by real check-in/out times.
- Earnings: `GET /api/host/earnings` → `{ data: { currency, bookings_count, total, total_minor,
  paid, paid_minor, not_paid, not_paid_minor } }` (only place host money is exposed).

## 5. Booking object (shared)
```json
{ "id":"uuid","reference":"CB-NS479C","place_id":"uuid",
  "place": { "id":"uuid","title":"TEST 1","title_ar":"…","title_en":"…","cover_photo_url":"https://…",
    "location_url":"https://maps…", "type":{"name_en":"Chalet","name_ar":"شاليه","icon":"🏖️"},
    "city":{"name_en":"Riyadh","name_ar":"الرياض"}, "city_area":{"name_en":"North","name_ar":"شمال"} },
  "guest": { "id":"uuid","name":"Nasser","avatar_url":"https://…|null" },  // host endpoints only; NO phone (admin-only)
  "status":"confirmed",  // pending_payment|confirmed|completed|expired|canceled_by_guest|canceled_by_host|canceled_by_admin
  "start_date":"2026-06-26","end_date":"2026-07-01","check_in_time":"15:00","check_out_time":"12:00",
  "checkout_next_day":true,"checkout_at":"2026-07-02T06:00:00+00:00","guests":2,"currency":"SAR",
  "pricing":{"subtotal":6000,"vat_percentage":15,"vat":900,"total":6900,"total_minor":690000}, // guest-facing
  "payment":{"id":null,"method":null,"status":null,"url":null},
  "expires_at":null,"confirmed_at":"…","created_at":"…" }
```
`location_url` only when confirmed/completed, else null. Host earnings NOT on the booking (use /earnings).

## 6. Pagination
`{ "pagination": { "page":1,"per_page":15,"total":24,"last_page":2,"has_more":true } }`. Next: `?page=N`.
Calendar and highlights are NOT paginated.

## Edge cases
Sparse calendar (absent date = free); windowed scroll (trust data.from/to, merge client-side);
guard `place_id` to the host's own places (else 422); a stay spanning the window edge only contributes
in-window days; treat `*_date` as calendar dates; render `external_block` marker now (always false today).
