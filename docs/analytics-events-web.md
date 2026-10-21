# Calm Web — Event Tracking to Implement

Implement these PostHog events on the web app so **web + mobile funnels join**.
Match the event **names and property names exactly** (mobile already emits them).

## Setup
- **SDK:** `posthog-js`.
- **Host:** `https://eu.i.posthog.com` (EU — the US endpoint rejects the key).
- **Project key:** `phc_CEtfemeSbkqYFae2wkyAd8kcGsAvZ6vXHPdbJ4fvzv3w` (one project, web + mobile).
- **Config:** `person_profiles: 'identified_only'`. Autocapture is your call; the events below are required regardless.
- **Super property (register once):** `platform = "web"`. *(Mobile uses `app_ios` / `app_android`; this is the only value that differs across platforms.)*

## Identity (critical for cross-platform joins)
- `identify(userUuid)` on login **and** on page load when already signed in.
- `reset()` on logout.
- **`distinct_id` MUST be the Calm user UUID** — the same id the app and backend use. Do not use an email/phone/anonymous id as the identity.

## Rules
- **Once-per-session flags** — `scroll:*`, `end:*`, `scroll:feed` fire at most once per scroller (or scroller+direction) per session.
- **No PII** — never send phone / name / email. `login:*` carry no identifier. `occasion:submit` sends structured fields + `has_notes` (a boolean), never the free-text notes as an identifier.
- Send array properties as **comma-joined strings** (e.g. `place_type_ids: "a,b"`), matching mobile.

## Events

### Home / Search / Results
| Event | Properties |
|---|---|
| `view:home` | — |
| `click:category` | `type` |
| `click:view_all` | `section` (`home_list`, `description`, `amenities`, `reviews`, `space_images`, `day_prices`, `photos`) |
| `search:open` | `source` (your web entry labels, e.g. `nav`, `hero`) |
| `search:submit` | `city_id, place_type_ids, city_area_ids, amenity_ids, price_min, price_max, guests, check_in, check_out` |
| `search:close` | — |
| `view:results` | `city_id, check_in, check_out, guests, results_count` |
| `results:back` | — |
| `filter:open` / `filter:close` | — |
| `filter:apply` | `city_id, place_type_ids, city_area_ids, amenity_ids, price_min, price_max, guests` |
| `scroll:results` / `end:results` | — |
| `click:like` | `place_id, liked` |

### Place / Photos
| Event | Properties |
|---|---|
| `view:place` | `place_id, price_sar, source` (`home` \| `results` \| `external`) |
| `scroll:photos` | `place_id, surface` (`card`, `detail`, `gallery`, `viewer`) |
| `end:photos` | `place_id` |
| `photo:open` | `place_id` |
| `click:share` | `place_id` |
| `click:reserve` | `place_id, price_sar` |
| `view:dates` | `place_id` |
| `end:place` | `place_id` |

### Checkout / Auth
| Event | Properties |
|---|---|
| `view:checkout` | `place_id, total_sar, nights` |
| `checkout:cancel` | `place_id` |
| `click:continue_checkout` | `place_id` |
| `click:pay` | `booking_reference, total_sar` |
| `login:open` | `reason` (e.g. `occasion`, `generic`) |
| `login:otp_sent` | — |
| `login:otp_submit` | — |

### Tabs / lists / details
| Event | Properties |
|---|---|
| `view:favorites` · `view:bookings` · `view:account` | — |
| `view:status` | `booking_reference` |
| `view:occasions_list` · `view:occasion_detail` | — |

### Occasions wizard
| Event | Properties |
|---|---|
| `occasion:start` | — |
| `occasion:type` | `type` |
| `occasion:needs` | `needs` |
| `occasion:guests` | `range` (`1-10`, `11-25`, `26-50`, `51-100`, `101-200`, `201-500`, `500+`) |
| `occasion:submit` | `occasion_type, needs, guests, guests_range, venue_status, has_notes` |

## Web-specific notes
- **`scroll:feed` `{surface, direction}`** is a mobile diagnostic (feed scroll up/down). Implement only if you track it; safe to skip on web.
- Skip any event whose surface doesn't exist on web (e.g. `scroll:photos{surface:viewer}` if there's no fullscreen viewer).
- **Must-match funnel spine:** `view:home → search:submit → view:results → view:place → click:reserve → view:checkout → click:pay`, plus the full `occasion:*` funnel.
- **Do NOT** emit `payment_completed` — the backend sends that from the Moyasar webhook (source of truth).
