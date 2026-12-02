import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatShortDate, TalkListRow } from '@/components/talk-list-row';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Ionicons } from '@/components/ui/icon';
import { SearchField } from '@/components/ui/search-field';
import { MaxContentWidth, Palette, Spacing } from '@/constants/theme';
import { useDrawBag } from '@/hooks/use-draw-bag';
import { drawnTalks, groupByConference, groupBySpeaker, TOTAL_TALKS, type BagGroup } from '@/lib/draw-bag';

const PAGE_SIZE = 50;

type Step =
  | { kind: 'menu' }
  | { kind: 'speaker' }
  | { kind: 'conference' }
  | { kind: 'confirm'; title: string; talkIds: string[] | 'all' };

/**
 * Every talk taken out of the bag, newest draw first (BAG_PLAN.md). Put
 * one back, or use "Put back…" for all of them, one speaker, or one
 * conference. Never touches studied status.
 */
export default function DrawnTalksScreen() {
  const router = useRouter();
  const { drawnIdsByRecency, drawnAt, putBack, putBackAll } = useDrawBag();
  const [query, setQuery] = useState('');
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [step, setStep] = useState<Step | null>(null);
  const [groupQuery, setGroupQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  const talks = useMemo(() => drawnTalks(drawnIdsByRecency), [drawnIdsByRecency]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return talks;
    return talks.filter((t) => t.title.toLowerCase().includes(q) || t.speaker.toLowerCase().includes(q));
  }, [talks, query]);
  const speakerGroups = useMemo(() => groupBySpeaker(talks), [talks]);
  const conferenceGroups = useMemo(() => groupByConference(talks), [talks]);

  const closeModal = () => {
    setStep(null);
    setGroupQuery('');
  };

  const confirm = async (talkIds: string[] | 'all') => {
    setWorking(true);
    const result = talkIds === 'all' ? await putBackAll() : await putBack(talkIds);
    setWorking(false);
    setError(result);
    closeModal();
  };

  const openTalk = (id: string) => router.push({ pathname: '/talk/[id]', params: { id } });

  const groupList = (groups: BagGroup[], titleFor: (g: BagGroup) => string) => {
    const q = groupQuery.trim().toLowerCase();
    const shown = q ? groups.filter((g) => g.label.toLowerCase().includes(q)) : groups;
    return (
      <>
        <SearchField value={groupQuery} onChangeText={setGroupQuery} placeholder="Search" />
        <ScrollView style={styles.modalScroll}>
          {shown.map((g) => (
            <Pressable
              key={g.key}
              accessibilityRole="button"
              onPress={() => setStep({ kind: 'confirm', title: titleFor(g), talkIds: g.talkIds })}
              style={styles.groupRow}>
              <ThemedText type="body" style={styles.groupLabel}>
                {g.label}
              </ThemedText>
              <ThemedText type="metadata" themeColor="textSecondary">
                {g.talkIds.length} drawn
              </ThemedText>
            </Pressable>
          ))}
          {shown.length === 0 && (
            <ThemedText type="metadata" themeColor="textSecondary" style={styles.hint}>
              Nothing matches that search.
            </ThemedText>
          )}
        </ScrollView>
        <Button label="Back" variant="secondary" onPress={() => setStep({ kind: 'menu' })} style={styles.alignEnd} />
      </>
    );
  };

  const confirmCount = step?.kind === 'confirm' ? (step.talkIds === 'all' ? talks.length : step.talkIds.length) : 0;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.content}>
          <Pressable onPress={() => router.back()} hitSlop={8} style={styles.backRow}>
            <Ionicons name="chevron-back" size={18} color={Palette.secondaryInk} />
            <ThemedText type="control" themeColor="textSecondary">
              Back
            </ThemedText>
          </Pressable>

          <View style={styles.titleBlock}>
            <ThemedText type="display">Drawn talks</ThemedText>
            <ThemedText type="body" themeColor="textSecondary">
              {`${talks.length.toLocaleString()} drawn · ${(TOTAL_TALKS - talks.length).toLocaleString()} left in your bag. Putting a talk back lets you draw it again — it doesn’t change what you’ve studied.`}
            </ThemedText>
          </View>

          {talks.length === 0 ? (
            <Card style={styles.emptyCard}>
              <ThemedText type="section">Your bag is full</ThemedText>
              <ThemedText type="body" themeColor="textSecondary">
                You haven’t drawn any talks yet. Each talk you draw comes out of your bag and shows up here.
              </ThemedText>
              <Button label="Draw a talk" variant="primary" onPress={() => router.push('/draw')} />
            </Card>
          ) : (
            <>
              <View style={styles.controls}>
                <View style={styles.search}>
                  <SearchField value={query} onChangeText={setQuery} placeholder="Search drawn talks" />
                </View>
                <Button label="Put back…" variant="secondary" onPress={() => setStep({ kind: 'menu' })} />
              </View>

              {error && (
                <ThemedText type="metadata" style={styles.errorText}>
                  {error}
                </ThemedText>
              )}

              <Card style={styles.listCard}>
                {filtered.slice(0, visible).map((talk, i, shown) => (
                  <TalkListRow
                    key={talk.id}
                    talk={talk}
                    last={i === shown.length - 1}
                    onPress={() => openTalk(talk.id)}
                    note={`Drawn ${formatShortDate(drawnAt[talk.id])}`}
                    actionLabel="Put back"
                    onAction={async () => setError(await putBack([talk.id]))}
                  />
                ))}
                {filtered.length === 0 && (
                  <ThemedText type="body" themeColor="textSecondary" style={styles.hint}>
                    No drawn talks match that search.
                  </ThemedText>
                )}
              </Card>

              {filtered.length > visible && (
                <Button
                  label={`Show more (${(filtered.length - visible).toLocaleString()} more)`}
                  variant="secondary"
                  onPress={() => setVisible((v) => v + PAGE_SIZE)}
                  style={styles.alignCenter}
                />
              )}
            </>
          )}
        </View>
      </ScrollView>

      <Modal visible={step !== null} transparent animationType="fade" onRequestClose={closeModal}>
        <Pressable style={styles.modalOverlay} onPress={working ? undefined : closeModal}>
          <Pressable onPress={(e) => e.stopPropagation()} style={styles.modalCardWrap}>
            <Card style={styles.modalCard}>
              {step?.kind === 'menu' && (
                <>
                  <ThemedText type="section">Put back in your bag</ThemedText>
                  <MenuRow
                    label="All drawn talks"
                    detail={`${talks.length.toLocaleString()} talks`}
                    onPress={() => setStep({ kind: 'confirm', title: 'Put every drawn talk back', talkIds: 'all' })}
                  />
                  <MenuRow
                    label="By speaker"
                    detail={`${speakerGroups.length} ${speakerGroups.length === 1 ? 'speaker' : 'speakers'}`}
                    onPress={() => setStep({ kind: 'speaker' })}
                  />
                  <MenuRow
                    label="By conference"
                    detail={`${conferenceGroups.length} ${conferenceGroups.length === 1 ? 'conference' : 'conferences'}`}
                    onPress={() => setStep({ kind: 'conference' })}
                    last
                  />
                  <Button label="Cancel" variant="secondary" onPress={closeModal} style={styles.alignEnd} />
                </>
              )}

              {step?.kind === 'speaker' && (
                <>
                  <ThemedText type="section">Put back by speaker</ThemedText>
                  {groupList(speakerGroups, (g) => `Talks by ${g.label}`)}
                </>
              )}

              {step?.kind === 'conference' && (
                <>
                  <ThemedText type="section">Put back by conference</ThemedText>
                  {groupList(conferenceGroups, (g) => `Talks from ${g.label}`)}
                </>
              )}

              {step?.kind === 'confirm' && (
                <>
                  <ThemedText type="section">
                    {`Put ${confirmCount.toLocaleString()} ${confirmCount === 1 ? 'talk' : 'talks'} back in your bag?`}
                  </ThemedText>
                  <ThemedText type="body" themeColor="textSecondary">
                    {`${step.title}. You’ll be able to draw ${confirmCount === 1 ? 'it' : 'them'} again. This doesn’t change what you’ve studied.`}
                  </ThemedText>
                  <View style={styles.confirmActions}>
                    <Button label="Cancel" variant="secondary" onPress={closeModal} disabled={working} />
                    <Button label="Put back" variant="primary" onPress={() => confirm(step.talkIds)} disabled={working} />
                  </View>
                </>
              )}
            </Card>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

