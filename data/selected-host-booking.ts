import type { ApiHostBookingItem } from "@/lib/api";

// The host booking tapped on a list, handed to the host-booking-info page.
let current: ApiHostBookingItem | null = null;

export function setSelectedHostBooking(b: ApiHostBookingItem | null): void {
  current = b;
}

export function getSelectedHostBooking(): ApiHostBookingItem | null {
  return current;
}
