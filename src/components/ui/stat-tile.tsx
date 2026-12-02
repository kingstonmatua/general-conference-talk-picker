import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Icon, type AppIconName } from '@/components/ui/icon';
import { Palette, SessionTagColors, Spacing } from '@/constants/theme';

/**
 * Brand board §06 — "Completed: sage + check + 'Studied'. Streak:
 * terracotta + flame + day count. Saved: lavender + filled bookmark +
 * 'Saved'." Same semantic-color logic as session tags, applied to a
 * stat/summary tile instead.
 */
export function StatTile({
  icon,
  color,
  value,
  label,
  onPress,
}: {
  icon: AppIconName;
  color: keyof typeof SessionTagColors;
  value: string;
  label: string;
  /** Makes the tile tappable (e.g. "Talks studied" opens the studied list). */
  onPress?: () => void;
}) {
  const { bg, text } = SessionTagColors[color];
  const tile = (
    <Card style={[styles.card, onPress && styles.cardInPressable]}>
      <View style={[styles.iconBadge, { backgroundColor: bg }]}>
        <Icon name={icon} size={20} color={text} />
      </View>
      <View style={styles.copy}>
        <ThemedText type="display" style={styles.value}>
          {value}
        </ThemedText>
        <ThemedText type="metadata" themeColor="textSecondary">
          {label}
        </ThemedText>
      </View>
    </Card>
  );
  if (!onPress) return tile;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${value} ${label}`}
      style={({ pressed }) => [styles.pressable, pressed && styles.pressed]}>
      {tile}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    flex: 1,
    minWidth: 160,
  },
  pressed: {
    opacity: 0.7,
  },
  // Inside the Pressable, the card must size to its content. Its own
  // `flex: 1` (flexBasis 0) in the Pressable's column made iOS compute a
  // bogus height: tall tiles, and the wrapped third tile drawn over the
  // next section (2026-12-02). Web wasn't affected.
  cardInPressable: {
    flexBasis: 'auto',
    flexGrow: 1,
    minWidth: 0,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
    minWidth: 160,
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    gap: 0,
  },
  value: {
    fontSize: 26,
    lineHeight: 30,
    color: Palette.purpleInk,
  },
});
