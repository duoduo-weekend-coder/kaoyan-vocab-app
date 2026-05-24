import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MemoryStrategy, STRATEGY_LABELS, STRATEGY_COLORS } from '../types';
import { radius, typography, spacing } from '../theme';

interface Props {
  strategy: MemoryStrategy;
  size?: 'sm' | 'md';
}

export function StrategyBadge({ strategy, size = 'md' }: Props) {
  const color = STRATEGY_COLORS[strategy];
  const label = STRATEGY_LABELS[strategy];

  return (
    <View style={[styles.badge, { backgroundColor: color + '20', borderColor: color + '40' }, size === 'sm' && styles.badgeSm]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.label, { color }, size === 'sm' && styles.labelSm]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    borderWidth: 1,
    alignSelf: 'flex-start',
    gap: spacing.xs,
  },
  badgeSm: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  label: {
    ...typography.captionBold,
  },
  labelSm: {
    fontSize: 11,
  },
});
