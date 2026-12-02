import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { GuestSignUpCard } from '@/components/ui/guest-sign-up-card';
import { Icon, Ionicons } from '@/components/ui/icon';
import { SessionTag } from '@/components/ui/tag';
import { MaxContentWidth, Palette, Radii, SessionTagColors, Spacing } from '@/constants/theme';
import { formatTalkMeta, getTalkById } from '@/data/talks';
import { useAuth } from '@/hooks/use-auth';
import { useDrawBag } from '@/hooks/use-draw-bag';
import { useDrawRandomTalk } from '@/hooks/use-draw-random-talk';
import { useTalkStatus } from '@/hooks/use-talk-status';

export default function TalkDetailScreen() {
  // `drawn=1` is set by a draw (use-draw-random-talk.tsx).
  const { id, drawn } = useLocalSearchParams<{ id: string; drawn?: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { getStatus, markStudied, unmarkStudied, setFavorite } = useTalkStatus();
  const drawRandomTalk = useDrawRandomTalk();
  const { isDrawn, putBack } = useDrawBag();
  // Which talk the Undo was used on (keyed by id so a new draw starts fresh).
  const [undoneId, setUndoneId] = useState<string | null>(null);
  const [undoError, setUndoError] = useState<string | null>(null);

  const talk = id ? getTalkById(id) : undefined;

  if (!talk) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.content}>
          <ThemedText type="section">Talk not found</ThemedText>
          <ThemedText type="body" themeColor="textSecondary">
            This talk doesn’t exist, or the link is out of date.
          </ThemedText>
          <Button label="Back" variant="secondary" onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  }

  const status = getStatus(talk.id);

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

          <View style={styles.header}>
            <SessionTag category={talk.category} />
            <Pressable onPress={() => setFavorite(talk.id, !status.isFavorite)} hitSlop={8}>
              <Icon
                name={status.isFavorite ? 'savedFilled' : 'saved'}
                size={22}
                color={status.isFavorite ? Palette.conferencePurple : Palette.secondaryInk}
              />
            </Pressable>
          </View>

          {drawn === '1' && (isDrawn(talk.id) || undoneId === talk.id) && (
            <View style={styles.bagBar}>
              <ThemedText type="metadata" style={styles.bagBarText}>
                {undoneId === talk.id ? 'Put back in your bag' : 'Taken out of your bag'}
              </ThemedText>
              {undoneId !== talk.id && (
                <Pressable
                  hitSlop={8}
                  accessibilityRole="button"
                  onPress={async () => {
                    const error = await putBack([talk.id]);
                    setUndoError(error);
                    if (!error) setUndoneId(talk.id);
                  }}>
                  <ThemedText type="control" style={styles.bagBarAction}>
                    Undo
                  </ThemedText>
                </Pressable>
              )}
            </View>
          )}
          {undoError && (
            <ThemedText type="metadata" style={styles.errorText}>
              {undoError}
            </ThemedText>
          )}

          <ThemedText type="display">{talk.title}</ThemedText>
          <ThemedText type="body" themeColor="textSecondary">
            {formatTalkMeta(talk)}
          </ThemedText>

          <Card style={styles.actionsCard}>
            <Button
              label="Read the talk →"
              variant="primary"
              onPress={() => Linking.openURL(talk.url)}
              style={styles.fullWidthButton}
            />

            {status.isStudied ? (
              <Button
                label="Studied ✓ — Mark as not studied"
                variant="secondary"
                onPress={() => unmarkStudied(talk.id)}
                style={styles.fullWidthButton}
              />
            ) : (
              <Button
                label="Mark as studied"
                variant="primary"
                onPress={() => markStudied(talk.id)}
                style={styles.fullWidthButton}
              />
            )}

            <Button
              label={status.isFavorite ? 'Saved ✓ — Remove from Saved' : 'Save for later'}
              variant="secondary"
              onPress={() => setFavorite(talk.id, !status.isFavorite)}
              style={styles.fullWidthButton}
            />
          </Card>

          {!user && (
            <GuestSignUpCard body="Create a free account to mark this talk as studied, save it, and build your study streak." />
          )}

          <Pressable
            onPress={() => drawRandomTalk({ replace: true, excludeId: talk.id })}
            hitSlop={8}
            style={styles.drawAnotherRow}>
            <Icon name="draw" size={18} color={Palette.conferencePurple} />
            <ThemedText type="control" style={{ color: Palette.conferencePurple }}>
              Draw another talk
            </ThemedText>
          </Pressable>
          <Pressable onPress={() => router.push('/draw')} hitSlop={8} style={styles.drawAnotherRow}>
            <ThemedText type="control" themeColor="textSecondary">
              Change scope
            </ThemedText>
          </Pressable>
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
    paddingTop: Spacing.xl,
    gap: Spacing.md,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    alignSelf: 'flex-start',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    marginTop: Spacing.md,
  },
  bagBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.button,
    backgroundColor: SessionTagColors.lavender.bg,
  },
  bagBarText: {
    color: Palette.purpleInk,
    flexShrink: 1,
  },
  bagBarAction: {
    color: Palette.conferencePurple,
  },
  errorText: {
    color: Palette.terracotta,
  },
  actionsCard: {
    gap: Spacing.sm,
    alignItems: 'stretch',
    marginTop: Spacing.lg,
  },
  fullWidthButton: {
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  drawAnotherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    alignSelf: 'center',
    marginTop: Spacing.md,
  },
});
