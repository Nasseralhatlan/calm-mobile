import { useRouter, useSegments } from 'expo-router';
import { useEffect, useRef } from 'react';

import { HOST_MODE_ENABLED } from '@/constants/features';
import { useAppMode } from '@/data/app-mode';
import { useAuthState } from '@/data/auth-state';
import { setModeBridge } from '@/lib/api';

/**
 * Decides which shell the user lands in on launch, and keeps non-hosts out of
 * the host shell.
 *
 * - Not signed in, or not a host (`is_host` = owns ≥1 place incl. drafts) →
 *   guest only; bounced out of the host shell if they somehow reach it.
 * - Signed-in host → restored to the last shell they opened (10-day TTL via
 *   `savedMode`), defaulting to host when there's no valid saved mode.
 * - Any host endpoint returning 403 → demoted to guest and persisted.
 */
export function ModeBootstrap() {
  const router = useRouter();
  const segments = useSegments();
  const { savedMode, isHydrated: modeHydrated, setMode } = useAppMode();
  const { user, isAuthed, isHydrated: authHydrated } = useAuthState();
  const restored = useRef(false);

  const inHostShell = (segments as string[]).includes('(host)');
  const hostAllowed =
    HOST_MODE_ENABLED && isAuthed && user?.is_host === true;
  const hydrated = modeHydrated && authHydrated;

  // A host endpoint can revoke access at runtime (403) — drop to guest + persist.
  useEffect(() => {
    setModeBridge({
      onHostForbidden: () => {
        setMode('guest').catch(() => {});
        router.replace('/(tabs)');
      },
    });
    return () => setModeBridge(null);
  }, [setMode, router]);

  // Continuous guard: never let a non-host sit in the host shell (covers
  // signed-out users, non-hosts, and sign-out while inside host). We navigate
  // out but DON'T overwrite the saved preference, so a host's last mode survives
  // a sign-out and is restored on the next sign-in.
  useEffect(() => {
    if (!hydrated) return;
    if (!hostAllowed && inHostShell) router.replace('/(tabs)');
  }, [hydrated, hostAllowed, inHostShell, router]);

  // Once on launch: send a host to their last shell (default host).
  useEffect(() => {
    if (!hydrated || restored.current) return;
    if (!hostAllowed) return;
    restored.current = true;
    const target = savedMode ?? 'host';
    setMode(target).catch(() => {});
    if (target === 'host' && !inHostShell) router.replace('/(host)');
    if (target === 'guest' && inHostShell) router.replace('/(tabs)');
    // inHostShell intentionally read once at restore time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, hostAllowed, savedMode, setMode, router]);

  return null;
}
