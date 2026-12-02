import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { useAppForeground } from '@/hooks/use-app-foreground';
import { useAuth } from '@/hooks/use-auth';
import { supabase } from '@/lib/supabase';

/**
 * The draw bag: every talk starts in it, drawing a talk takes it out, and
 * "Put back" returns it (see BAG_PLAN.md). Separate from studied — nothing
 * here touches talk_status.
 *
 * Stores what was DRAWN (talk id → when), not what's left, so new
 * conference talks are automatically in the bag.
 *
 * Signed in: `drawn_talks` in Supabase (supabase/draw-bag.sql), synced
 * across devices. Guests: AsyncStorage on the device; on sign-in those
 * draws are copied to the account (rows already there win) and the device
 * copy is cleared.
 */

const GUEST_KEY = 'gctp.drawBag.v1';
// Keeps each `talk_id in (...)` request URL a sensible length.
const DELETE_CHUNK = 150;

// Expo Router's web build prerenders in Node where AsyncStorage's web shim
// would crash — same guard as src/lib/supabase.ts.
const isServerRender = Platform.OS === 'web' && typeof window === 'undefined';

type DrawnMap = Record<string, string>;

type DrawBagContextValue = {
  loading: boolean;
  drawnIds: ReadonlySet<string>;
  /** When each drawn talk was drawn (ISO timestamp), by talk id. */
  drawnAt: Readonly<Record<string, string>>;
  /** Drawn talk ids, most recently drawn first. */
  drawnIdsByRecency: string[];
  isDrawn: (talkId: string) => boolean;
  /** Take a talk out of the bag. */
  recordDraw: (talkId: string) => void;
  /** Put talks back in the bag. Resolves with an error message, or null. */
  putBack: (talkIds: string[]) => Promise<string | null>;
  /** Put every drawn talk back. */
  putBackAll: () => Promise<string | null>;
};

const DrawBagContext = createContext<DrawBagContextValue | null>(null);

function parseGuest(raw: string | null): DrawnMap {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const out: DrawnMap = {};
    for (const [id, at] of Object.entries(parsed)) {
      if (typeof at === 'string') out[id] = at;
    }
    return out;
  } catch {
    return {};
  }
}

const FRIENDLY_ERROR = 'Couldn’t update your bag. Check your connection and try again.';

