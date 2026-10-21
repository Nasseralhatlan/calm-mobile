# Calm — Analytics Event Catalog (mobile, normalized)

PostHog, EU region. Events only (autocapture off, no session replay). Every event
carries the super property **`platform`** = `app_ios | app_android`. `distinct_id`
is the Calm user UUID (identify on OTP verify + app start; reset on logout).

**Naming:** `namespace:action`. Variants are one event + a property (e.g. both
"search start top/bottom" → `search:open` with `{ source }`). Web should emit the
**same strings**. Source of truth: [constants/analytics-events.ts](../constants/analytics-events.ts).

**Conventions**
- **once/session flags** (`scroll:*`, `end:*`, `scroll:feed`) fire at most once per
  scroller/direction per session — they'd otherwise fire on every frame.
- **No PII:** never send the phone number, name, or email. `login:*` carry no
  identifier. `occasion:submit` sends the structured request only + `has_notes`.
- Array properties are sent as comma-joined strings.

---

## Catalog

### Home
| Event | Props | Fires when |
|---|---|---|
| `view:home` | — | home shown |
| `click:category` | `type` | a place-type tile tapped |
| `click:view_all` | `section` (`home_list`) | a curated list "view all" |
| `scroll:feed` | `surface:home`, `direction` | home feed scrolled (once/dir) |
| `search:open` | `source` (`home_pill`｜`home_fab`｜`home_category`) | search opened from home |

### Search
| Event | Props | Fires when |
|---|---|---|
| `search:open` | `source` | search sheet opened (also `results` source) |
| `search:submit` | `city_id, place_type_ids, city_area_ids, amenity_ids, price_min, price_max, guests, check_in, check_out` | "Search" tapped |
| `search:close` | — | search dismissed without searching |

### Results
| Event | Props | Fires when |
|---|---|---|
| `view:results` | `city_id, check_in, check_out, guests, results_count` | results shown (first page loaded) |
| `results:back` | — | back to home from results |
| `filter:open` | — | filter icon tapped |
| `filter:apply` | `city_id, place_type_ids, city_area_ids, amenity_ids, price_min, price_max, guests` | filters applied |
| `filter:close` | — | filters dismissed via ✕ |
| `scroll:results` | — | results list first scrolled (once/search) |
| `scroll:feed` | `surface:results`, `direction` | results scroll direction (once/dir) |
| `end:results` | — | last page reached, nothing more to load |
| `scroll:photos` | `place_id, surface:card` | a result card's photo carousel swiped |
| `click:like` | `place_id, liked` | heart tapped (any surface) |

### Place detail
| Event | Props | Fires when |
|---|---|---|
| `view:place` | `place_id, price_sar, source` (`home`｜`results`｜`external`) | listing shown |
| `scroll:photos` | `place_id, surface:detail` | hero carousel swiped |
| `click:view_all` | `section` (`photos`｜`space_images`｜`description`｜`amenities`｜`reviews`｜`day_prices`), `place_id` | a section "view all"/show-more |
| `scroll:feed` | `surface:place`, `direction` | detail scrolled (once/dir) |
| `end:place` | `place_id` | scrolled to the bottom of the detail |
| `click:share` | `place_id` | share tapped |
| `click:like` | `place_id, liked` | heart tapped |
| `click:reserve` | `place_id, price_sar` | Reserve tapped |
| `view:dates` | `place_id` | the date picker shown |

### Photos
| Event | Props | Fires when |
|---|---|---|
| `click:view_all` | `section:photos` | opened the gallery |
| `scroll:feed` | `surface:gallery`, `direction` | gallery scrolled (once/dir) |
| `photo:open` | `place_id` | a photo opened fullscreen |
| `scroll:photos` | `place_id, surface:viewer` | fullscreen viewer swiped |
| `end:photos` | `place_id` | reached the last photo in the gallery |