function MenuRow({ label, detail, onPress, last }: { label: string; detail: string; onPress: () => void; last?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[styles.groupRow, last && styles.noDivider]}>
      <ThemedText type="body" style={styles.groupLabel}>
        {label}
      </ThemedText>
      <View style={styles.menuDetail}>
        <ThemedText type="metadata" themeColor="textSecondary">
          {detail}
        </ThemedText>
        <Ionicons name="chevron-forward" size={16} color={Palette.secondaryInk} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Palette.canvas,
  },
  scrollContent: {
    alignItems: 'center',
    paddingBottom: Spacing.xxxl,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    gap: Spacing.lg,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    alignSelf: 'flex-start',
  },
  titleBlock: {
    gap: Spacing.xs,
  },
  emptyCard: {
    gap: Spacing.md,
    alignItems: 'flex-start',
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  search: {
    flex: 1,
  },
  listCard: {
    paddingVertical: Spacing.xs,
  },
  hint: {
    paddingVertical: Spacing.md,
  },
  errorText: {
    color: Palette.terracotta,
  },
  alignCenter: {
    alignSelf: 'center',
  },
  alignEnd: {
    alignSelf: 'flex-end',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(38, 24, 69, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  modalCardWrap: {
    width: '100%',
    alignItems: 'center',
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    gap: Spacing.md,
    overflow: 'hidden',
  },
  modalScroll: {
    // Fixed height, not maxHeight — same react-native-web note as /draw's dropdowns.
    height: 280,
  },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Palette.warmBorder,
  },
  noDivider: {
    borderBottomWidth: 0,
  },
  groupLabel: {
    flex: 1,
    color: Palette.purpleInk,
  },
  menuDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  confirmActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.sm,
  },
});
