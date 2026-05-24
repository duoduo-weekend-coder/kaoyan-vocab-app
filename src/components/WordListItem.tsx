import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { LearnedWord } from '../types';
import { colors, spacing, radius, typography } from '../theme';
import { StrategyBadge } from './StrategyBadge';

interface Props {
  item: LearnedWord;
  onPress: () => void;
  index: number;
}

export function WordListItem({ item, onPress, index }: Props) {
  return (
    <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.indexBadge}>
        <Text style={styles.indexText}>{index + 1}</Text>
      </View>
      <View style={styles.content}>
        <View style={styles.top}>
          <Text style={styles.word}>{item.card.word}</Text>
          <Text style={styles.phonetic}>{item.card.phonetic}</Text>
        </View>
        <Text style={styles.meaning} numberOfLines={1}>{item.card.chinese_meaning}</Text>
        <StrategyBadge strategy={item.card.primary_strategy} size="sm" />
      </View>
      <Text style={styles.chevron}>›</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  indexBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  indexText: {
    ...typography.captionBold,
    color: colors.primary,
  },
  content: {
    flex: 1,
    gap: spacing.xs,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
  },
  word: {
    ...typography.titleSm,
    color: colors.text.primary,
  },
  phonetic: {
    ...typography.caption,
    color: colors.text.tertiary,
    fontStyle: 'italic',
  },
  meaning: {
    ...typography.bodyMd,
    color: colors.text.secondary,
  },
  chevron: {
    fontSize: 20,
    color: colors.text.tertiary,
  },
});