### Checkout
| Event | Props | Fires when |
|---|---|---|
| `view:checkout` | `place_id, total_sar, nights` | summary shown (quote loaded) |
| `checkout:cancel` | `place_id` | leave-checkout tapped |
| `click:continue_checkout` | `place_id` | "Continue to payment" tapped |
| `apply:promo_code` | `place_id`, `code` | A promo code applied on the checkout (refusals aren't tracked) |
| `click:pay` | `booking_reference, total_sar` | booking created, opening payment |

### Auth
| Event | Props | Fires when |
|---|---|---|
| `login:open` | `reason` (`occasion`｜`generic`) | login shown |
| `login:otp_sent` | — | OTP requested (no number) |
| `login:otp_submit` | — | OTP code submitted |

### Tabs / lists / details
| Event | Props | Fires when |
|---|---|---|
| `view:favorites` | — | Wishlist tab |
| `view:bookings` | — | Bookings tab |
| `view:status` | `booking_reference` | booking details |
| `view:account` | — | Profile tab |
| `view:occasions_list` | — | occasion-requests list |
| `view:occasion_detail` | — | occasion-request detail |

### Occasions wizard
| Event | Props | Fires when |
|---|---|---|
| `occasion:start` | — | wizard opened |
| `occasion:type` | `type` | type step completed |
| `occasion:needs` | `needs` | needs step completed |
| `occasion:guests` | `range` (`1-10`…`500+`) | guest-count step completed |
| `occasion:submit` | `occasion_type, needs, guests, guests_range, venue_status, has_notes` | request submitted (201) |

---

## Coverage of the original list

| Original item | Normalized event |
|---|---|
| view home | `view:home` |
| home click type | `click:category {type}` |
| home list scroll | `scroll:feed {home}` |
| home list view all | `click:view_all {home_list}` |
| search start (top) / (bottom) | `search:open {home_pill}` / `{home_fab}` |
| searched (data in body) | `search:submit {…}` |
| search closed | `search:close` |
| search results view | `view:results {…, results_count}` |
| search result back | `results:back` |
| search result filter click | `filter:open` |
| search result filter (data) | `filter:apply {…}` |
| search result filter close | `filter:close` |
| search result scroll down / up | `scroll:results` / `scroll:feed {results,up}` |
| search result scroll images (which place) | `scroll:photos {place_id, card}` |
| search result end reached | `end:results` |
| search result like | `click:like {place_id}` |
| place view | `view:place {…}` |
| place images scroll left/right | `scroll:photos {detail}` |
| place images view all | `click:view_all {photos}` |
| place images view all scroll down / up | `scroll:feed {gallery}` |
| place images view full | `photo:open {place_id}` |
| place images view full scroll | `scroll:photos {viewer}` |
| place click share | `click:share` |
| place click like | `click:like` |
| place view scroll down / up | `scroll:feed {place}` |
| place description click view all | `click:view_all {description}` |
| places section images click view all | `click:view_all {space_images}` |
| place amenities click view all | `click:view_all {amenities}` |
| place rates click view all | `click:view_all {day_prices}` |
| place view end reached | `end:place` |
| place click reserve | `click:reserve {…}` |
| place reserve pick dates | `view:dates {place_id}` |
| checkout summary view | `view:checkout {…}` |
| checkout summary cancel clicked | `checkout:cancel` |
| continue checkout clicked | `click:continue_checkout` |
| login modal open | `login:open {reason}` |
| login number entered + otp sent | `login:otp_sent` |
| login enter otp | `login:otp_submit` |
| view favourites | `view:favorites` |
| view bookings | `view:bookings` |
| view booking details | `view:status {booking_reference}` |
| view occasions list | `view:occasions_list` |
| view occasions details | `view:occasion_detail` |
| view account | `view:account` |
| occasion services start | `occasion:start` |
| occasion type next (type) | `occasion:type {type}` |
| occasion ideas next (ideas) | `occasion:needs {needs}` |
| occasion guest count next (count) | `occasion:guests {range}` |
| occasion request submitted (data) | `occasion:submit {…}` |

Plus one payment event the backend already emits from the Moyasar webhook —
`payment_completed` is **not** sent by the app (server-side, source of truth).
