/**
 * Feature flags.
 *
 * OCCASIONS_APP_ENABLED — when `true` the app boots into the occasions-only
 * shell (`app/(occasions)/*`: Home · My orders · My account). The place-booking
 * app (`app/(tabs)/*`, `app/(host)/*`, listings, bookings, …) stays in the
 * codebase untouched but unreachable — `(tabs)` redirects into `(occasions)`.
 * Set to `false` to restore the booking app exactly as it was.
 *
 * HOST_MODE_ENABLED — gates the guest↔host switching UI and the launch
 * redirect into the host shell. The host screens (`app/(host)/*`),
 * `mode-transition`, and the app-mode state all remain in place; set this to
 * `false` to disable switching and bounce users out of the host shell.
 * Forced off while the occasions app is on.
 */
export const OCCASIONS_APP_ENABLED = true;

export const HOST_MODE_ENABLED = !OCCASIONS_APP_ENABLED;
