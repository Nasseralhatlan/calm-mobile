# Calm — Occasions Request Flow (spec for backend + web)

A guest lead-capture flow: the user describes an occasion they want us to plan, and
our events team follows up. This documents the **exact UI flow, the data collected,
and the API contract** so the backend can implement it precisely and web can
replicate it 1:1.

Source of truth (mobile): [app/occasions.tsx](../app/occasions.tsx),
[components/occasions-card.tsx](../components/occasions-card.tsx),
[constants/occasions.ts](../constants/occasions.ts),
[lib/api.ts](../lib/api.ts) (`createOccasionRequest`).

---

## 1. Entry point

- On **Home**, below the "Hello {name}" greeting, a single **"Occasion services"**
  card (styled like the "continue your last search" card): a fanned photo deck, a
  **"New / جديد"** badge on the greeting row, title **"خدمة المناسبات" / "Occasion
  services"**, and copy: *"We plan your whole occasion — tell us what you want and
  we'll handle the rest."*
- Tapping the card opens the wizard at route **`/occasions`**.

---

## 2. Wizard shape

- A single screen with **4 data steps** + auth + a confirmation screen.
- **Step order:** `type → needs → guests → notes` → (login if needed) → confirmation.
- **Top:** header with a back/close button (back walks steps; closes on step 1).
- **Step indicator:** 4 equal segments; segments up to and including the current
  step are filled coral (`#F88379`), the rest are `#EDEDED`.
- **Bottom:** one full-width button. Label is **"Next / التالي"** on steps 1–3 and
  **"Send request / إرسال الطلب"** on step 4. Disabled until the step is valid;
  shows a spinner while submitting.
- **Selection styling (match search page):** outlined pills/cards that become
  **dark border (`#000`) + light-gray fill (`#F7F7F7`) + bold label** when selected.
- **RTL:** Arabic is default; everything is dir-aware. Numbers/prices stay Latin.
- **Auto-focus:** each free-text input focuses when it appears (except the notes
  box on step 4, which sits under a choice).

---

## 3. Step by step

### Step 1 — Occasion type  (`type`)
- **Intro paragraph (secondary text, top).** Tone: confident and collaborative —
  we bring ideas and plan it together. State this lightly, once; don't repeat
  "it's just ideas / not final" across steps (reads as nervous).
  > AR: "أخبرنا بما تخطط له، وسيتواصل معك فريق الفعاليات لدينا بأفكار نطوّرها معك. نصمّم وننفّذ المناسبات بجميع أحجامها وبأسعار تنافسية جداً."
  > EN: "Tell us what you're planning and our events team will reach out with ideas to shape it together. We design and deliver occasions of every size, at very competitive prices."
- **Question:** "ما نوع مناسبتك؟" / "What are we celebrating?"
- **Control:** single-select grid of 9 cards (3×3), emoji + label.
- **Options** (`key` → labels):

  | key | AR | EN | emoji |
  |---|---|---|---|
  | `birthday` | عيد ميلاد | Birthday | 🎂 |
  | `graduation` | تخرّج | Graduation | 🎓 |
  | `anniversary` | ذكرى سنوية | Anniversary | ❤️ |
  | `wedding` | زواج | Wedding | 💍 |
  | `engagement` | خطوبة | Engagement | 💐 |
  | `gathering` | تجمّع | Gathering | 🎊 |
  | `promotion` | ترقية | Promotion | 🎖️ |
  | `national_day` | اليوم الوطني | National Day | 🇸🇦 |
  | `other` | أخرى | Other | ✨ |

- **`other`** reveals a free-text field (max **80** chars) → `occasion_type_other`.
- **Valid when:** a type is selected; if `other`, the free-text is non-empty.

### Step 2 — What they have in mind  (`needs`)
- **Question:** "ما الأفكار التي تودّ إضافتها؟" / "What ideas would you love to have?"
- **Subtitle:** "اختر ما يناسبك، ونقدر نرتّب أي شيء تحتاجه." / "Pick whatever you like, and we can arrange anything."
- **Control:** multi-select chips, grouped under category headers.
- **Groups & options:**

  | group (AR / EN) | key | AR | EN | emoji |
  |---|---|---|---|---|
  | الطعام والضيافة / Food & hospitality | `coffee` | صبّابين | Coffee service | ☕ |
  | | `hospitality` | ضيافة | Hospitality | 🍽️ |
  | | `dinner` | عشاء | Dinner | 🍛 |
  | الديكور والتنسيق / Decorations | `styling` | تنسيق | Styling | 🎀 |
  | | `mirrors` | مرايا | Mirrors | 🪞 |
  | | `lighting` | إضاءات | Lighting | 💡 |
  | | `florals` | تنسيق ورد | Floral styling | 💐 |
  | الترفيه والتصوير / Entertainment & media | `photography` | تصوير | Photography | 📸 |
  | | `sound` | صوتيات | Sound | 🎵 |
  | | `dj` | دي جي | DJ | 🎧 |
  | | `activities` | فعاليات وألعاب | Activities | 🎪 |
  | غير ذلك / Other | `other` | شيء آخر | Something else | ✨ |

