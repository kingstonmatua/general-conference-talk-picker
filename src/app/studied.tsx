import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatShortDate, TalkListRow } from '@/components/talk-list-row';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { GuestSignUpCard } from '@/components/ui/guest-sign-up-card';
import { Ionicons } from '@/components/ui/icon';
import { SearchField } from '@/components/ui/search-field';
import { MaxContentWidth, Palette, Spacing } from '@/constants/theme';
import { getTalkById, type Talk } from '@/data/talks';
import { useAuth } from '@/hooks/use-auth';
import { useTalkStatus } from '@/hooks/use-talk-status';

const PAGE_SIZE = 50;

/**
 * Every talk the user has marked studied, most recently studied first,
 * with the date. Read-only on purpose: un-marking happens on the talk's
 * own page, so nobody loses a studied talk from a list by accident.
 */
export default function StudiedTalksScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { studiedIdsByRecency, getStatus } = useTalkStatus();
  const [query, setQuery] = useState('');
  const [visible, setVisible] = useState(PAGE_SIZE);

  const talks = useMemo(
    () => studiedIdsByRecency.map((id) => getTalkById(id)).filter((t): t is Talk => t !== undefined),
    [studiedIdsByRecency],
  );
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return talks;
    return talks.filter((t) => t.title.toLowerCase().includes(q) || t.speaker.toLowerCase().includes(q));
  }, [talks, query]);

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
            <ThemedText type="display">Studied talks</ThemedText>
            {user && (
              <ThemedText type="body" themeColor="textSecondary">
                {`${talks.length.toLocaleString()} ${talks.length === 1 ? 'talk' : 'talks'} studied, most recent first.`}
              </ThemedText>
            )}
          </View>

          {!user ? (
            <GuestSignUpCard body="Create a free account to mark talks as studied and keep a list of everything you’ve read." />
          ) : talks.length === 0 ? (
            <Card style={styles.emptyCard}>
              <ThemedText type="section">Nothing studied yet</ThemedText>
              <ThemedText type="body" themeColor="textSecondary">
                After you read a talk, tap “Mark as studied” on its page and it will show up here.
              </ThemedText>
              <Button label="Draw a talk" variant="primary" onPress={() => router.push('/draw')} />
            </Card>
          ) : (
            <>
              <SearchField value={query} onChangeText={setQuery} placeholder="Search studied talks" />
              <Card style={styles.listCard}>
                {filtered.slice(0, visible).map((talk, i, shown) => (
                  <TalkListRow
                    key={talk.id}
                    talk={talk}
                    note={`Studied ${formatShortDate(getStatus(talk.id).studiedAt)}`}
                    last={i === shown.length - 1}
                    onPress={() => router.push({ pathname: '/talk/[id]', params: { id: talk.id } })}
                  />
                ))}
                {filtered.length === 0 && (
                  <ThemedText type="body" themeColor="textSecondary" style={styles.hint}>
                    No studied talks match that search.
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
    </SafeAreaView>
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
  listCard: {
    paddingVertical: Spacing.xs,
  },
  hint: {
    paddingVertical: Spacing.md,
  },
  alignCenter: {
    alignSelf: 'center',
  },
});
