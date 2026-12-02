import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { useAppForeground } from '@/hooks/use-app-foreground';
import { useAuth } from '@/hooks/use-auth';
import { supabase } from '@/lib/supabase';

type Status = { isStudied: boolean; isFavorite: boolean; studiedAt: string | null };

type TalkStatusContextValue = {
  loading: boolean;
  getStatus: (talkId: string) => Status;
  studiedCount: number;
  favoriteIds: string[];
  /** talk_id of every studied talk, most-recently-studied first. */
  studiedIdsByRecency: string[];
  markStudied: (talkId: string) => Promise<void>;
  unmarkStudied: (talkId: string) => Promise<void>;
  setFavorite: (talkId: string, favorite: boolean) => Promise<void>;
  currentStreak: number;
  longestStreak: number;
};

const EMPTY_STATUS: Status = { isStudied: false, isFavorite: false, studiedAt: null };

/** This device's IANA time zone (e.g. "America/Denver"), or null if unknown. */
function deviceTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

function toStatusMap(rows: { talk_id: string; is_studied: boolean; is_favorite: boolean; studied_at: string | null }[]) {
  const next: Record<string, Status> = {};
  for (const row of rows) {
    next[row.talk_id] = { isStudied: row.is_studied, isFavorite: row.is_favorite, studiedAt: row.studied_at };
  }
  return next;
}

const TalkStatusContext = createContext<TalkStatusContextValue | null>(null);

export function TalkStatusProvider({ children }: { children: ReactNode }) {
  const { user, promptSignUp } = useAuth();
  const [statusByTalkId, setStatusByTalkId] = useState<Record<string, Status>>({});
  const [loading, setLoading] = useState(false);
  const [currentStreak, setCurrentStreak] = useState(0);
  const [longestStreak, setLongestStreak] = useState(0);

  const refreshStreaks = useCallback(() => {
    supabase.rpc('get_study_streaks').then(({ data, error }) => {
      if (error || !data || data.length === 0) return;
      setCurrentStreak(data[0].current_streak ?? 0);
      setLongestStreak(data[0].longest_streak ?? 0);
    });
  }, []);

  // The signed-in user right now, so a slow refresh can't apply to the
  // wrong account after a sign-out or account switch.
  const userIdRef = useRef<string | null>(user?.id ?? null);
  useEffect(() => {
    userIdRef.current = user?.id ?? null;
  }, [user]);

  useEffect(() => {
    if (!user) {
      setStatusByTalkId({});
      setCurrentStreak(0);
      setLongestStreak(0);
      return;
    }
    // Streaks count days in the user's own time zone (supabase/timezone.sql),
    // so save it first. If that SQL isn't installed yet the call just fails
    // and streaks stay in UTC, as before.
    const tz = deviceTimeZone();
    if (tz) {
      supabase.rpc('set_my_timezone', { p_timezone: tz }).then(() => refreshStreaks());
    } else {
      refreshStreaks();
    }
    let cancelled = false;
    setLoading(true);
    supabase
      .from('talk_status')
      .select('talk_id, is_studied, is_favorite, studied_at')
      .then(({ data, error }) => {
        if (cancelled) return;
        if (!error && data) setStatusByTalkId(toStatusMap(data));
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, refreshStreaks]);

  // Coming back to the app: pick up talks studied or saved on another device,
  // and streaks (which also roll over at midnight).
  const refreshFromServer = useCallback(async () => {
    const forUser = userIdRef.current;
    if (!forUser) return;
    refreshStreaks();
    const { data, error } = await supabase.from('talk_status').select('talk_id, is_studied, is_favorite, studied_at');
    if (error || !data || forUser !== userIdRef.current) return;
    setStatusByTalkId(toStatusMap(data));
  }, [refreshStreaks]);
  useAppForeground(refreshFromServer);

  const getStatus = useCallback(
    (talkId: string) => statusByTalkId[talkId] ?? EMPTY_STATUS,
    [statusByTalkId],
  );

  const patch = useCallback((talkId: string, partial: Partial<Status>) => {
    setStatusByTalkId((prev) => ({
      ...prev,
      [talkId]: { ...(prev[talkId] ?? EMPTY_STATUS), ...partial },
    }));
  }, []);

  const markStudied = useCallback(
    async (talkId: string) => {
      if (!user) return promptSignUp();
      patch(talkId, { isStudied: true, studiedAt: new Date().toISOString() });
      const { error } = await supabase.rpc('mark_talk_studied', { p_talk_id: talkId });
      if (error) patch(talkId, { isStudied: false });
      else refreshStreaks();
    },
    [user, promptSignUp, patch, refreshStreaks],
  );

  const unmarkStudied = useCallback(
    async (talkId: string) => {
      if (!user) return promptSignUp();
      patch(talkId, { isStudied: false });
      // Unmarking never touches study_events, so streaks are unaffected —
      // no refreshStreaks() call needed here (see schema.sql).
      const { error } = await supabase.rpc('unmark_talk_studied', { p_talk_id: talkId });
      if (error) patch(talkId, { isStudied: true });
    },
    [user, promptSignUp, patch],
  );

  const setFavorite = useCallback(
    async (talkId: string, favorite: boolean) => {
      if (!user) return promptSignUp();
      patch(talkId, { isFavorite: favorite });
      const { error } = await supabase.rpc('set_talk_favorite', {
        p_talk_id: talkId,
        p_favorite: favorite,
      });
      if (error) patch(talkId, { isFavorite: !favorite });
    },
    [user, promptSignUp, patch],
  );

  const studiedCount = useMemo(
    () => Object.values(statusByTalkId).filter((s) => s.isStudied).length,
    [statusByTalkId],
  );
  const favoriteIds = useMemo(
    () => Object.entries(statusByTalkId).filter(([, s]) => s.isFavorite).map(([id]) => id),
    [statusByTalkId],
  );
  const studiedIdsByRecency = useMemo(
    () =>
      Object.entries(statusByTalkId)
        .filter(([, s]) => s.isStudied)
        .sort(([, a], [, b]) => (b.studiedAt ?? '').localeCompare(a.studiedAt ?? ''))
        .map(([id]) => id),
    [statusByTalkId],
  );

  const value = useMemo<TalkStatusContextValue>(
    () => ({
      loading,
      getStatus,
      studiedCount,
      favoriteIds,
      studiedIdsByRecency,
      markStudied,
      unmarkStudied,
      setFavorite,
      currentStreak,
      longestStreak,
    }),
    [
      loading,
      getStatus,
      studiedCount,
      favoriteIds,
      studiedIdsByRecency,
      markStudied,
      unmarkStudied,
      setFavorite,
      currentStreak,
      longestStreak,
    ],
  );

  return <TalkStatusContext.Provider value={value}>{children}</TalkStatusContext.Provider>;
}

export function useTalkStatus() {
  const ctx = useContext(TalkStatusContext);
  if (!ctx) throw new Error('useTalkStatus must be used within a TalkStatusProvider');
  return ctx;
}