- **`other`** reveals a free-text field (max **300** chars) → `needs_other`.
- **Valid when:** always (this step is optional — zero selections allowed).

### Step 3 — Guest count  (`guests`)
- **Question:** "كم عدد الضيوف المتوقع؟" / "How many guests are you expecting?"
- **Control:** a **full-width, centered** numeric input (digits only, max 5 digits)
  plus quick-select preset chips: **5, 10, 20, 50, 100, 200, 300, 400, 500, 1000**.
- **Valid when:** value ≥ 1 → `guests` (integer).

### Step 4 — Venue + notes  (`notes`)
- **Question:** "هل لديك مكان لمناسبتك؟" / "Do you have a place for your occasion?"
- **Control 1:** single-select, two chips → `venue_status`:
  - `have` — "لديّ مكان بالفعل" / "I already have a place"
  - `help` — "ساعدوني في إيجاد مكان" / "Help me find a place"
- **Control 2:** label "ملاحظات إضافية (اختياري)" / "Extra notes (optional)" +
  multiline text (max **1000** chars) → `notes`.
- **Valid when:** always (both optional). Button reads **"Send request"**.

---

## 4. Auth gate

- Browsing/filling the wizard is **public**. Auth is required only to **submit**.
- On "Send request":
  - If **not** signed in → open the login screen with a flow-specific message,
    then return and auto-submit.
    - Mobile: `router.push("/login?reason=occasion")`.
    - Login copy when `reason=occasion`: title "خطوة أخيرة" / "One last step";
      subtitle "سجّل دخولك لإرسال تفاصيل مناسبتك، وسيتواصل معك فريقنا للتخطيط لها معك." /
      "Sign in to send your occasion details, and our team will reach out to plan
      it with you." (Login is phone → OTP; `distinct_id` = the Calm user UUID.)
  - If signed in → submit immediately.
- **Web:** gate submit behind login; reuse the web login with an equivalent
  "submit your request" message; resume the submit on return.

---

## 5. Confirmation

- Success screen (no step bar): 🎉 + title + body + a **"View my requests" / "عرض
  طلباتي"** button that opens the requests list (§7).
- **Title:** "شكراً! وصلتنا تفاصيلك" / "Thanks! We've got your details"
- **Body:** "سيتواصل معك فريق الفعاليات خلال دقائق بأفكار ولنبدأ التخطيط لمناسبتك معاً. يمكنك متابعة طلبك في صفحة الحجوزات." / "Our events team will reach out within minutes with ideas and to start planning your occasion together. You can follow your request in the Bookings tab."
- **Tone note:** framed as "we'll come back with ideas and plan it together," not
  "your order is done / being executed now."
- **Implication for backend:** the request must be **surfaced back to the guest** so
  they can track its status (in the Bookings tab or a dedicated list). See §7.

---

## 6. API contract  (`createOccasionRequest`)

```
POST /api/occasion-requests
Authorization: Bearer <token>          # required (guest must be signed in)
Accept-Language: ar | en               # for any server-side notifications
Content-Type: application/json
```

**Request body**

```jsonc
{
  "occasion_type": "birthday",         // enum, see below; required
  "occasion_type_other": null,         // string|null — required (non-empty) iff occasion_type == "other"
  "needs": ["coffee", "styling"],      // string[] of need keys; may be []
  "needs_other": null,                 // string|null — set iff "other" is in needs
  "guests": 50,                        // integer >= 1; required
  "venue_status": "help",              // "have" | "help" | null
  "notes": "..."                       // string|null (<= 1000 chars)
}
```

**Enums**

- `occasion_type`: `birthday | graduation | anniversary | wedding | engagement |
  gathering | promotion | national_day | other`
