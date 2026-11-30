import type { ApiOccasionRequest } from "@/lib/api";

// Module-level cache for the occasion-requests list so a revisit renders instantly
// while a silent refetch updates it (same approach as bookings/favorites). Also
// lets the wizard prepend a just-created request without a refetch.

export interface OccasionRequestsCache {
    items: ApiOccasionRequest[];
    page: number;
    hasMore: boolean;
    loaded: boolean;
}

let cache: OccasionRequestsCache = {
    items: [],
    page: 1,
    hasMore: false,
    loaded: false,
};

export function getOccasionRequestsCache(): OccasionRequestsCache {
    return cache;
}

export function setOccasionRequestsCache(next: OccasionRequestsCache): void {
    cache = next;
}

/** Prepend a freshly-created request (dedupe by id) so the list shows it at once. */
export function prependOccasionRequest(item: ApiOccasionRequest): void {
    cache = {
        ...cache,
        items: [item, ...cache.items.filter((r) => r.id !== item.id)],
        loaded: true,
    };
}

/** Replace a request in place (e.g. after its deposit is paid). */
export function updateOccasionRequest(item: ApiOccasionRequest): void {
    cache = {
        ...cache,
        items: cache.items.map((r) => (r.id === item.id ? item : r)),
    };
}

/** Wipe on sign-out so the next user doesn't see the previous one's requests. */
export function clearOccasionRequestsCache(): void {
    cache = { items: [], page: 1, hasMore: false, loaded: false };
}
