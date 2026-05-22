// app/(tabs)/today.tsx
import React, { useState } from 'react';
import {
  View, Text, StyleSheet, FlatList,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useShallow } from 'zustand/react/shallow';
import { useVocabStore } from '../../src/store/useVocabStore';
import { WordListItem } from '../../src/components/WordListItem';
import { colors, spacing, radius, typography } from '../../src/theme';
import { STRATEGY_LABELS, STRATEGY_COLORS, MemoryStrategy } from '../../src/types';

export default function TodayScreen() {
  const router = useRouter();

  const {
    todayStats,
    dailyGoal,
    allLearnedWords,
  } = useVocabStore(
    useShallow((s) => ({
      todayStats: s.todayStats,
      dailyGoal: s.dailyGoal,
      allLearnedWords: s.allLearnedWords,
    }))
  );

  const words = todayStats.learnedWords;

  const learningCount = Object.values(allLearnedWords).filter(
    (e) => e.reviewState === 'learning'
  ).length;

  const strategyCount = words.reduce<Record<string, number>>((acc, lw) => {
    const s = lw.card.primary_strategy;
    acc[s] = (acc[s] || 0) + 1;
    return acc;
  }, {});
  const topStrategy = Object.entries(strategyCount).sort((a, b) => b[1] - a[1])[0];

  const renderHeader = () => (
    <View style={styles.header}>

      {/* ── Flashcard entry ── */}
      {learningCount >= 1 && (
        <TouchableOpacity
          style={styles.flashcardBtn}
          onPress={() => router.push('/flashcard')}
          activeOpacity={0.8}
        >
          <Text style={styles.flashcardEmoji}>🗂</Text>
          <View style={styles.flashcardText}>
            <Text style={styles.flashcardTitle}>闪卡复习</Text>
            <Text style={styles.flashcardSub}>学习中 · {learningCount} 个词</Text>
          </View>
          <Text style={styles.flashcardChevron}>›</Text>
        </TouchableOpacity>
      )}

      {/* ── Matching review button ── */}
      {words.length >= 2 && (
        <TouchableOpacity
          style={styles.reviewBtn}
          onPress={() => router.push('/review')}
          activeOpacity={0.8}
        >
          <Text style={styles.reviewBtnEmoji}>🃏</Text>
          <View style={styles.reviewBtnText}>
            <Text style={styles.reviewBtnTitle}>配对复习</Text>
            <Text style={styles.reviewBtnSub}>用连线游戏巩固今日词汇</Text>
          </View>
          <Text style={styles.reviewBtnChevron}>›</Text>
        </TouchableOpacity>
      )}

      {/* ── Stats row (today only) ── */}
      {words.length > 0 && (
        <View style={styles.statsRow}>
          <StatBox label="今日已学" value={String(words.length)} suffix={`/ ${dailyGoal}`} />
          <StatBox label="完成度" value={`${Math.round((words.length / dailyGoal) * 100)}%`} />
          {topStrategy && (
            <StatBox
              label="主要策略"
              value={STRATEGY_LABELS[topStrategy[0] as MemoryStrategy]}
              color={STRATEGY_COLORS[topStrategy[0] as MemoryStrategy]}
            />
          )}
        </View>
      )}

      {words.length > 0 && (
        <Text style={styles.listHeader}>今日已学词汇</Text>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <FlatList
        data={words}
        keyExtractor={(item) => item.card.id}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={renderHeader}
        renderItem={({ item, index }) => (
          <WordListItem
            item={item}
            index={index}
            onPress={() => router.push(`/word/${item.card.id}`)}
          />
        )}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        ListFooterComponent={<View style={{ height: spacing.xxl }} />}
      />
    </SafeAreaView>
  );
}

function StatBox({ label, value, suffix, color }: {
  label: string; value: string; suffix?: string; color?: string;
}) {
  return (
    <View style={statStyles.box}>
      <Text style={[statStyles.value, color ? { color } : {}]}>
        {value}
        {suffix ? <Text style={statStyles.suffix}> {suffix}</Text> : null}
      </Text>
      <Text style={statStyles.label}>{label}</Text>
    </View>
  );
}

const statStyles = StyleSheet.create({
  box: {
    flex: 1, backgroundColor: colors.surface, borderRadius: radius.md,
    padding: spacing.md, alignItems: 'center', gap: 2,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  value: { ...typography.titleLg, color: colors.primary },
  suffix: { ...typography.caption, color: colors.text.tertiary },
  label: { ...typography.caption, color: colors.text.tertiary, textAlign: 'center' },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxl },
  header: { gap: spacing.md, marginBottom: spacing.md },

  // Flashcard entry
  flashcardBtn: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  flashcardEmoji: { fontSize: 24 },
  flashcardText: { flex: 1 },
  flashcardTitle: { ...typography.titleSm, color: colors.text.primary },
  flashcardSub: { ...typography.caption, color: colors.text.tertiary, marginTop: 2 },
  flashcardChevron: { fontSize: 20, color: colors.text.tertiary },

  // Matching review button
  reviewBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  reviewBtnEmoji: { fontSize: 24 },
  reviewBtnText: { flex: 1 },
  reviewBtnTitle: { ...typography.titleSm, color: colors.text.inverse },
  reviewBtnSub: { ...typography.caption, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  reviewBtnChevron: { fontSize: 20, color: 'rgba(255,255,255,0.6)' },

  // Stats + word list
  statsRow: { flexDirection: 'row', gap: spacing.sm },
  listHeader: { ...typography.titleSm, color: colors.text.secondary },
});
