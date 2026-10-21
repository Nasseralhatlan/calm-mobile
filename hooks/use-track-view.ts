import { useEffect, useRef } from "react";

import type { AnalyticsEventName } from "@/constants/analytics-events";
import { analytics } from "@/lib/analytics";

type ViewProps = Record<string, string | number | boolean | null | undefined>;

/**
 * Fire a `view:*` event once, when the screen (and the data its props need) is
 * ready. Pass `ready: false` to wait for a load to finish; the event still fires
 * only ONCE per screen instance.
 *
 * Firing is keyed to mount, not focus — returning from a pushed child (e.g. the
 * photo gallery) does NOT refire, since the screen stays mounted underneath, so
 * one visit counts as one view. A fresh navigation or a deep link mounts a new
 * instance and fires again, which is what the funnel wants.
 */
export function useTrackView(
    event: AnalyticsEventName,
    ready: boolean = true,
    props?: ViewProps,
) {
    const fired = useRef(false);
    // Capture the latest props without retriggering the effect, so the event
    // carries the values as they are at the moment it actually fires.
    const propsRef = useRef(props);
    propsRef.current = props;

    useEffect(() => {
        if (fired.current || !ready) return;
        fired.current = true;
        analytics.capture(event, propsRef.current);
    }, [event, ready]);
}
