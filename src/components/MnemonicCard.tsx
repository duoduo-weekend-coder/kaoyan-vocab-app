import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { WordCard, STRATEGY_COLORS } from '../types';
import { colors, spacing, radius, typography } from '../theme';
import { StrategyBadge } from './StrategyBadge';

interface Props {
  card: WordCard;
  onLearn?: () => void;
  alreadyLearned?: boolean;
  compact?: boolean;
}

export function MnemonicCard({ card, onLearn, alreadyLearned, compact }: Props) {
  const [showHints, setShowHints] = useState(false);
  const accentColor = STRATEGY_COLORS[card.primary_strategy];
  const hasHints = card.confusing_pair || card.collocation || card.word_family || card.secondary_hint;

  return (
    <View style={[styles.card, { borderTopColor: accentColor, borderTopWidth: 3 }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.wordRow}>
          <Text style={styles.word}>{card.word}</Text>
          <Text style={styles.phonetic}>{card.phonetic}</Text>
        </View>
        <StrategyBadge strategy={card.primary_strategy} />
      </View>

      {/* Meaning */}
      <View style={styles.meaningBox}>
        <Text style={styles.meaning}>{card.chinese_meaning}</Text>
      </View>

      {/* Strategy reason */}
      <View style={styles.reasonBox}>
        <Text style={styles.reasonLabel}>为什么用这个策略</Text>
        <Text style={styles.reasonText}>{card.strategy_reason}</Text>
      </View>

      {/* Mnemonic */}
      <View style={[styles.mnemonicBox, { backgroundColor: accentColor + '12' }]}>
        <Text style={styles.mnemonicLabel}>助记</Text>
        <Text style={styles.mnemonicText}>{card.mnemonic}</Text>
      </View>

      {/* Example sentence */}
      {!compact && (
        <View style={styles.exampleBox}>
          <Text style={styles.exampleLabel}>例句</Text>
          <Text style={styles.exampleText}>{card.example_sentence}</Text>
        </View>
      )}

      {/* Optional hints */}
      {hasHints && !compact && (
        <>
          <TouchableOpacity
            style={styles.hintsToggle}
            onPress={() => setShowHints((v) => !v)}
            activeOpacity={0.7}
          >
            <Text style={[styles.hintsToggleText, { color: accentColor }]}>
              {showHints ? '收起补充信息 ▲' : '查看补充信息 ▼'}
            </Text>
          </TouchableOpacity>
          {showHints && (
            <View style={styles.hintsBox}>
              {card.confusing_pair && (
                <HintRow label="易混辨析" value={card.confusing_pair} />
              )}
              {card.collocation && (
                <HintRow label="常见搭配" value={card.collocation} />
              )}
              {card.word_family && (
                <HintRow label="词族" value={card.word_family} />
              )}
              {card.secondary_hint && (
                <HintRow label="补充" value={card.secondary_hint} />
              )}
            </View>
          )}
        </>
      )}

      {/* Learn button */}
      {onLearn && (
        <TouchableOpacity
          style={[
            styles.learnBtn,
            alreadyLearned
              ? styles.learnBtnDone
              : { backgroundColor: accentColor },
          ]}
          onPress={alreadyLearned ? undefined : onLearn}
          activeOpacity={alreadyLearned ? 1 : 0.8}
        >
          <Text style={[styles.learnBtnText, alreadyLearned && styles.learnBtnTextDone]}>
            {alreadyLearned ? '✓ 已加入今日列表' : '标记为已学'}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function HintRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.hintRow}>
      <Text style={styles.hintLabel}>{label}</Text>
      <Text style={styles.hintValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  wordRow: {
    flex: 1,
    gap: spacing.xs,
  },
  word: {
    ...typography.displayMd,
    color: colors.text.primary,
  },
  phonetic: {
    ...typography.body,
    color: colors.text.secondary,
    fontStyle: 'italic',
  },
  meaningBox: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  meaning: {
    ...typography.titleMd,
    color: colors.text.primary,
  },
  reasonBox: {
    gap: spacing.xs,
  },
  reasonLabel: {
    ...typography.captionBold,
    color: colors.text.tertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  reasonText: {
    ...typography.bodyMd,
    color: colors.text.secondary,
    lineHeight: 20,
  },
  mnemonicBox: {
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  mnemonicLabel: {
    ...typography.captionBold,
    color: colors.text.tertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  mnemonicText: {
    ...typography.body,
    color: colors.text.primary,
    lineHeight: 22,
  },
  exampleBox: {
    gap: spacing.xs,
    borderLeftWidth: 3,
    borderLeftColor: colors.border,
    paddingLeft: spacing.md,
  },
  exampleLabel: {
    ...typography.captionBold,
    color: colors.text.tertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  exampleText: {
    ...typography.bodyMd,
    color: colors.text.secondary,
    fontStyle: 'italic',
    lineHeight: 20,
  },
  hintsToggle: {
    paddingVertical: spacing.xs,
  },
  hintsToggleText: {
    ...typography.captionBold,
  },
  hintsBox: {
    gap: spacing.sm,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  hintRow: {
    gap: 2,
  },
  hintLabel: {
    ...typography.captionBold,
    color: colors.text.tertiary,
  },
  hintValue: {
    ...typography.bodyMd,
    color: colors.text.secondary,
  },
  learnBtn: {
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  learnBtnDone: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  learnBtnText: {
    ...typography.titleSm,
    color: colors.text.inverse,
  },
  learnBtnTextDone: {
    color: colors.text.tertiary,
  },
});