export function DrawBagProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [drawn, setDrawn] = useState<DrawnMap>({});
  const [loading, setLoading] = useState(false);
  // Mirrors `drawn` for async code that must see the latest value. Every
  // write goes through setBoth so the two never drift.
  const drawnRef = useRef<DrawnMap>({});
  const setBoth = useCallback((next: DrawnMap) => {
    drawnRef.current = next;
    setDrawn(next);
  }, []);
  // Whether the guest (device) bag is what's currently loaded — writes for
  // guests go to AsyncStorage only once it has been read, so an early draw
  // can't overwrite a saved bag that hasn't loaded yet.
  const guestReadyRef = useRef(false);
  // The signed-in user right now, so a slow refresh can't apply to the
  // wrong account after a sign-out or account switch.
  const userIdRef = useRef(userId);
  useEffect(() => {
    userIdRef.current = userId;
  }, [userId]);

  useEffect(() => {
    if (isServerRender) return;
    let cancelled = false;
    guestReadyRef.current = false;

    if (!userId) {
      AsyncStorage.getItem(GUEST_KEY)
        .then((raw) => {
          if (cancelled) return;
          setBoth(parseGuest(raw));
          guestReadyRef.current = true;
        })
        .catch(() => {
          if (!cancelled) guestReadyRef.current = true;
        });
      return () => {
        cancelled = true;
      };
    }

    setLoading(true);
    (async () => {
      // Carry over anything drawn while signed out.
      const guest = parseGuest(await AsyncStorage.getItem(GUEST_KEY).catch(() => null));
      const guestRows = Object.entries(guest).map(([talk_id, drawn_at]) => ({ user_id: userId, talk_id, drawn_at }));
      if (guestRows.length > 0) {
        const { error } = await supabase
          .from('drawn_talks')
          .upsert(guestRows, { onConflict: 'user_id,talk_id', ignoreDuplicates: true });
        if (!error) await AsyncStorage.removeItem(GUEST_KEY).catch(() => {});
      }

      const { data, error } = await supabase.from('drawn_talks').select('talk_id, drawn_at');
      if (cancelled) return;
      if (!error && data) {
        const next: DrawnMap = {};
        for (const row of data) next[row.talk_id] = row.drawn_at;
        setBoth(next);
      }
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [userId, setBoth]);

  // Coming back to the app: pick up draws / put-backs made on another
  // device. Signed-in only — a guest's bag lives on this device alone.
  const refreshFromServer = useCallback(async () => {
    if (!userId) return;
    const forUser = userId;
    const { data, error } = await supabase.from('drawn_talks').select('talk_id, drawn_at');
    if (error || !data || forUser !== userIdRef.current) return;
    const next: DrawnMap = {};
    for (const row of data) next[row.talk_id] = row.drawn_at;
    setBoth(next);
  }, [userId, setBoth]);
  useAppForeground(refreshFromServer);

  const saveGuest = useCallback((next: DrawnMap) => {
    if (isServerRender || !guestReadyRef.current) return;
    AsyncStorage.setItem(GUEST_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const apply = useCallback(
    (next: DrawnMap) => {
      setBoth(next);
      if (!userId) saveGuest(next);
    },
    [userId, saveGuest, setBoth],
  );

  const recordDraw = useCallback(
    (talkId: string) => {
      const prev = drawnRef.current;
      if (prev[talkId]) return;
      const drawnAt = new Date().toISOString();
      apply({ ...prev, [talkId]: drawnAt });
      if (!userId) return;
      supabase
        .from('drawn_talks')
        .upsert({ user_id: userId, talk_id: talkId, drawn_at: drawnAt }, { onConflict: 'user_id,talk_id', ignoreDuplicates: true })
        .then(({ error }) => {
          if (!error) return;
          // Couldn't save: put it back locally so the device matches the account.
          const { [talkId]: _removed, ...rest } = drawnRef.current;
          apply(rest);
        });
    },
    [userId, apply],
  );

  const putBack = useCallback(
    async (talkIds: string[]) => {
      const prev = drawnRef.current;
      const ids = talkIds.filter((id) => prev[id]);
      if (ids.length === 0) return null;
      const next = { ...prev };
      for (const id of ids) delete next[id];
      apply(next);
      if (!userId) return null;
      for (let i = 0; i < ids.length; i += DELETE_CHUNK) {
        const { error } = await supabase
          .from('drawn_talks')
          .delete()
          .eq('user_id', userId)
          .in('talk_id', ids.slice(i, i + DELETE_CHUNK));
        if (error) {
          // Restore whatever wasn't deleted yet.
          const restored = { ...drawnRef.current };
          for (const id of ids.slice(i)) restored[id] = prev[id];
          apply(restored);
          return FRIENDLY_ERROR;
        }
      }
      return null;
    },
    [userId, apply],
  );

  const putBackAll = useCallback(async () => {
    const prev = drawnRef.current;
    if (Object.keys(prev).length === 0) return null;
    apply({});
    if (!userId) return null;
    const { error } = await supabase.from('drawn_talks').delete().eq('user_id', userId);
    if (error) {
      apply(prev);
      return FRIENDLY_ERROR;
    }
    return null;
  }, [userId, apply]);

  const drawnIds = useMemo(() => new Set(Object.keys(drawn)), [drawn]);
  const drawnIdsByRecency = useMemo(
    () =>
      Object.entries(drawn)
        .sort(([, a], [, b]) => b.localeCompare(a))
        .map(([id]) => id),
    [drawn],
  );
  const isDrawn = useCallback((talkId: string) => drawnIds.has(talkId), [drawnIds]);

  const value = useMemo<DrawBagContextValue>(
    () => ({ loading, drawnIds, drawnAt: drawn, drawnIdsByRecency, isDrawn, recordDraw, putBack, putBackAll }),
    [loading, drawnIds, drawn, drawnIdsByRecency, isDrawn, recordDraw, putBack, putBackAll],
  );

  return <DrawBagContext.Provider value={value}>{children}</DrawBagContext.Provider>;
}

export function useDrawBag() {
  const ctx = useContext(DrawBagContext);
  if (!ctx) throw new Error('useDrawBag must be used within a DrawBagProvider');
  return ctx;
}
