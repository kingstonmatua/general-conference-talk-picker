import { Link, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatShortDate, TalkListRow } from '@/components/talk-list-row';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { GuestSignUpCard } from '@/components/ui/guest-sign-up-card';
import { HeroBanner } from '@/components/ui/hero-banner';
import { StatTile } from '@/components/ui/stat-tile';
import { TalkCard } from '@/components/ui/talk-card';
import { BottomTabInset, MaxContentWidth, Palette, Spacing } from '@/constants/theme';
import { formatTalkMeta, getTalkById } from '@/data/talks';
import { drawnTalks, TOTAL_TALKS } from '@/lib/draw-bag';
import { useAuth } from '@/hooks/use-auth';
import { useDrawBag } from '@/hooks/use-draw-bag';
import { useTalkStatus } from '@/hooks/use-talk-status';

export default function HomeScreen() {
  const { user } = useAuth();
  const { studiedCount, favoriteIds, currentStreak, getStatus, markStudied } = useTalkStatus();
  const router = useRouter();
  const { drawnIdsByRecency, drawnAt, putBack } = useDrawBag();
  const [bagError, setBagError] = useState<string | null>(null);

  // "Your bag": how many talks are left to draw, plus the latest draws so
  // one can be put back right here (BAG_PLAN.md).
  const allDrawn = useMemo(() => drawnTalks(drawnIdsByRecency), [drawnIdsByRecency]);
  const recentDraws = allDrawn.slice(0, 3);
  const talksLeft = TOTAL_TALKS - allDrawn.length;

  // "Continue Studying" = talks you've saved but haven't studied yet.
  // There's no partial in-progress-within-a-talk concept in this app (no
  // duration/reading-time field — see project decisions), so this is a
  // to-do list, not a progress bar.
  const continueStudying = useMemo(
    () =>
      favoriteIds
        .map((id) => getTalkById(id))
        .filter((t): t is NonNullable<typeof t> => t !== undefined && !getStatus(t.id).isStudied)
        .slice(0, 2),
    [favoriteIds, getStatus],
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.heroWrap}>
          <HeroBanner source={require('@/assets/images/hero/san-diego-temple.png')}>
            <ThemedText type="display" style={styles.heroHeadline}>
              A little study. A lasting difference.
            </ThemedText>
            <ThemedText type="body" style={styles.heroSubhead}>
              Make room for an inspired message today.
            </ThemedText>
          </HeroBanner>
        </View>

        <View style={styles.content}>
          <Card style={styles.dailyMomentCard}>
            <ThemedText type="eyebrow" style={{ color: Palette.goldInk }}>
              Your daily moment
            </ThemedText>
            <ThemedText type="section">What will you discover today?</ThemedText>
            <ThemedText type="body" themeColor="textSecondary">
              Draw a General Conference talk and find something to carry with you.
            </ThemedText>
            <Button label="Draw a Random Talk" variant="accent" onPress={() => router.push('/draw')} />
          </Card>

          <View style={styles.sectionHeader}>
            <ThemedText type="section">Your bag</ThemedText>
            {allDrawn.length > 0 && (
              <Link href="/drawn" asChild>
                <ThemedText type="control" style={{ color: Palette.conferencePurple }}>
                  See all drawn talks →
                </ThemedText>
              </Link>
            )}
          </View>
          <Card style={styles.bagCard}>
            <ThemedText type="body">
              <ThemedText type="body" style={styles.bagCount}>
                {talksLeft.toLocaleString()}
              </ThemedText>
              {` of ${TOTAL_TALKS.toLocaleString()} talks left in your bag`}
            </ThemedText>
            {recentDraws.length === 0 ? (
              <ThemedText type="body" themeColor="textSecondary">
                Each talk you draw comes out of your bag, so you won’t get repeats. You can put any of them back later.
              </ThemedText>
            ) : (
              <View>
                <ThemedText type="eyebrow" style={{ color: Palette.goldInk }}>
                  Recent draws
                </ThemedText>
                {recentDraws.map((talk, i) => (
                  <TalkListRow
                    key={talk.id}
                    talk={talk}
                    last={i === recentDraws.length - 1}
                    onPress={() => router.push({ pathname: '/talk/[id]', params: { id: talk.id } })}
                    note={`Drawn ${formatShortDate(drawnAt[talk.id])}`}
                    actionLabel="Put back"
                    onAction={async () => setBagError(await putBack([talk.id]))}
                  />
                ))}
              </View>
            )}
            {bagError && (
              <ThemedText type="metadata" style={{ color: Palette.terracotta }}>
                {bagError}
              </ThemedText>
            )}
          </Card>

          {!user ? (
            <GuestSignUpCard
              title="Make it a habit"
              body="Create a free account to track the talks you study, build a daily streak, save talks for later, and see your friends on the leaderboard."
            />
          ) : (
            <>
              <View style={styles.statsRow}>
                <StatTile icon="studied" color="sage" value={String(studiedCount)} label="Talks studied" />
                <StatTile icon="streak" color="terracotta" value={String(currentStreak)} label="Day streak" />
                <StatTile icon="saved" color="lavender" value={String(favoriteIds.length)} label="Saved talks" />
              </View>

              <View style={styles.sectionHeader}>
                <ThemedText type="section">Continue Studying</ThemedText>
                <Link href="/browse" asChild>
                  <ThemedText type="control" style={{ color: Palette.conferencePurple }}>
                    Browse all talks →
                  </ThemedText>
                </Link>
              </View>

              <View style={styles.talkCardStack}>
                {continueStudying.map((talk) => (
                  <TalkCard
                    key={talk.id}
                    category={talk.category}
                    title={talk.title}
                    meta={formatTalkMeta(talk)}
                    statusLabel="Saved"
                    actionLabel="Mark as studied →"
                    onPressAction={() => markStudied(talk.id)}
                    onPress={() => router.push({ pathname: '/talk/[id]', params: { id: talk.id } })}
                  />
                ))}
                {continueStudying.length === 0 && (
                  <ThemedText type="body" themeColor="textSecondary">
                    Nothing waiting right now — save a talk from Browse to pick it up here.
                  </ThemedText>
                )}
              </View>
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
    paddingBottom: BottomTabInset + Spacing.xxxl,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.xl,
    // Pulls the daily-moment card up so the image bleeds behind roughly
    // the top half of the card, not just its edge.
    marginTop: -104,
    gap: Spacing.lg,
  },
  heroWrap: {
    width: '100%',
  },
  heroHeadline: {
    color: Palette.purpleInk,
  },
  heroSubhead: {
    // Darker than the app's usual secondaryInk gray — scoped to just
    // the hero subhead, not the shared token used elsewhere.
    color: '#47444B',
  },
  dailyMomentCard: {
    gap: Spacing.sm,
    alignItems: 'flex-start',
    // No more lavender override — matches the plain Card look the other
    // cards on this screen use (surface fill, warm border).
    // Brand board §03: "Default shadow: none; overlays only, 0 4 16 at
    // 6% ink" — this card now overlaps the hero image, so it qualifies.
    shadowColor: Palette.purpleInk,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
  },
  bagCard: {
    gap: Spacing.sm,
  },
  bagCount: {
    fontWeight: '700',
    color: Palette.purpleInk,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    rowGap: Spacing.xs,
    marginTop: Spacing.md,
  },
  talkCardStack: {
    gap: Spacing.md,
  },
});
