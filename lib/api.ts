// Fall back to prod so a missing/un-inlined env var never points requests at
// `undefined/api/...`. Set EXPO_PUBLIC_API_URL in .env to override (then restart
// Metro with `npx expo start -c` so the new value is inlined).
const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://calmapp.co';

let currentAuthToken: string | null = null;
// Absolute epoch-ms when the current token expires (null = unknown/none).
let currentTokenExpiresAt: number | null = null;

export function setAuthToken(token: string | null, expiresAt?: number | null) {
    currentAuthToken = token;
    currentTokenExpiresAt = token ? (expiresAt ?? null) : null;
}

export function getAuthToken(): string | null {
    return currentAuthToken;
}

// --- Auth bridge ---
// Lets this transport layer persist a refreshed token / trigger sign-out without
// importing React or SecureStore. AuthStateProvider registers the handlers.
interface AuthBridge {
    onTokenRefreshed?: (token: string, expiresIn: number | null) => void;
    onAuthExpired?: () => void;
}

let authBridge: AuthBridge | null = null;

export function setAuthBridge(bridge: AuthBridge | null) {
    authBridge = bridge;
}

// --- Mode bridge ---
// Lets the transport demote a user to guest mode when a host endpoint rejects
// them (403 = authenticated but not allowed the host role). ModeBootstrap
// registers the handler (it has the router + app-mode).
interface ModeBridge {
    onHostForbidden?: () => void;
}

let modeBridge: ModeBridge | null = null;

export function setModeBridge(bridge: ModeBridge | null) {
    modeBridge = bridge;
}

const isAuthPath = (path: string) => path.startsWith("/api/auth/");

// Single-flight token refresh: concurrent 401s share one /api/auth/refresh call.
let refreshPromise: Promise<string> | null = null;

function refreshToken(): Promise<string> {
    if (!refreshPromise) {
        refreshPromise = (async () => {
            const res = await apiPost<ApiAuthRefreshResponse>(
                "/api/auth/refresh",
                undefined,
                { _skipAuthRetry: true },
            );
            currentAuthToken = res.token;
            currentTokenExpiresAt =
                typeof res.expires_in === "number"
                    ? Date.now() + res.expires_in * 1000
                    : null;
            authBridge?.onTokenRefreshed?.(res.token, res.expires_in ?? null);
            return res.token;
        })().finally(() => {
            refreshPromise = null;
        });
    }
    return refreshPromise;
}

/**
 * Refresh the auth session now (single-flight). Used proactively on app
 * launch/foreground when the token is at/near expiry. Throws if refresh fails.
 */
export function refreshAuthSession(): Promise<string> {
    return refreshToken();
}

/** Epoch-ms the current token expires at (null if unknown). */
export function getTokenExpiresAt(): number | null {
    return currentTokenExpiresAt;
}

export interface Envelope<T> {
    status: number;
    message: string;
    data: T;
}

export class ApiError extends Error {
    constructor(
        public status: number,
        message: string,
        public payload?: unknown,
    ) {
        super(message);
        this.name = "ApiError";
    }
}

interface ApiRequestOptions {
    locale?: "ar" | "en";
    token?: string;
    signal?: AbortSignal;
    // Internal: skip the 401 auto-refresh/retry (used by the refresh call itself).
    _skipAuthRetry?: boolean;
    // Internal: marks the one allowed retry after a refresh (prevents loops).
    _retried?: boolean;
}

