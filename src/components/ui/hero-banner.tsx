import { Image as ExpoImage } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useState, type ReactNode } from 'react';
import { Image, Platform, StyleSheet, View } from 'react-native';

import { BrandedHeaderRow } from './branded-header';

import { Palette, Spacing } from '@/constants/theme';

/**
 * Photo hero, per the mobile mockups' Home treatment. Runs edge to edge
 * (full-bleed, no side margins, no rounded corners) and fades to the
 * canvas color at top and bottom — a left/right fade doesn't make sense
 * in full-bleed mode, since there's no surrounding cream to blend into,
 * it would just show as unwanted stripes over the photo. The headline
 * sits near the top (not the bottom, which is where the daily-moment
 * card now overlaps) — the top fade is generous so dark ink text has a
 * solid light patch behind it for contrast, not just a photo underneath.
 *
 * No backdrop behind the headline/subhead — a box, a whole-hero wash, a
 * real native blur, and a stacked-layer fake blur were all tried and
 * abandoned. Just the gradient fade above, plus HeroTextGlow (a soft
 * halo on the text itself, see below) for contrast.
 */
export function HeroBanner({ source, children }: { source: number; children: ReactNode }) {
  // Web: crop mostly from the bottom (25% from the top, not centered), and let the banner grow
  // with the window. A fixed 380px banner on a very wide screen only showed
  // a strip of sky, since "cover" scales the photo to the full width, and
  // the temple spires sit near the top of every hero photo. Growing the
  // height with the width (capped) keeps roughly the same view at every
  // desktop size. Native keeps the centered crop and fixed height. Uses
  // expo-image on web because the core Image's web build has no way to set
  // the crop position.
  const [width, setWidth] = useState(0);
  const anchorTop = Platform.OS === 'web';
  const height = anchorTop ? Math.min(640, Math.max(380, width * 0.3)) : undefined;

  return (
    <View
      style={[styles.container, height !== undefined && { height }]}
      onLayout={anchorTop ? (e) => setWidth(e.nativeEvent.layout.width) : undefined}>
      {anchorTop ? (
        <ExpoImage
          source={source}
          style={[StyleSheet.absoluteFill, styles.image]}
          contentFit="cover"
          contentPosition={{ top: '25%', left: '50%' }}
        />
      ) : (
        <Image
          source={source}
          style={[StyleSheet.absoluteFill, styles.image]}
          resizeMode="cover"
        />
      )}
      <LinearGradient
        colors={[Palette.canvas, 'transparent', 'transparent', Palette.canvas]}
        locations={[0, 0.4, 0.7, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <BrandedHeaderRow />
      <View style={styles.content}>{children}</View>
    </View>
  );
}

/**
 * Spread onto a hero headline/subhead's own style — a soft light halo
 * hugging the glyphs themselves, not a box or a photo-wide wash (both
 * tried and rejected). Reads against light and dark parts of the photo
 * alike since it's a light glow, not a shadow. Zero offset + radius
 * produces an even halo in every direction rather than a directional
 * drop shadow.
 *
 * The CSS `textShadow` string only works on web; iOS/Android silently
 * ignore it, which left native hero text with no halo at all (subheads
 * got lost in the photo). Native needs the separate textShadow* props.
 * Native draws a single shadow, so it uses a fully opaque color and a
 * slightly larger radius to read about as strong as the web halo.
 */
export const HeroTextGlow = Platform.select({
  web: { textShadow: '0px 0px 6px rgba(247, 244, 239, 0.95)' },
  default: {
    textShadowColor: Palette.canvas,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
}) as object;

const styles = StyleSheet.create({
  container: {
    width: '100%',
    // A fixed height, not an aspect ratio off the source photo — the
    // aspect-ratio math made native heroes so short (~98px on a phone)
    // that the new branded-header row pushed the headline/subhead clean
    // out of the box, clipped invisibly by overflow:hidden. 380 matches
    // what the desktop composition already uses, and reads fine at
    // native's much narrower width too.
    height: 380,
    backgroundColor: Palette.canvas,
    overflow: 'hidden',
    justifyContent: 'flex-start',
  },
  content: {
    padding: Spacing.xl,
    gap: Spacing.xs,
  },
  // react-native-web's core Image defaults an unstyled dimension to the
  // source asset's own intrinsic pixel size (1774x887) rather than
  // stretching to the absoluteFill box, which left resizeMode="cover"
  // with nothing to scale against — the photo rendered pinned at its raw
  // size instead of scaled to cover the banner. Forcing width/height to
  // 100% here is what makes "cover" actually cover.
  image: {
    width: '100%',
    height: '100%',
  },
});
