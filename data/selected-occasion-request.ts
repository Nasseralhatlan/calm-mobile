import type { ApiOccasionRequest } from "@/lib/api";

// The occasion request tapped on the list, handed to the detail modal route
// (same stash pattern as selected-booking).
let current: ApiOccasionRequest | null = null;

export function setSelectedOccasionRequest(r: ApiOccasionRequest | null): void {
    current = r;
}

export function getSelectedOccasionRequest(): ApiOccasionRequest | null {
    return current;
}