async function request<T>(
    method: string,
    path: string,
    body: unknown,
    opts: ApiRequestOptions,
): Promise<T> {
    const headers: Record<string, string> = {
        Accept: "application/json",
        "Accept-Language": opts.locale ?? "ar",
    };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const token = opts.token ?? currentAuthToken;
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(`${BASE_URL}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: opts.signal,
    });

    let envelope: Envelope<T> | null = null;
    try {
        envelope = (await res.json()) as Envelope<T>;
    } catch {
        throw new ApiError(res.status, `Invalid JSON from ${path}`);
    }

    const status = envelope?.status ?? res.status;
    if (!res.ok || status >= 400) {
        // Expired JWT: refresh once and replay the request transparently. Skip
        // auth endpoints and anything already retried to avoid loops. The failed
        // 401 never reached business logic, so replaying a POST is safe.
        const canRetry =
            status === 401 &&
            !opts._skipAuthRetry &&
            !opts._retried &&
            Boolean(token) &&
            !isAuthPath(path);
        if (canRetry) {
            try {
                const newToken = await refreshToken();
                return request<T>(method, path, body, {
                    ...opts,
                    token: newToken,
                    _retried: true,
                });
            } catch (e) {
                // Only tear down the session when the refresh is DEFINITIVELY
                // rejected (401). A network/timeout/5xx failure keeps the token
                // — don't sign the user out over a transient blip.
                if (e instanceof ApiError && e.status === 401) {
                    authBridge?.onAuthExpired?.();
                }
            }
        }
        // Host endpoint forbidden (wrong/revoked role): drop to guest mode.
        if (status === 403 && path.startsWith("/api/host/")) {
            modeBridge?.onHostForbidden?.();
        }
        throw new ApiError(
            status,
            envelope?.message ?? res.statusText,
            envelope?.data,
        );
    }
    return envelope.data;
}

export const apiGet = <T>(path: string, opts: ApiRequestOptions = {}) =>
    request<T>("GET", path, undefined, opts);

export const apiPost = <T>(
    path: string,
    body?: unknown,
    opts: ApiRequestOptions = {},
) => request<T>("POST", path, body ?? {}, opts);

export const apiPatch = <T>(
    path: string,
    body?: unknown,
    opts: ApiRequestOptions = {},
) => request<T>("PATCH", path, body ?? {}, opts);

export const apiPut = <T>(
    path: string,
    body?: unknown,
    opts: ApiRequestOptions = {},
) => request<T>("PUT", path, body ?? {}, opts);

export const apiDelete = <T>(path: string, opts: ApiRequestOptions = {}) =>
    request<T>("DELETE", path, undefined, opts);

// --- Home-screen response types ---

export interface ApiCountry {
    id: string;
    country_code: string;
    dial_code: string;
    name_en: string;
    name_ar: string;
    avatar: string;
}

export interface ApiCity {
    id: string;
    name_en: string;
    name_ar: string;
    avatar: string;
    country_id: string;
    // /api/cities now ships each city's areas inline (ordered by name; [] if
    // none). Other endpoints that embed a city may omit this.
    areas?: ApiCityArea[];
}

export interface ApiPlaceType {
    id: string;
    name_en: string;
    name_ar: string;
    icon: string;
}

export interface ApiCityArea {
    id: string;
    name_en: string;
    name_ar: string;
}

export type WeekDay =
    | "sunday"
    | "monday"
    | "tuesday"
    | "wednesday"
    | "thursday"
    | "friday"
    | "saturday";

export interface ApiPlacePhoto {
    id: string;
    url: string;
    // The amenity this photo belongs to; null/absent = general gallery photo.
    attribute_id?: string | null;
    // Canonical order across the whole place (section + within-section).
    sort_order?: number;
    // Slot in the "shown outside" showcase: 0 = cover, then 1,2,… ; null = not
    // featured.
    featured_order?: number | null;
}

// The curated showcase (already ordered; [0] is the cover). On every payload.
export interface ApiFeaturedPhoto {
    id: string;
    url: string;
    attribute_id: string | null;
}

// Grouped "view images" gallery — detail endpoint only, already grouped by
// amenity and ordered by min_sort_order.
export interface ApiPhotoGroup {
    attribute_id: string | null;
    attribute: {
        id: string;
        name_en: string;
        name_ar: string;
        icon: string | null;
    } | null;
    min_sort_order: number;
    photos: {
        id: string;
        url: string;
        sort_order: number;
        featured_order: number | null;
    }[];
}

export interface ApiPlace {
    id: string;
    title: string;
    description: string;
    // Bilingual variants (additive; fall back to title/description/rules).
    title_ar?: string | null;
    title_en?: string | null;
    description_ar?: string | null;
    description_en?: string | null;
    rules_ar?: string | null;
    rules_en?: string | null;
    price: number;
    per_day_prices: Record<WeekDay, number>;
    check_in_time: string;
    check_out_time: string;
    // When true, checkout falls on the day AFTER the booking's last day.
    checkout_next_day?: boolean;
    max_guests?: number | null;
    rules: string | null;
    // Convenience: first featured photo's URL, else first gallery photo.
    cover_photo_url: string | null;
    photos: ApiPlacePhoto[];
    // The "shown outside" showcase, already ordered. May be absent on lean
    // list payloads.
    featured_photos?: ApiFeaturedPhoto[];
    type: ApiPlaceType;
    city: ApiCity;
    city_area: ApiCityArea | null;
    // Precise venue coordinates (decimal degrees). Null until the host drops a
    // pin. Powers the details map + client-side "X min away" travel time.
    // (Inherited by ApiPlaceDetail.)
    latitude?: number | null;
    longitude?: number | null;
    likes_count: number;
    rating: { avg: number | null; count: number };
    is_liked: boolean;
    created_at: string;
}

export interface ApiPlaceList {
    id: string;
    name_en: string;
    name_ar: string;
    description_en: string | null;
    description_ar: string | null;
    icon: string;
    sort_order: number;
    places: ApiPlace[];
}

// --- Place detail extras ---

export interface ApiAttributeGroup {
    id: string;
    name_en: string;
    name_ar: string;
    // Admin flag: render this group as its own separate section, apart from the
    // general amenities list. Default false / may be absent.
    is_standalone?: boolean;
}

export interface ApiAttributeDef {
    id: string;
    name_en: string;
    name_ar: string;
    icon: string | null;
    type: string;
    // Admin-controlled: show in a prominent "Highlights" section. The
    // attributes array itself is already returned pre-sorted by sort_order.
    is_highlighted?: boolean;
    sort_order?: number;
    group: ApiAttributeGroup;
}

export interface ApiPlaceAttribute {
    id: string;
    value: string | number | boolean | null;
    description: string | null;
    attribute: ApiAttributeDef;
}

export interface ApiPlaceReview {
    id: string;
    rate: number;
    comment: string | null;
    // First name only; may be null.
    reviewer_name: string | null;
    // Full avatar URL (S3 or absolute); null when the reviewer has none.
    reviewer_avatar_url: string | null;
    created_at: string;
}

export interface ApiPlaceHost {
    id: string;
    name: string;
    joined_at: string;
}

export interface ApiPlaceDetail extends ApiPlace {
    attributes: ApiPlaceAttribute[];
    // Grouped gallery for the "view all images" screen (detail only).
    photo_groups: ApiPhotoGroup[];
    reviews_recent: ApiPlaceReview[];
    host: ApiPlaceHost;
}

export interface ApiSettings {
    support_phone: string;
    support_email: string;
    // Percentages come back as strings and may be null. The pricing step uses
    // `commission_percentage` for the live host-take-home preview (fallback 15).
    commission_percentage?: string | null;
    vat_percentage?: string | null;
}

export const getSettings = (opts?: ApiRequestOptions) =>
    apiGet<ApiSettings>("/api/settings", opts);

export const getCountries = (opts?: ApiRequestOptions) =>
    apiGet<ApiCountry[]>("/api/countries", opts);

// Cities ship with their areas inline — enough to render the city → area
// picker in one call.
export const getCities = (opts?: ApiRequestOptions) =>
    apiGet<ApiCity[]>("/api/cities", opts);

export const getPlaceTypes = (opts?: ApiRequestOptions) =>
    apiGet<ApiPlaceType[]>("/api/place-types", opts);

export const getPlaceLists = (opts?: ApiRequestOptions) =>
    apiGet<ApiPlaceList[]>("/api/place-lists", opts);

export const getMostLikedPlaces = (opts?: ApiRequestOptions) =>
    apiGet<ApiPlace[]>("/api/places/most-liked", opts);

// Occasion service requests (lead capture from the Occasions wizard). The guest
// tells us the occasion + what they need; our team follows up. `_other` fields
// carry free-text when "other" is selected.
export interface OccasionRequestPayload {
    occasion_type: string;
    occasion_type_other?: string | null;
    needs: string[];
    needs_other?: string | null;
    guests: number;
    // "have" = guest already has a place; "help" = wants us to find one.
    venue_status?: "have" | "help" | null;
    notes?: string | null;
    // From the occasions-app planning flow (see
    // docs/occasions-deposit-payment-spec.md). The deposit amount is set by
    // the backend, never sent.
    color_theme?: string | null;
    event_date?: string | null; // YYYY-MM-DD
    /** Styling pieces kept on the suggestions list (stand/dining/venue/cake). */
    items?: string[];
    /** Estimate shown to the guest, whole SAR (team reference only). */
    estimate_min?: number;
    estimate_max?: number;
}
// The backend nests the answers under `details` and strips skipped ones, so every
// key here is optional — read defensively. `occasion_type_other` also lives here
// (the guest's own words) when `occasion_type === "other"`.
export interface ApiOccasionRequestDetails {
    guests?: number;
    needs?: string[];
    needs_other?: string;
    venue_status?: "have" | "help" | null;
    notes?: string;
    occasion_type_other?: string;
}
export type OccasionPaymentStatus =
    | "awaiting_deposit"
    | "deposit_paid"
    | "fully_paid"
    | "refunded";
export interface ApiOccasionRequest {
    id: string;
    occasion_type: string;
    details: ApiOccasionRequestDetails;
    status: string;
    // Planning-flow answers (null on requests from the older wizard; those
    // may carry them in details.notes instead).
    color_theme?: string | null;
    event_date?: string | null; // YYYY-MM-DD
    items?: string[] | null;
    estimate_min?: number | null; // SAR
    estimate_max?: number | null; // SAR
    // Deposit (عربون). payment_status is null on requests made before
    // deposits existed — show no payment UI for those. Money is whole SAR.
    payment_status?: OccasionPaymentStatus | null;
    payment_status_label?: string | null;
    deposit_amount?: number | null;
    deposit_paid_at?: string | null;
    fully_paid_at?: string | null;
    refunded_at?: string | null;
    final_price?: number | null;
    /** Moyasar page; only while awaiting_deposit with an open payment. */
    payment_url?: string | null;
    // Already localized to the user's stored locale — no client dictionary needed.
    status_label: string;
    created_at: string;
}
// POST returns the created row (same shape as the list), so the app can prepend it
// without refetching.
export const createOccasionRequest = (
    payload: OccasionRequestPayload,
    opts?: ApiRequestOptions,
) => apiPost<ApiOccasionRequest>("/api/occasion-requests", payload, opts);

// Verify the deposit with Moyasar and return the updated request. Poll after
// the WebView hits `calm-after-payment` (every 2s, up to ~20s).
export const getOccasionPaymentStatus = (id: string, opts?: ApiRequestOptions) =>
    apiGet<ApiOccasionRequest>(`/api/occasion-requests/${id}/payment-status`, opts);

// Fresh payment page for an awaiting_deposit request. If it was already paid,
// returns payment_status "deposit_paid" with payment_url null. 422 = deposit no
// longer awaited; 502 = payment provider unreachable (offer "try again").
export const payOccasionDeposit = (id: string, opts?: ApiRequestOptions) =>
    apiPost<ApiOccasionRequest>(`/api/occasion-requests/${id}/pay-deposit`, undefined, opts);

// The signed-in user's own requests, newest first (20/page).
export const getOccasionRequests = (
    params?: { page?: number; per_page?: number },
    opts?: ApiRequestOptions,
) => {
    const qs = new URLSearchParams({
        page: String(params?.page ?? 1),
        per_page: String(params?.per_page ?? 20),
    });
    return apiGet<ApiPaginated<ApiOccasionRequest>>(
        `/api/occasion-requests?${qs.toString()}`,
        opts,
    );
};

export const getPlace = (id: string, opts?: ApiRequestOptions) =>
    apiGet<ApiPlaceDetail>(`/api/places/${id}`, opts);

// --- Search ---

export interface SearchPlacesParams {
    city_id: string;
    city_area_id?: string;
    q?: string;
    place_type_ids?: string[];
    amenities?: string[];
    price_min?: number;
    price_max?: number;
    guests?: number;
    check_in?: string;
    check_out?: string;
    sort?: "most_liked" | "price_asc" | "price_desc";
    page?: number;
    per_page?: number;
}

export const searchPlaces = (
    params: SearchPlacesParams,
    opts?: ApiRequestOptions,
) => {
    const qs = new URLSearchParams();
    qs.set("city_id", params.city_id);
    qs.set("page", String(params.page ?? 1));
    qs.set("per_page", String(params.per_page ?? 20));
    if (params.city_area_id) qs.set("city_area_id", params.city_area_id);
    if (params.q) qs.set("q", params.q);
    if (params.price_min != null) qs.set("price_min", String(params.price_min));
    if (params.price_max != null) qs.set("price_max", String(params.price_max));
    if (params.guests != null) qs.set("guests", String(params.guests));
    if (params.sort) qs.set("sort", params.sort);
    (params.place_type_ids ?? []).forEach((id) =>
        qs.append("place_type_ids[]", id),
    );
    (params.amenities ?? []).forEach((id) => qs.append("amenities[]", id));
    if (params.check_in && params.check_out) {
        qs.set("check_in", params.check_in);
        qs.set("check_out", params.check_out);
    }
    return apiGet<ApiPaginated<ApiPlace>>(
        `/api/places/search?${qs.toString()}`,
        opts,
    );
};

// --- Filter options for a city (drives the filters modal) ---

export interface ApiFilterArea {
    id: string;
    name_en: string;
    name_ar: string;
    places_count: number;
}

export interface ApiFilterType {
    id: string;
    name_en: string;
    name_ar: string;
    icon: string;
    places_count: number;
}

export interface ApiFilterAmenityItem {
    id: string;
    name_en: string;
    name_ar: string;
    icon: string | null;
    places_count: number;
}

export interface ApiFilterAmenityGroup {
    group: { id: string; name_en: string; name_ar: string };
    items: ApiFilterAmenityItem[];
}

export interface ApiPlaceFilters {
    city_id: string;
    currency: string;
    price: { min: number; max: number };
    guests: { min: number; max: number };
    areas: ApiFilterArea[];
    place_types: ApiFilterType[];
    amenities: ApiFilterAmenityGroup[];
}

export const getPlaceFilters = (cityId: string, opts?: ApiRequestOptions) =>
    apiGet<ApiPlaceFilters>(`/api/places/filters?city_id=${cityId}`, opts);

// --- Unavailable / blocked calendar dates ---

export interface ApiUnavailableRange {
    start_date: string;
    end_date: string;
}

export interface ApiUnavailableDates {
    place_id: string;
    from: string;
    to: string;
    unavailable_dates: string[];
    unavailable_ranges: ApiUnavailableRange[];
}

export const getUnavailableDates = (
    id: string,
    params?: { from?: string; to?: string },
    opts?: ApiRequestOptions,
) => {
    const qs = new URLSearchParams();
    if (params?.from) qs.set("from", params.from);
    if (params?.to) qs.set("to", params.to);
    const query = qs.toString();
    return apiGet<ApiUnavailableDates>(
        `/api/places/${id}/unavailable-dates${query ? `?${query}` : ""}`,
        opts,
    );
};

// --- Availability & pricing quote ---

export interface ApiQuoteDay {
    date: string;
    weekday: string;
    price: number;
    available: boolean;
}

export interface ApiQuotePricing {
    subtotal: number;
    // Calm-funded promo discount off the stay (before VAT); 0 without a code.
    discount?: number;
    // Service fee is now baked into the per-day price, so these may be absent.
    service_fee_percentage?: number;
    service_fee?: number;
    vat_percentage: number;
    vat: number;
    total: number;
    total_minor: number;
}

export interface ApiQuote {
    place_id: string;
    check_in: string;
    check_out: string;
    days: number;
    guests: number | null;
    max_guests: number | null;
    currency: string;
    bookable: boolean;
    dates_available: boolean;
    guests_ok: boolean;
    unavailable_dates: string[];
    breakdown: ApiQuoteDay[];
    pricing: ApiQuotePricing;
    // Null unless a promo_code was sent.
    promo?: ApiQuotePromo | null;
}

// Stable refusal keys — the app maps them to localized copy.
export type PromoRefusalReason =
    | "not_found"
    | "inactive"
    | "not_started"
    | "expired"
    | "exhausted"
    | "already_used"
    | "min_stay";

export interface ApiQuotePromo {
    code: string;
    applied: boolean;
    reason: PromoRefusalReason | null;
    // Major SAR units; present when reason === "min_stay".
    min_stay?: number | null;
}

export const getPlaceQuote = (
    id: string,
    params: { check_in: string; check_out: string; guests?: number; promo_code?: string },
    opts?: ApiRequestOptions,
) => {
    const qs = new URLSearchParams({
        check_in: params.check_in,
        check_out: params.check_out,
    });
    if (params.guests != null) qs.set("guests", String(params.guests));
    if (params.promo_code) qs.set("promo_code", params.promo_code);
    return apiGet<ApiQuote>(`/api/places/${id}/quote?${qs.toString()}`, opts);
};

// --- Bookings & payment ---

export type BookingApiStatus =
    | "pending_payment"
    | "confirmed"
    | "expired"
    | "canceled_by_host"
    | "canceled_by_guest"
    | "canceled_by_admin"
    | "completed";

export interface ApiBookingPayment {
    id: string;
    method: string | null;
    status: string;
    url: string;
}

export interface ApiBookingPricing {
    subtotal: number;
    // Calm-funded promo discount (before VAT) and the code that gave it.
    discount?: number;
    promo_code?: string | null;
    vat_percentage: number;
    vat: number;
    total: number;
    total_minor: number;
}

// Present ONLY on a cancelled booking that had been paid, i.e. a refund was
// issued to the guest's card. `amount` is in major SAR units (e.g. 115.0),
// `amount_minor` in halalas. Absent on every other status — render the refund
// block whenever the key exists.
export interface ApiBookingRefund {
    refunded: boolean;
    amount: number;
    amount_minor: number;
}

export interface ApiBooking {
    id: string;
    // Short, user-friendly code (e.g. "CB-7K9P2Q") for support / display.
    reference: string;
    place_id: string;
    status: BookingApiStatus;
    start_date: string;
    end_date: string;
    check_in_time: string;
    check_out_time: string;
    // true = overnight (checkout the morning AFTER end_date); false = same-day.
    checkout_next_day?: boolean;
    // Fully-resolved checkout instant (already +1 day when checkout_next_day).
    // Use the DATE part + check_out_time for display (see the timezone note in
    // docs); don't recompute from end_date.
    checkout_at?: string | null;
    guests: number | null;
    currency: string;
    pricing: ApiBookingPricing;
    payment: ApiBookingPayment;
    expires_at: string | null;
    confirmed_at: string | null;
    created_at: string;
    // Only present on a paid-then-cancelled booking (see ApiBookingRefund).
    refund?: ApiBookingRefund;
}

export const createBooking = (
    placeId: string,
    body: { check_in: string; check_out: string; guests?: number; promo_code?: string },
    opts?: ApiRequestOptions,
) => apiPost<ApiBooking>(`/api/places/${placeId}/bookings`, body, opts);

export const getBookingPaymentStatus = (
    bookingId: string,
    opts?: ApiRequestOptions,
) => apiGet<ApiBooking>(`/api/bookings/${bookingId}/payment-status`, opts);

// ⑥ Release a still-unpaid hold (safe anytime — re-verifies first: a paid
// booking becomes confirmed, an unpaid one expires, a confirmed one is a no-op).
export const cancelBooking = (bookingId: string, opts?: ApiRequestOptions) =>
    apiPost<ApiBooking>(`/api/bookings/${bookingId}/cancel`, undefined, opts);

// The list endpoint embeds a lightweight place summary so the row renders with
// no extra calls.
export interface ApiBookingPlaceSummary {
    id: string;
    title: string;
    // Bilingual variants (additive; fall back to title).
    title_ar?: string | null;
    title_en?: string | null;
    cover_photo_url: string | null;
    type: { name_en: string; name_ar: string; icon: string };
    city: { name_en: string; name_ar: string };
    city_area: { name_en: string; name_ar: string } | null;
    // Map link (e.g. Google Maps) to the venue. Present ONLY when the booking is
    // confirmed or completed; null otherwise. Never on public place endpoints.
    location_url?: string | null;
}

// --- Reviews ---

export type ReviewApiStatus = "under_review" | "published" | "blocked";

// The guest's own review as embedded on a booking (the place block + reviewer
// name are NOT included here — only on the public place page / host list).
export interface ApiBookingReview {
    id: string;
    rate: number;
    comment: string | null;
    status: ReviewApiStatus;
    created_at: string;
}

export interface ApiBookingListItem extends ApiBooking {
    place: ApiBookingPlaceSummary;
    // The guest's review for THIS booking's place (any status), or null.
    // Present only on GET /api/bookings.
    review: ApiBookingReview | null;
    // True only when the booking is completed AND review === null.
    can_review: boolean;
}

// Submit a review for a completed booking. 201 → the review (under_review).
export const submitReview = (
    bookingId: string,
    body: { rate: number; comment?: string },
    opts?: ApiRequestOptions,
) =>
    apiPost<ApiBookingReview>(
        `/api/bookings/${bookingId}/reviews`,
        body,
        opts,
    );

// Delete the caller's own review (allowed while under_review/published).
export const deleteReview = (reviewId: string, opts?: ApiRequestOptions) =>
    apiDelete<null>(`/api/reviews/${reviewId}`, opts);

export const getBookings = (
    params?: { page?: number; per_page?: number },
    opts?: ApiRequestOptions,
) => {
    const qs = new URLSearchParams({
        page: String(params?.page ?? 1),
        per_page: String(params?.per_page ?? 20),
    });
    return apiGet<ApiPaginated<ApiBookingListItem>>(
        `/api/bookings?${qs.toString()}`,
        opts,
    );
};

// Still-payable holds (pending_payment, expires_at > now) for the "finish your
// payment" home card. Returns the same row shape as the bookings list.
export const getPendingBookings = (opts?: ApiRequestOptions) =>
    apiGet<{ items: ApiBookingListItem[] }>("/api/bookings/pending", opts);

// --- Finance documents (tax invoices / credit notes / statements) ---

// Broad category. Guests only ever see their own invoice/credit note; hosts see
// their commission paper. Internal accounting vouchers never reach either.
export type FinanceDocumentType =
    | "invoice"
    | "credit_note"
    | "refund_voucher"
    | "settlement_statement"
    | (string & {});

// Finer role-scoped variant. Host paper: host_commission_invoice /
// host_commission_credit_note / host_payout_statement (the statement has no PDF
// — render it from JSON).
export type FinanceDocumentSubtype =
    | "host_commission_invoice"
    | "host_commission_credit_note"
    | "host_payout_statement"
    | (string & {});

export interface ApiFinanceDocument {
    id: string;
    document_type: FinanceDocumentType;
    document_subtype: FinanceDocumentSubtype;
    status: string; // e.g. "issued"
    is_tax_document: boolean;
    number: string | null;
    currency: string;
    // Amounts in halalas (minor units).
    subtotal_amount: number;
    vat_amount: number;
    total_amount: number;
    booking_reference: string | null;
    issued_at: string | null;
    // false for statements (no PDF — render from JSON); otherwise fetch pdf-url.
    has_pdf: boolean;
}

// Documents for ONE booking (guest side): usually one invoice, plus a credit
// note if it was refunded after invoicing. A booking id you don't own — or one
// that doesn't exist — safely returns an empty list (existence never leaks); a
// malformed id 422s. Tolerates a bare array or an { items } envelope.
export const getFinanceDocuments = async (
    bookingId: string,
    opts?: ApiRequestOptions,
): Promise<ApiFinanceDocument[]> => {
    const data = await apiGet<
        ApiFinanceDocument[] | { items: ApiFinanceDocument[] }
    >(
        `/api/finance-documents?booking_id=${encodeURIComponent(bookingId)}`,
        opts,
    );
    return Array.isArray(data) ? data : (data?.items ?? []);
};

// The host's own finance paper (commission invoice / credit note / payout
// statement), newest first, paginated.
export const getHostFinanceDocuments = (
    params?: { page?: number; per_page?: number },
    opts?: ApiRequestOptions,
) => {
    const qs = new URLSearchParams({
        page: String(params?.page ?? 1),
        per_page: String(params?.per_page ?? 15),
    });
    return apiGet<ApiPaginated<ApiFinanceDocument>>(
        `/api/finance-documents?${qs.toString()}`,
        opts,
    );
};

// Resolve a short-lived link to the document's (Qoyod-hosted) PDF, to open in
// the in-app viewer. The link EXPIRES — re-fetch on every tap, never cache.
// Throws ApiError(409) while the PDF is still being generated (surface
// "issuing, try again shortly"); ApiError(404) if the doc has no PDF.
export const getFinanceDocumentPdfUrl = async (
    documentId: string,
    opts?: ApiRequestOptions,
): Promise<string> => {
    const data = await apiGet<string | { url: string }>(
        `/api/finance-documents/${documentId}/pdf-url`,
        opts,
    );
    return typeof data === "string" ? data : data.url;
};

export const likePlace = (placeId: string, opts: ApiRequestOptions) =>
    apiPost<{ is_liked: boolean }>(
        `/api/places/${placeId}/like`,
        undefined,
        opts,
    );

export const unlikePlace = (placeId: string, opts: ApiRequestOptions) =>
    apiDelete<{ is_liked: boolean }>(`/api/places/${placeId}/like`, opts);

// --- Host (acting on the user's own places) ---

export interface ApiHostGuest {
    id: string;
    name: string | null;
    phone: string | null;
    // null when the guest has no picture — fall back to initials/placeholder.
    avatar_url: string | null;
}

// A named sub-unit of a multi-unit place (e.g. several identical chalets under
// one listing). Empty on classic single-unit places.
export interface ApiPlaceUnit {
    id: string;
    name: string;
}

export interface ApiHostBookingItem extends ApiBookingListItem {
    guest: ApiHostGuest;
    // The unit this booking was assigned to (multi-unit places). Null/absent for
    // single-unit places — render nothing.
    unit?: ApiPlaceUnit | null;
}

export type HostReviewStatus =
    | "draft"
    | "pending_review"
    | "approved"
    | "rejected";

export interface ApiHostListing {
    id: string;
    // A draft may have no title yet — `title` can be an empty string / null.
    title: string | null;
    title_ar?: string | null;
    title_en?: string | null;
    cover_photo_url: string | null;
    price: number;
    max_guests: number | null;
    // Drafts can be saved before a type / city / area is chosen, so every nested
    // relation here may be null until the listing is filled in.
    type: { id: string; name_en: string; name_ar: string; icon: string } | null;
    city: { id: string; name_en: string; name_ar: string } | null;
    city_area: { id: string; name_en: string; name_ar: string } | null;
    status: "active" | "inactive";
    review_status: HostReviewStatus;
    rejection_reason: string | null;
    likes_count: number;
    bookings_count: number;
    // Effective unit capacity — always ≥ 1 (classic single-unit places = 1).
    units_count: number;
    rating: { avg: number | null; count: number };
    created_at: string;
}

export interface ApiHostEarnings {
    currency: string;
    bookings_count: number;
    // total = paid + processing + upcoming + awaiting_completion (cards always
    // sum to the ledger). All money fields carry a halalas `_minor` twin.
    total: number;
    total_minor: number;
    paid: number; // already in the host's bank
    paid_minor: number;
    // Kept for back-compat with older callers; = processing + upcoming +
    // awaiting_completion.
    not_paid: number;
    not_paid_minor: number;
    processing: number; // bank transfer in flight
    processing_minor: number;
    upcoming: number; // stay done + invoiced; transfers after the hold
    upcoming_minor: number;
    awaiting_completion: number; // earned once the stay completes
    awaiting_completion_minor: number;
    // true → prompt the host to add their IBAN (payouts are blocked).
    needs_bank_details: boolean;
}

// Per-booking payout row for the host's Transfers list. NEVER derive the state
// client-side — always trust payout_state (server is the single source of truth
// shared with admin).
export type PayoutState =
    | "paid"
    | "processing"
    | "upcoming"
    | "awaiting_completion"
    | "awaiting_bank_details"
    | "failed";

// Lightweight document embedded on a payout row (host's own paper only). Enough
// to render + badge without a second request; the expiring PDF link is still
// fetched on tap via getFinanceDocumentPdfUrl. `total_amount` is halalas.
export interface ApiPayoutDocument {
    id: string;
    document_type: FinanceDocumentType;
    number: string | null;
    total_amount: number;
    has_pdf: boolean;
    issued_at: string | null;
}

export interface ApiHostPayout {
    booking_id: string;
    booking_reference: string;
    place_title: string;
    check_in: string;
    check_out: string;
    currency: string;
    gross: number;
    gross_minor: number;
    commission: number;
    commission_minor: number;
    net: number;
    net_minor: number;
    // VAT breakdown (optional; shown in the operation detail when present).
    // booking_vat = VAT within the guest's booking; commission_vat = VAT charged
    // on Calm's commission. Both in SAR with a halalas `_minor` twin.
    booking_vat?: number;
    booking_vat_minor?: number;
    commission_vat?: number;
    commission_vat_minor?: number;
    payout_state: PayoutState;
    // Present once paid; null otherwise.
    payout_paid_at: string | null;
    payout_reference: string | null;
    // When the payout unlocks; null once paid.
    expected_at: string | null;
    // The host's own finance paper for this booking (invoice / credit note /
    // settlement statement). Empty until the stay is invoiced. Only entries with
    // has_pdf are openable; the settlement statement (has_pdf:false) is the
    // transfer record, not a document to show.
    documents: ApiPayoutDocument[];
}

// Host payouts, newest checkout first, paginated. Optional state filter
// (invalid value → 422).
export const getHostPayouts = (
    params?: { page?: number; per_page?: number; state?: PayoutState },
    opts?: ApiRequestOptions,
) => {
    const qs = new URLSearchParams({
        page: String(params?.page ?? 1),
        per_page: String(params?.per_page ?? 15),
    });
    if (params?.state) qs.set("state", params.state);
    return apiGet<ApiPaginated<ApiHostPayout>>(
        `/api/host/payouts?${qs.toString()}`,
        opts,
    );
};

export const getHostBookings = (
    params?: { page?: number; per_page?: number; place_id?: string | null; q?: string },
    opts?: ApiRequestOptions,
) => {
    const qs = new URLSearchParams({
        page: String(params?.page ?? 1),
        per_page: String(params?.per_page ?? 20),
    });
    if (params?.place_id) qs.set("place_id", params.place_id);
    // Phone matching is prefix-tolerant server-side — send the term raw.
    if (params?.q && params.q.trim()) qs.set("q", params.q.trim());
    return apiGet<ApiPaginated<ApiHostBookingItem>>(
        `/api/host/bookings?${qs.toString()}`,
        opts,
    );
};

// --- Host calendar (month-grid markers + day detail) ---

// Sparse per-day summary. Only days with something appear in `days`; absent = free.
export interface ApiHostCalendarDay {
    bookings: number; // occupancy count (multi-night counts every covered day)
    check_ins: number;
    check_outs: number;
    manual_block: boolean;
    external_block: boolean; // synced calendar; always false until sync ships
}

export interface ApiHostCalendar {
    from: string; // resolved window (after server defaults/clamp) — trust these
    to: string;
    place_id: string | null;
    days: Record<string, ApiHostCalendarDay>;
}

export interface ApiHostBlocking {
    id: string;
    place_id: string;
    start_date: string;
    end_date: string;
    source: "manual" | "ical";
    reason: string | null;
}

export interface ApiHostCalendarDayDetail {
    date: string;
    place_id: string | null;
    bookings: ApiHostBookingItem[];
    blockings: ApiHostBlocking[];
}

// A windowed calendar summary. `from` defaults to today, `to` to from+12mo
// (server clamps to +18mo). Omit `place_id` for all the host's places.
export const getHostCalendar = (
    params?: { from?: string; to?: string; place_id?: string | null },
    opts?: ApiRequestOptions,
) => {
    const qs = new URLSearchParams();
    if (params?.from) qs.set("from", params.from);
    if (params?.to) qs.set("to", params.to);
    if (params?.place_id) qs.set("place_id", params.place_id);
    const q = qs.toString();
    return apiGet<ApiHostCalendar>(`/api/host/calendar${q ? `?${q}` : ""}`, opts);
};

// Everything occupying a single date: bookings + blockings.
export const getHostCalendarDay = (
    params: { date: string; place_id?: string | null },
    opts?: ApiRequestOptions,
) => {
    const qs = new URLSearchParams({ date: params.date });
    if (params.place_id) qs.set("place_id", params.place_id);
    return apiGet<ApiHostCalendarDayDetail>(
        `/api/host/calendar/day?${qs.toString()}`,
        opts,
    );
};

// --- Host manual blocking (block / unblock date ranges per place) ---

export interface ApiPlaceBlockingList {
    place_id: string;
    blockings: ApiHostBlocking[]; // upcoming only; past excluded
}

export const getPlaceBlockings = (placeId: string, opts?: ApiRequestOptions) =>
    apiGet<ApiPlaceBlockingList>(`/api/host/places/${placeId}/blockings`, opts);

export const createPlaceBlocking = (
    placeId: string,
    body: { start_date: string; end_date: string; reason?: string | null },
    opts?: ApiRequestOptions,
) => apiPost<ApiHostBlocking>(`/api/host/places/${placeId}/blockings`, body, opts);

export const deletePlaceBlocking = (
    placeId: string,
    blockingId: string,
    opts?: ApiRequestOptions,
) => apiDelete<null>(`/api/host/places/${placeId}/blockings/${blockingId}`, opts);

// --- Host calendar sync (iCal export + imported feeds, per place) ---

export type CalendarFeedStatus = "ok" | "error" | null;

export interface ApiCalendarFeed {
    id: string;
    place_id: string;
    name: string;
    url: string;
    last_synced_at: string | null; // null until first sync
    last_status: CalendarFeedStatus;
    last_error: string | null; // human-readable when last_status = "error"
    created_at: string;
}

export interface ApiCalendarSync {
    place_id: string;
    export_url: string; // secret — never log
    feeds: ApiCalendarFeed[];
}

// The screen's data. Minting the token happens lazily server-side on first call;
// the URL then never changes unless rotated.
export const getCalendarSync = (placeId: string, opts?: ApiRequestOptions) =>
    apiGet<ApiCalendarSync>(`/api/host/places/${placeId}/calendar-sync`, opts);

// Connect a feed. The backend syncs it inline, so the returned feed already
// carries the first outcome (a dead-but-valid URL saves with last_status:"error").
export const addCalendarFeed = (
    placeId: string,
    body: { name: string; url: string },
    opts?: ApiRequestOptions,
) =>
    apiPost<ApiCalendarFeed>(
        `/api/host/places/${placeId}/calendar-feeds`,
        body,
        opts,
    );

// Disconnect — every date this feed blocked frees instantly.
export const deleteCalendarFeed = (
    placeId: string,
    feedId: string,
    opts?: ApiRequestOptions,
) =>
    apiDelete<null>(
        `/api/host/places/${placeId}/calendar-feeds/${feedId}`,
        opts,
    );

// Re-fetch all of this place's feeds synchronously (can take a few seconds).
export const syncCalendarFeeds = (placeId: string, opts?: ApiRequestOptions) =>
    apiPost<{ feeds: ApiCalendarFeed[] }>(
        `/api/host/places/${placeId}/calendar-feeds/sync`,
        undefined,
        opts,
    );

// Regenerate the export link — the old URL dies instantly.
export const rotateCalendarToken = (placeId: string, opts?: ApiRequestOptions) =>
    apiPost<{ export_url: string }>(
        `/api/host/places/${placeId}/calendar-token/rotate`,
        undefined,
        opts,
    );

// Host home highlights: confirmed bookings pre-split into buckets by the server
// (one unpaginated call). Each booking lands in exactly one bucket; anything
// >7 days out or not confirmed is omitted. `counts` is for tab badges.
export interface ApiHostBookingHighlights {
    ongoing: ApiHostBookingItem[];
    today: ApiHostBookingItem[];
    upcoming: ApiHostBookingItem[];
    counts: { ongoing: number; today: number; upcoming: number };
}

export const getHostBookingHighlights = (opts?: ApiRequestOptions) =>
    apiGet<ApiHostBookingHighlights>("/api/host/bookings/highlights", opts);

// Unpaginated — returns every listing the host owns (all lifecycle states).
export const getHostListings = (opts?: ApiRequestOptions) =>
    apiGet<{ items: ApiHostListing[] }>(`/api/host/listings`, opts).then(
        (r) => r.items,
    );

export const getHostEarnings = (opts?: ApiRequestOptions) =>
    apiGet<ApiHostEarnings>("/api/host/earnings", opts);

// --- Host place create/edit wizard ---

// The amenity catalog (`/api/attribute-groups`). Groups and their attributes
// both arrive pre-sorted by the admin `sort_order`.
export type WizardAttributeType =
    | "boolean"
    | "number"
    | "text"
    | "select"
    | "multi_select";
export type PhotoRule = "none" | "optional" | "required";

export interface ApiWizardAttribute {
    id: string;
    group_id: string;
    name_ar: string;
    name_en: string;
    icon: string | null;
    question_ar: string | null;
    question_en: string | null;
    type: WizardAttributeType;
    photo_rule: PhotoRule;
    is_highlighted: boolean;
    options: string[] | null;
    sort_order: number;
}

export interface ApiWizardAttributeGroup {
    id: string;
    name_ar: string;
    name_en: string;
    sort_order: number;
    // Admin flag: render as its own separate block in the wizard, apart from the
    // general amenities list. Default false / may be absent.
    is_standalone?: boolean;
    attributes: ApiWizardAttribute[];
}

export const getAttributeGroups = (opts?: ApiRequestOptions) =>
    apiGet<ApiWizardAttributeGroup[]>("/api/attribute-groups", opts);

// Presigned S3 upload. `path` is what goes into payloads; `public_url` is for
// the local preview. The `put_url` is valid ~15 min — presign right before PUT.
export interface ApiPresign {
    put_url: string;
    path: string;
    public_url: string;
    mime: string;
}

export const presignUpload = (
    body: { filename: string; mime: string },
    opts?: ApiRequestOptions,
) => apiPost<ApiPresign>("/api/host/uploads/presign", body, opts);

// The wizard payload — shared by draft-save, final submit, and edit-PUT. Day
// prices are sent as 0 (never null) when blank; the three photo keys and
// `attributes` are omitted (undefined) until there's something to send.
export interface HostPlacePayload {
    draft_id?: string | null;
    place_type_id: string | null;
    title_ar: string | null;
    title_en: string | null;
    description_ar: string | null;
    description_en: string | null;
    city_area_id: string | null;
    price: number;
    price_sunday: number;
    price_monday: number;
    price_tuesday: number;
    price_wednesday: number;
    price_thursday: number;
    price_friday: number;
    price_saturday: number;
    check_in_time: string;
    check_out_time: string;
    checkout_next_day: boolean;
    max_guests: number;
    rules_ar: string | null;
    rules_en: string | null;
    location_url: string | null;
    // Pin coordinates (decimal degrees); null until the host drops a pin.
    latitude: number | null;
    longitude: number | null;
    // Multi-unit editor — the FULL desired state. Existing units keep their id
    // (rename-safe); new units send id:null; omitted units are deleted. Omit the
    // field entirely to leave units untouched; send [] to remove them all.
    units?: { id: string | null; name: string }[];
    last_step?: number;
    attributes?: {
        attribute_id: string;
        value: string;
        description: string;
    }[];
    attribute_image_paths?: Record<string, string[]>;
    extra_image_paths?: string[];
    featured?: string[];
}

export interface ApiDraftSaveResult {
    id: string;
    review_status: HostReviewStatus;
}

// The full editable place — GET detail, and the body of successful submit/PUT.
export interface ApiHostPlacePhoto {
    place_attribute_id: string | null;
    path: string;
    url: string;
    featured_order: number | null;
    sort_order: number;
}

export interface ApiHostPlaceResource {
    id: string;
    status: "active" | "inactive";
    review_status: HostReviewStatus;
    rejection_reason: string | null;
    last_step: number | null;
    title_ar: string | null;
    title_en: string | null;
    description_ar: string | null;
    description_en: string | null;
    rules_ar: string | null;
    rules_en: string | null;
    place_type_id: string | null;
    city_id: string | null;
    city_area_id: string | null;
    price: number;
    price_sunday: number;
    price_monday: number;
    price_tuesday: number;
    price_wednesday: number;
    price_thursday: number;
    price_friday: number;
    price_saturday: number;
    check_in_time: string;
    check_out_time: string;
    checkout_next_day: boolean;
    max_guests: number | null;
    location_url: string | null;
    latitude: number | null;
    longitude: number | null;
    // Named sub-units (empty = classic single-unit place).
    units: ApiPlaceUnit[];
    attributes: {
        attribute_id: string;
        value: string;
        description: string | null;
    }[];
    photos: ApiHostPlacePhoto[];
    created_at: string;
    updated_at: string;
}

// Auto-save (upsert). First call sends draft_id:null; thereafter the returned id.
export const saveHostPlaceDraft = (
    body: HostPlacePayload,
    opts?: ApiRequestOptions,
) => apiPost<ApiDraftSaveResult>("/api/host/places/draft", body, opts);

// Final submit — promotes the draft to pending_review (strict validation).
export const submitHostPlace = (
    body: HostPlacePayload,
    opts?: ApiRequestOptions,
) => apiPost<ApiHostPlaceResource>("/api/host/places", body, opts);

// Full editable place (drafts included) — resume + edit hydration.
export const getHostPlace = (id: string, opts?: ApiRequestOptions) =>
    apiGet<ApiHostPlaceResource>(`/api/host/places/${id}`, opts);

// Save an edit → full-state replace + resubmits for review (offline until
// re-approved). Omit draft_id / last_step.
export const updateHostPlace = (
    id: string,
    body: HostPlacePayload,
    opts?: ApiRequestOptions,
) => apiPut<ApiHostPlaceResource>(`/api/host/places/${id}`, body, opts);

// Soft-delete (archive) — reversible only by support; 404s everywhere after.
export const deleteHostPlace = (id: string, opts?: ApiRequestOptions) =>
    apiDelete<null>(`/api/host/places/${id}`, opts);

// Toggle a place live/paused (owner-only). Only meaningful once approved.
export const setHostPlaceStatus = (
    id: string,
    status: "active" | "inactive",
    opts?: ApiRequestOptions,
) =>
    apiPatch<ApiHostPlaceResource>(
        `/api/host/places/${id}/status`,
        { status },
        opts,
    );

// "My places" list, optionally filtered by tab (draft|pending_review|approved
// |rejected filter review_status; active filters the live status column).
// Unpaginated — returns the full (optionally filtered) set.
export const getHostListingsByStatus = (
    params?: { status?: string },
    opts?: ApiRequestOptions,
) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set("status", params.status);
    const q = qs.toString();
    return apiGet<{ items: ApiHostListing[] }>(
        `/api/host/listings${q ? `?${q}` : ""}`,
        opts,
    ).then((r) => r.items);
};

// --- Favorites (the user's liked places, paginated) ---

export interface ApiPagination {
    page: number;
    per_page: number;
    total: number;
    last_page: number;
    has_more: boolean;
}

export interface ApiPaginated<T> {
    items: T[];
    pagination: ApiPagination;
}

export const getFavorites = (
    params?: { page?: number; per_page?: number },
    opts?: ApiRequestOptions,
) => {
    const qs = new URLSearchParams({
        page: String(params?.page ?? 1),
        per_page: String(params?.per_page ?? 20),
    });
    return apiGet<ApiPaginated<ApiPlace>>(
        `/api/favorites?${qs.toString()}`,
        opts,
    );
};

// --- Auth (phone + OTP) ---

export type OtpChannel = "phone" | "email";

export interface ApiAuthUser {
    id: string;
    name: string | null;
    avatar_url: string | null;
    gender: "male" | "female" | null;
    age: number | null;
    birth_date: string | null;
    phone: string | null;
    email: string | null;
    country_id: string | null;
    // Host payout bank details (null until the host adds them).
    bank?: string | null; // free-text bank name
    bank_account?: string | null; // Saudi IBAN (SA + 22 digits)
    bank_account_name?: string | null; // beneficiary name for transfers
    role: "user" | "admin";
    is_host?: boolean;
    // Preferred language for the account (drives notification language too).
    locale?: "ar" | "en";
    phone_verified_at: string | null;
    email_verified_at: string | null;
    created_at: string;
}

export interface ApiAuthVerifyResponse {
    token: string;
    token_type: "bearer";
    expires_in: number;
    user: ApiAuthUser;
}

export interface ApiAuthRefreshResponse {
    token: string;
    token_type: "bearer";
    expires_in: number;
}

export interface ApiOtpRequestResponse {
    phone: string;
    expires_at?: string | null;
    expires_in?: number | null;
    retry_after?: number | null;
}

export const requestOtp = (
    type: OtpChannel,
    phone: string,
    opts: ApiRequestOptions = {},
) =>
    apiPost<ApiOtpRequestResponse>(
        "/api/auth/otp/request",
        { type, phone },
        opts,
    );

export const verifyOtp = (
    type: OtpChannel,
    phone: string,
    otp: string,
    opts: ApiRequestOptions = {},
) =>
    apiPost<ApiAuthVerifyResponse>(
        "/api/auth/otp/verify",
        { type, phone, otp },
        opts,
    );

export const logoutUser = (opts: ApiRequestOptions = {}) =>
    apiPost<null>("/api/auth/logout", undefined, opts);

export const refreshAuthToken = (opts: ApiRequestOptions = {}) =>
    apiPost<ApiAuthRefreshResponse>("/api/auth/refresh", undefined, opts);

// --- Profile (get & update) ---

export interface UpdateProfileFields {
    name?: string;
    gender?: "male" | "female";
    age?: number;
    birth_date?: string; // YYYY-MM-DD
    email?: string;
    locale?: "ar" | "en";
    // Host payout bank details. Send only what changed; "" or null clears a field.
    bank?: string | null;
    bank_account?: string | null; // Saudi IBAN — backend normalizes + validates
    bank_account_name?: string | null;
}

export interface AvatarUpload {
    uri: string;
    name: string;
    type: string; // e.g. image/jpeg
}

export const getUser = (opts?: ApiRequestOptions) =>
    apiGet<ApiAuthUser>("/api/user", opts);

// Field-only update (no picture) — JSON PATCH.
export const updateProfile = (
    fields: UpdateProfileFields,
    opts?: ApiRequestOptions,
) => apiPatch<ApiAuthUser>("/api/user", fields, opts);

// Delete the current account (Apple 5.1.1(v)). OTP-confirmed: first send a code
// via requestOtp("phone", …), then DELETE with the entered code. On 200 the JWT
// is invalidated server-side — the client must clear its local session. Business
// rules (active bookings, host payouts, admin) return 422 with a human message.
export const deleteAccount = (code: string, opts: ApiRequestOptions = {}) =>
    request<null>("DELETE", "/api/user", { code }, opts);

// Picture (optionally + fields) — multipart POST. Don't set Content-Type so
// fetch attaches the multipart boundary itself.
export async function updateProfileWithAvatar(
    fields: UpdateProfileFields,
    avatar: AvatarUpload | null,
    opts: ApiRequestOptions = {},
): Promise<ApiAuthUser> {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) {
        if (v !== undefined && v !== null && v !== "")
            form.append(k, String(v));
    }
    if (avatar) {
        // RN FormData file shape.
        form.append("avatar", avatar as unknown as Blob);
    }
    const token = opts.token ?? currentAuthToken;
    const send = async (bearer: string | null): Promise<ApiAuthUser> => {
        const headers: Record<string, string> = {
            Accept: "application/json",
            "Accept-Language": opts.locale ?? "ar",
        };
        if (bearer) headers.Authorization = `Bearer ${bearer}`;
        const res = await fetch(`${BASE_URL}/api/user`, {
            method: "POST",
            headers,
            body: form,
            signal: opts.signal,
        });
        let envelope: Envelope<ApiAuthUser> | null = null;
        try {
            envelope = (await res.json()) as Envelope<ApiAuthUser>;
        } catch {
            throw new ApiError(res.status, "Invalid JSON from /api/user");
        }
        const status = envelope?.status ?? res.status;
        if (!res.ok || status >= 400) {
            throw new ApiError(
                status,
                envelope?.message ?? res.statusText,
                envelope?.data,
            );
        }
        return envelope.data;
    };

    try {
        return await send(token);
    } catch (e) {
        // Same expired-JWT recovery as request(): refresh once and replay.
        if (e instanceof ApiError && e.status === 401 && token && !opts._retried) {
            try {
                const newToken = await refreshToken();
                return await send(newToken);
            } catch (refreshErr) {
                // Only sign out on a definitive 401 from the refresh itself;
                // keep the session on transient/network/5xx failures.
                if (refreshErr instanceof ApiError && refreshErr.status === 401) {
                    authBridge?.onAuthExpired?.();
                }
            }
        }
        throw e;
    }
}
