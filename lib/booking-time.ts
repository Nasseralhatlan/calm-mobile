import { addDaysIso } from "@/lib/format";

// Time helpers shared by the bookings list and the booking-details modal so they
// agree on a booking's live phase.

// Minimal shape; both ApiBooking and ApiBookingListItem satisfy it structurally.
export interface BookingTimeFields {
  status: string;
  start_date: string;
  end_date: string;
  check_in_time: string;
  check_out_time: string;
  checkout_next_day?: boolean;
  checkout_at?: string | null;
}

// Build a Riyadh-local instant (UTC+3, no DST) from a YYYY-MM-DD + "HH:MM[:SS]".
export function riyadhInstant(dayKey: string, time: string): number {
  const [h = "00", m = "00", s = "00"] = (time || "00:00").split(":");
  const hms = `${h.padStart(2, "0")}:${m.padStart(2, "0")}:${s.padStart(2, "0")}`;
  return new Date(`${dayKey}T${hms}+03:00`).getTime();
}

export function checkInInstant(b: BookingTimeFields): number {
  if (!b.start_date || !b.check_in_time) return NaN;
  return riyadhInstant(b.start_date, b.check_in_time);
}

export function checkOutInstant(b: BookingTimeFields): number {
  // Prefer the backend's fully-resolved instant (already +1 day for overnight).
  if (b.checkout_at) return new Date(b.checkout_at).getTime();
  if (!b.end_date || !b.check_out_time) return NaN;
  const day = b.checkout_next_day ? addDaysIso(b.end_date, 1) : b.end_date;
  return riyadhInstant(day, b.check_out_time);
}

export type BookingPhase = "ongoing" | "upcoming" | "other";

// Only confirmed bookings have a live phase:
//  - upcoming: check-in is still in the future
//  - ongoing:  checked in, not yet checked out
//  - other:    everything else (past stays, pending, completed, canceled…)
export function bookingPhase(b: BookingTimeFields): BookingPhase {
  if (b.status !== "confirmed") return "other";
  const now = Date.now();
  const ci = checkInInstant(b);
  if (!Number.isNaN(ci) && now < ci) return "upcoming";
  const co = checkOutInstant(b);
  if (!Number.isNaN(ci) && now >= ci && (Number.isNaN(co) || now < co)) {
    return "ongoing";
  }
  return "other";
}
