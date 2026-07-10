import * as SecureStore from 'expo-secure-store';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type AppMode = 'guest' | 'host';

const MODE_KEY = 'calm.app.mode';
// The saved mode is "the last shell the user opened" — only honored for 10 days.
// After that (or with no saved value) a host defaults back into host (see
// ModeBootstrap). Opening a shell rewrites the value, refreshing the window.
const MODE_TTL_MS = 10 * 24 * 60 * 60 * 1000;

// Read the persisted preference, applying the TTL. Returns null when there's no
// valid (present + non-expired) saved mode. Legacy bare-string values (pre-TTL
// installs) are honored once, without expiry, so they aren't disrupted.
async function readSavedMode(): Promise<AppMode | null> {
  try {
    const raw = await SecureStore.getItemAsync(MODE_KEY);
    if (!raw) return null;
    if (raw === 'host' || raw === 'guest') return raw; // legacy format
    const parsed = JSON.parse(raw) as { mode?: AppMode; ts?: number };
    if (parsed.mode !== 'host' && parsed.mode !== 'guest') return null;
    if (typeof parsed.ts !== 'number') return null;
    if (Date.now() - parsed.ts > MODE_TTL_MS) return null; // expired
    return parsed.mode;
  } catch {
    return null;
  }
}

interface AppModeContext {
  /** The live shell the app is currently in (default `guest`). */
  mode: AppMode;
  /** The persisted, non-expired preference — null if none/expired. */
  savedMode: AppMode | null;
  isHydrated: boolean;
  setMode: (next: AppMode) => Promise<void>;
}

const Ctx = createContext<AppModeContext>({
  mode: 'guest',
  savedMode: null,
  isHydrated: false,
  setMode: async () => {},
});

export function AppModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<AppMode>('guest');
  const [savedMode, setSavedMode] = useState<AppMode | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = await readSavedMode();
      if (cancelled) return;
      setSavedMode(saved);
      // Don't auto-enter the host shell here; ModeBootstrap decides the launch
      // shell once it knows whether the user is a signed-in host.
      if (saved === 'guest' || saved === 'host') setModeState(saved);
      setIsHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setMode = useCallback(async (next: AppMode) => {
    setModeState(next);
    setSavedMode(next);
    try {
      await SecureStore.setItemAsync(
        MODE_KEY,
        JSON.stringify({ mode: next, ts: Date.now() }),
      );
    } catch (e) {
      console.warn('[app-mode] persist failed', e);
    }
  }, []);

  const value = useMemo(
    () => ({ mode, savedMode, isHydrated, setMode }),
    [mode, savedMode, isHydrated, setMode],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppMode(): AppModeContext {
  return useContext(Ctx);
}
