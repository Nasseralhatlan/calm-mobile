/**
 * Single source of truth for every PostHog event name and target string.
 *
 * The Calm WEB app should emit the SAME strings so cross-platform funnels line up.
 * Naming scheme: `namespace:action`, lower_snake for multi-word actions. Variants
 * are collapsed into ONE event with a property (e.g. both "search start top" and
 * "search start bottom" → `search:open` with `{ source }`) — normalize by
 * property, not by inventing new names.
 *
 * Coverage map (mobile behaviours → event):
 *   home                 view:home · click:category · scroll:feed{home} · click:view_all{home_list}
 *   search entry         search:open{source} · search:submit · search:close
 *   results              view:results · results:back · filter:open · filter:apply · filter:close
 *                        scroll:results · scroll:feed{results,up} · end:results
 *                        scroll:photos{results} · click:like
 *   place                view:place · scroll:photos{detail} · click:view_all{section}
 *                        scroll:feed{place} · end:place · click:share · click:like
 *                        click:reserve · view:dates
 *   photos               click:view_all{photos} · scroll:feed{gallery} · photo:open · scroll:photos{viewer}
 *   checkout             view:checkout · checkout:cancel · click:continue_checkout · click:pay
 *   auth                 login:open · login:otp_sent · login:otp_submit
 *   tabs / lists         view:favorites · view:bookings · view:status · view:account
 *                        view:occasions_list · view:occasion_detail
 *   occasions wizard     occasion:start · occasion:type · occasion:needs · occasion:guests · occasion:submit
 */
export const AnalyticsEvent = {
    // ---- Home ----
    viewHome: "view:home",
    clickCategory: "click:category", // { type }
    clickViewAll: "click:view_all", // { section, id? }

    // ---- Search ----
    searchOpen: "search:open", // { source }
    searchSubmit: "search:submit", // { city_id, place_type_ids, city_area_ids, amenity_ids, price_min, price_max, guests, check_in, check_out }
    searchClose: "search:close",

    // ---- Results ----
    viewResults: "view:results", // { city_id, check_in, check_out, guests, results_count }
    resultsBack: "results:back",
    filterOpen: "filter:open",
    filterApply: "filter:apply", // { city_id, place_type_ids, city_area_ids, amenity_ids, price_min, price_max, guests }
    filterClose: "filter:close",
    scrollResults: "scroll:results",
    endResults: "end:results",

    // ---- Place ----
    viewPlace: "view:place", // { place_id, price_sar, source }
    scrollPhotos: "scroll:photos", // { place_id, surface }
    endPhotos: "end:photos", // { place_id }
    endPlace: "end:place", // { place_id }
    photoOpen: "photo:open", // { place_id }
    clickShare: "click:share", // { place_id }
    clickLike: "click:like", // { place_id, liked }
    clickReserve: "click:reserve", // { place_id, price_sar }
    viewDates: "view:dates", // { place_id }

    // ---- Cross-surface ----
    scrollFeed: "scroll:feed", // { surface, direction } — once per surface+direction/session

    // ---- Checkout ----
    viewCheckout: "view:checkout", // { place_id, total_sar, nights }
    checkoutCancel: "checkout:cancel", // { place_id }
    clickContinueCheckout: "click:continue_checkout", // { place_id }
    applyPromoCode: "apply:promo_code", // { place_id, code } — only when the code applied
    clickPay: "click:pay", // { booking_reference, total_sar }

    // ---- Auth ----
    loginOpen: "login:open", // { reason? }  (never the phone number)
    loginOtpSent: "login:otp_sent", // (never the phone number)
    loginOtpSubmit: "login:otp_submit",

    // ---- Tabs / lists / details ----
    viewFavorites: "view:favorites",
    viewBookings: "view:bookings",
    viewStatus: "view:status", // { booking_reference }  (booking details)
    viewAccount: "view:account",
    viewOccasionsList: "view:occasions_list",
    viewOccasionDetail: "view:occasion_detail",

    // ---- Occasions wizard ----
    occasionStart: "occasion:start",
    occasionType: "occasion:type", // { type }
    occasionNeeds: "occasion:needs", // { needs }
    occasionGuests: "occasion:guests", // { range }
    occasionSubmit: "occasion:submit", // { occasion_type, needs, guests, guests_range, venue_status, has_notes }
} as const;

export type AnalyticsEventName =
    (typeof AnalyticsEvent)[keyof typeof AnalyticsEvent];

// Super property registered once at init so every event carries it. Lets web
// (web_*) and app funnels be sliced by platform.
export const SUPER_PROP_PLATFORM = "platform";
export const PLATFORM_IOS = "app_ios";
export const PLATFORM_ANDROID = "app_android";

// `source` on view:place — how the user reached the listing.
export const PlaceSource = {
    home: "home",
    results: "results",
    // Arrived via a deep/share link (cold entry, no in-app back stack).
    external: "external",
} as const;
export type PlaceSourceValue = (typeof PlaceSource)[keyof typeof PlaceSource];