- `needs[]` items: `coffee | hospitality | dinner | styling | mirrors | lighting |
  florals | photography | sound | dj | activities | other`
- `venue_status`: `have | help | null`

**Field constraints** (mirror these server-side)

| field | rule |
|---|---|
| `occasion_type` | required; one of the enum |
| `occasion_type_other` | required non-empty when `occasion_type == "other"`, else null; ≤ 80 |
| `needs` | array; each item in the needs enum; may be empty |
| `needs_other` | nullable string; expected when `needs` contains `other`; ≤ 300 |
| `guests` | required integer ≥ 1 |
| `venue_status` | nullable; one of `have`/`help` |
| `notes` | nullable string; ≤ 1000 |

**Success response** — `201 Created` (LIVE). Returns the created row, same shape the
list returns, so the app **prepends it without refetching**. Answers are nested
under `details`, and **skipped answers are stripped** (absent, not null):

```jsonc
{ "id": "uuid",
  "occasion_type": "wedding",
  "details": { "needs": ["coffee","florals"], "guests": 250,
               "venue_status": "help", "notes": "…",
               "occasion_type_other": "…" },   // occasion_type_other only when type == "other"
  "status": "new",
  "status_label": "جديد",                       // already localized (see notes)
  "created_at": "2026-09-18T10:08:50+00:00" }
```

**List** — `GET /api/occasion-requests` (LIVE). Own requests only, newest first,
20/page. Same row shape as above:

```jsonc
{ "items": [ { /* row as above */ } ],
  "pagination": { "page", "per_page", "total", "last_page", "has_more" } }
```

**Errors** — standard Calm envelope. `422` `{ errors: { occasion_type: ["…"] } }`
for validation; `401` `{ "status":401, "message":"Unauthenticated.", "data":null }`.

> Envelope: the whole API wraps responses in `{ status, message, data }` and the
> client unwraps `data`. Return the objects above as `data`.

**Confirmed backend behavior (mobile relies on these):**
- `status_label` is **already localized to the user's stored locale** — no client
  dictionary. The `Accept-Language` header is ignored for it.
- Option keys are **not** whitelist-validated: a chip mobile ships before web does
  still saves rather than 422-ing (a lead beats a tidy enum).
- `details` keys are all optional (skipped answers stripped) — read defensively.
- When `occasion_type === "other"`, show `details.occasion_type_other` (the guest's
  own words), not a label.

---

## 7. Backend implementation guidance (precise)

1. **Model `occasion_request`** (belongs to the authenticated user):
   `id (uuid)`, `user_id`, `occasion_type`, `occasion_type_other`, `needs (json
   array)`, `needs_other`, `guests (int)`, `venue_status`, `notes`,
   `status (enum, default "new")`, `created_at`, `updated_at`.
   Suggested `status` values: `new | contacted | in_progress | scheduled |
   completed | canceled`.
2. **Endpoint** `POST /api/occasion-requests` (auth: Sanctum Bearer). Validate per
   §6, persist, and fire the team notification (WhatsApp/email/Slack — the guest was
   promised contact "within minutes").
3. **Track-back (DONE):** `GET /api/occasion-requests` is live and mobile now shows
   the list — reachable from an **"Occasion requests"** entry at the top of the
   Bookings tab, and the confirmation's **"View my requests"** button. Each row's
   `status_label` renders directly as a status chip.
4. **No PII beyond the account.** The request is tied to the user; contact happens
   via the account's phone. Don't require name/email in the payload.

**Current client behavior:** the endpoint is live, so submit now uses **real error
handling** — it shows the confirmation only on `201`, surfaces the `422` field
message inline, and re-opens login on `401` then resumes. A successful create is
prepended to the local list, so the requests screen shows it without a refetch.

---

## 8. Web replication checklist

- Same 4 steps, same **option keys** (copy `constants/occasions.ts` verbatim so
  keys match across platforms), same payload and enums.
- Same validation gates (type required; guests ≥ 1; other fields optional; `other`
  reveals free-text).
- Same auth gate at submit, with the "submit your request" login variant, resuming
  the submit on return.
- Same confirmation copy incl. the "track in Bookings" line.
- RTL-first, Arabic default; selection controls styled like the site's existing
  type/amenity selectors; guest-count input full-width/centered; step indicator.
- Send the identical `POST /api/occasion-requests` body.

---

*Generated from the mobile implementation. If the code and this doc disagree, the
code wins — update this doc.*
