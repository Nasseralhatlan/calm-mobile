import PostHog from "posthog-react-native";
import { Platform } from "react-native";

import {
    AnalyticsEvent,
    PLATFORM_ANDROID,
    PLATFORM_IOS,
    SUPER_PROP_PLATFORM,
    type AnalyticsEventName,
} from "@/constants/analytics-events";

// Public, write-only client key — safe to ship in the app bundle. EU region: the
// US ingestion endpoint rejects this key, so the host must be eu.i.posthog.com.
const POSTHOG_API_KEY = "phc_CEtfemeSbkqYFae2wkyAd8kcGsAvZ6vXHPdbJ4fvzv3w";
const POSTHOG_HOST = "https://eu.i.posthog.com";

const platform = Platform.OS === "ios" ? PLATFORM_IOS : PLATFORM_ANDROID;

// One client for the whole app. EVENTS ONLY — we never wrap the tree in
// PostHogProvider, so there is no touch/screen autocapture. Session replay stays
// off (its native module isn't installed either). Person profiles are created
// only once we identify a real user. Session timeout is the SDK default
// (~30 min backgrounded) — deliberately NOT overridden, or a "session" would
// span days. Persistence defaults to 'file' → uses expo-file-system, so the
// distinct_id and super properties survive app restarts.
// Constructing the client must NEVER be able to break app startup (this module
// is imported by the provider tree). If init throws, analytics is simply
// disabled and every method below no-ops.
let posthog: PostHog | null = null;
try {
    posthog = new PostHog(POSTHOG_API_KEY, {
        host: POSTHOG_HOST,
        personProfiles: "identified_only",
        captureAppLifecycleEvents: false,
        enableSessionReplay: false,
    });
} catch (e) {
    if (__DEV__) console.warn("[analytics] init failed — disabled", e);
}

// reset() can drop registered super properties, so we re-register after every
// reset (see analytics.reset).
function registerPlatform() {
    if (!posthog) return;
    try {
        posthog.register({ [SUPER_PROP_PLATFORM]: platform });
    } catch {
        // never let analytics setup crash the app
    }
}
registerPlatform();

type EventProps = Record<string, string | number | boolean | null | undefined>;

// Drop undefined values so an absent optional (e.g. an open-ended date range)
// never ships as an empty key.
function clean(
    props?: EventProps,
): Record<string, string | number | boolean | null> | undefined {
    if (!props) return undefined;
    const out: Record<string, string | number | boolean | null> = {};
    for (const [k, v] of Object.entries(props)) if (v !== undefined) out[k] = v;
    return out;
}

// Per-session de-dupe for the binary scroll:*/end:* flags — they would otherwise
// fire on every scroll frame. Keyed by event + a discriminator (place_id, or a
// results-query signature) so a genuinely new scroller re-fires. Cleared on
// reset() so a post-logout session starts fresh.
const firedOnce = new Set<string>();

// Last seen scroll offset per surface (for scroll-direction detection).
const scrollLastY: Record<string, number> = {};

export const analytics = {
    /** Attribute all further events to the Calm user UUID. Idempotent. */
    identify(userUuid: string | null | undefined) {
        if (!userUuid || !posthog) return;
        if (__DEV__) console.log("[analytics] identify", userUuid);
        try {
            posthog.identify(userUuid);
        } catch {
            // swallow — analytics must never break the app
        }
    },

    /** Clear identity on logout: fresh anonymous id, platform re-registered. */
    reset() {
        firedOnce.clear();
        if (!posthog) return;
        if (__DEV__) console.log("[analytics] reset");
        try {
            posthog.reset();
            registerPlatform();
        } catch {
            // swallow
        }
    },

    /** Fire one event. Never throws into the caller. */
    capture(event: AnalyticsEventName, props?: EventProps) {
        if (!posthog) return;
        const cleaned = clean(props);
        if (__DEV__) console.log("[analytics]", event, cleaned ?? "");
        try {
            posthog.capture(event, cleaned);
        } catch {
            // swallow
        }
    },

    /**
     * Fire a binary flag at most once per scroller per session. `key` is the
     * scroller discriminator (place_id, or a results-query signature).
     */
    captureOnce(event: AnalyticsEventName, key: string, props?: EventProps) {
        const dedupeKey = `${event}::${key}`;
        if (firedOnce.has(dedupeKey)) return;
        firedOnce.add(dedupeKey);
        this.capture(event, props);
    },

    /**
     * Feed scroll direction, fired at most once per (surface, direction) per
     * session — call from a scroll handler with the current Y offset.
     */
    trackScroll(surface: string, y: number) {
        const last = scrollLastY[surface] ?? 0;
        const dir = y > last + 8 ? "down" : y < last - 8 ? "up" : null;
        scrollLastY[surface] = y;
        if (!dir) return;
        this.captureOnce(AnalyticsEvent.scrollFeed, `${surface}:${dir}`, {
            surface,
            direction: dir,
        });
    },
};

export { AnalyticsEvent };
