import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Palette, SessionTagColors, Spacing } from '@/constants/theme';
import { formatTalkMeta, type Talk } from '@/data/talks';

/** Colors follow brand board §06: studied = sage; drawn uses lavender like the Undo bar. */
const TAG_COLORS = {
  Drawn: SessionTagColors.lavender,
  Studied: SessionTagColors.sage,
} as const;

/**
 * One talk in a compact list (Home's "Your bag", /drawn, /studied,
 * Progress's "Recent activity"): title + speaker/date, an optional
 * Drawn/Studied tag and note (e.g. "Dec 2"), tap to open the talk, and an
 * optional trailing action such as "Put back".
 */
export function TalkListRow({
  talk,
  onPress,
  tag,
  note,
  actionLabel,
  onAction,
  last,
}: {
  talk: Talk;
  onPress: () => void;
  tag?: keyof typeof TAG_COLORS;
  /** Short text after the tag / meta, e.g. when it was drawn or studied. */
  note?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Hides the divider under the last row. */
  last?: boolean;
}) {
  return (
    <View style={[styles.row, !last && styles.divider]}>
      <Pressable onPress={onPress} accessibilityRole="link" style={styles.text}>
        <ThemedText type="control" style={styles.title}>
          {talk.title}
        </ThemedText>
        <ThemedText type="metadata" themeColor="textSecondary">
          {formatTalkMeta(talk)}
        </ThemedText>
        {(tag || note) && (
          <View style={styles.noteRow}>
            {tag && (
              <View style={[styles.tag, { backgroundColor: TAG_COLORS[tag].bg }]}>
                <ThemedText type="metadata" style={[styles.tagText, { color: TAG_COLORS[tag].text }]}>
                  {tag}
                </ThemedText>
              </View>
            )}
            {note && (
              <ThemedText type="metadata" themeColor="textSecondary">
                {note}
              </ThemedText>
            )}
          </View>
        )}
      </Pressable>
      {actionLabel && onAction && (
        <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${actionLabel}: ${talk.title}`}>
          <ThemedText type="control" style={styles.action}>
            {actionLabel}
          </ThemedText>
        </Pressable>
      )}
    </View>
  );
}

/** "Dec 2", or "Dec 2, 2025" when it isn't this year. */
export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: Palette.warmBorder,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: Palette.purpleInk,
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  tag: {
    borderRadius: 999,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 1,
  },
  tagText: {
    fontWeight: '700',
  },
  action: {
    color: Palette.conferencePurple,
  },
});
