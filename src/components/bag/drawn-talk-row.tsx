import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Palette, Spacing } from '@/constants/theme';
import { formatTalkMeta, type Talk } from '@/data/talks';

/**
 * One drawn talk in a list (Home's "Your bag" card, the /drawn screen):
 * title + speaker/date, tap to open the talk, and a "Put back" action.
 */
export function DrawnTalkRow({
  talk,
  onPress,
  onPutBack,
  last,
}: {
  talk: Talk;
  onPress: () => void;
  onPutBack: () => void;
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
      </Pressable>
      <Pressable
        onPress={onPutBack}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`Put ${talk.title} back in your bag`}>
        <ThemedText type="control" style={styles.action}>
          Put back
        </ThemedText>
      </Pressable>
    </View>
  );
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
  action: {
    color: Palette.conferencePurple,
  },
});
