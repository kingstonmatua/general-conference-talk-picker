import { getTalkById, TALKS, type Talk } from '@/data/talks';
import { SPEAKER_OPTIONS, speakerKey } from '@/lib/draw-scope';

/** Groupings for "Put back… by speaker / by conference" on /drawn. */

export const TOTAL_TALKS = TALKS.length;

export type BagGroup = { key: string; label: string; talkIds: string[] };

/** Drawn talk ids → Talk objects, dropping any id no longer in the dataset. */
export function drawnTalks(ids: readonly string[]): Talk[] {
  return ids.map((id) => getTalkById(id)).filter((t): t is Talk => t !== undefined);
}

const SPEAKER_NAME_BY_KEY = new Map(SPEAKER_OPTIONS.map((s) => [s.key, s.name]));
const MONTH_NAMES: Record<number, string> = { 4: 'April', 10: 'October' };

/** One group per speaker (spelling variants merged), most draws first. */
export function groupBySpeaker(talks: Talk[]): BagGroup[] {
  const groups = new Map<string, BagGroup>();
  for (const t of talks) {
    const key = speakerKey(t.speaker);
    const group = groups.get(key) ?? { key, label: SPEAKER_NAME_BY_KEY.get(key) ?? t.speaker, talkIds: [] };
    group.talkIds.push(t.id);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.talkIds.length - a.talkIds.length || a.label.localeCompare(b.label));
}

/** One group per conference ("October 2026"), newest conference first. */
export function groupByConference(talks: Talk[]): BagGroup[] {
  const groups = new Map<string, BagGroup & { sort: number }>();
  for (const t of talks) {
    const key = `${t.year}-${t.month}`;
    const group = groups.get(key) ?? {
      key,
      label: `${MONTH_NAMES[t.month] ?? `Month ${t.month}`} ${t.year}`,
      talkIds: [],
      sort: t.year * 100 + t.month,
    };
    group.talkIds.push(t.id);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.sort - a.sort).map(({ sort: _sort, ...g }) => g);
}
