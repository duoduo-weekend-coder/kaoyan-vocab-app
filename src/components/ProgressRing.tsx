import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, typography } from '../theme';

interface Props {
  count: number;
  goal: number;
  size?: number;
}

export function ProgressRing({ count, goal, size = 120 }: Props) {
  const pct = Math.min(count / goal, 1);
  const stroke = 8;

  // We can't use SVG in RN without a lib, so we do a segmented visual
  const segments = 12;
  const filled = Math.round(pct * segments);

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <View style={styles.segmentRing}>
        {Array.from({ length: segments }).map((_, i) => {
          const angle = (i / segments) * 360;
          const isActive = i < filled;
          return (
            <View
              key={i}
              style={[
                styles.segment,
                {
                  transform: [{ rotate: `${angle}deg` }, { translateY: -(size / 2 - stroke / 2 - 4) }],
                  backgroundColor: isActive ? colors.primary : colors.border,
                  opacity: isActive ? 1 : 0.4,
                },
              ]}
            />
          );
        })}
      </View>
      <View style={styles.center}>
        <Text style={styles.count}>{count}</Text>
        <Text style={styles.label}>/ {goal}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  segmentRing: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  segment: {
    position: 'absolute',
    width: 6,
    height: 12,
    borderRadius: 3,
  },
  center: {
    alignItems: 'center',
  },
  count: {
    ...typography.displayLg,
    color: colors.text.primary,
  },
  label: {
    ...typography.caption,
    color: colors.text.tertiary,
  },
});
