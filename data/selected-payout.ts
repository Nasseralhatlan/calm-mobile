import type { ApiHostPayout } from "@/lib/api";

// The financial operation (payout) tapped in the Finance list, handed to the
// host-finance-operation detail page.
let current: ApiHostPayout | null = null;

export function setSelectedPayout(p: ApiHostPayout | null): void {
    current = p;
}

export function getSelectedPayout(): ApiHostPayout | null {
    return current;
}
