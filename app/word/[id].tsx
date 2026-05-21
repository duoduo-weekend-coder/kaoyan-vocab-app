// app/word/[id].tsx
import React, { useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useVocabStore } from '../../src/store/useVocabStore';
import { MnemonicCard } from '../../src/components/MnemonicCard';
import { colors, spacing, radius, typography } from '../../src/theme';
import { ReviewState, isValidCard } from '../../src/types';

const REVIEW_STATES: { state: ReviewState; label: string; color: string }[] = [
  { state: 'learning', label: '学习中', color: colors.primary },
  { state: 'mastered', label: '已掌握', color: colors.success },
];

export default function WordDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const {
    currentCard,
    lookupLoading,
    lookupError,
    lookupWord,
    learnWord,
    updateReviewState,
    todayStats,
    allLearnedWords,
  } = useVocabStore();

  const wordId = Array.isArray(id) ? id[0] : id;

  useEffect(() => {
    if (wordId) lookupWord(wordId);
  }, [wordId]);

  const cardIsValid = currentCard ? isValidCard(currentCard) : false;
  const alreadyLearned = currentCard
    ? todayStats.learnedWords.some((lw) => lw.card.id === currentCard.id && isValidCard(lw.card))
    : false;

  // Look up review state from persistent allLearnedWords (covers past days too)
  const persistedEntry = wordId ? allLearnedWords[wordId] : null;
  const currentReviewState = persistedEntry?.reviewState ?? null;

  const handleLearn = () => {
    if (currentCard) learnWord(currentCard);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.nav}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ 返回</Text>
        </TouchableOpacity>
        <Text style={styles.navTitle}>词汇详情</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {lookupLoading && (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>正在加载词汇卡片…</Text>
          </View>
        )}

        {lookupError && (
          <View style={styles.errorBox}>
            <Text style={styles.errorIcon}>⚠️</Text>
            <Text style={styles.errorText}>{lookupError}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => wordId && lookupWord(wordId)}
            >
              <Text style={styles.retryBtnText}>重试</Text>
            </TouchableOpacity>
          </View>
        )}

        {currentCard && !lookupLoading && (
          <MnemonicCard
            card={currentCard}
            onLearn={cardIsValid ? handleLearn : undefined}
            alreadyLearned={alreadyLearned}
          />
        )}

        {persistedEntry && currentCard && (
          <View style={styles.reviewSection}>
            <Text style={styles.reviewLabel}>复习状态</Text>
            <View style={styles.reviewBtnRow}>
              {REVIEW_STATES.map(({ state, label, color }) => {
                const active = currentReviewState === state;
                return (
                  <TouchableOpacity
                    key={state}
                    style={[
                      styles.reviewBtn,
                      active && { backgroundColor: color, borderColor: color },
                    ]}
                    onPress={() => updateReviewState(currentCard.id, state)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.reviewBtnText, active && styles.reviewBtnTextActive]}>
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={styles.reviewHint}>
              标记"已掌握"后该词将从闪卡复习中移除
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  backBtn: { width: 60 },
  backText: { ...typography.body, color: colors.primary },
  navTitle: { ...typography.titleMd, color: colors.text.primary },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  loadingBox: { alignItems: 'center', paddingVertical: spacing.xxl, gap: spacing.md },
  loadingText: { ...typography.bodyMd, color: colors.text.secondary },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    gap: spacing.md,
  },
  errorIcon: { fontSize: 24 },
  errorText: { ...typography.bodyMd, color: colors.error, textAlign: 'center' },
  retryBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
  },
  retryBtnText: { ...typography.titleSm, color: colors.text.inverse },
  reviewSection: { gap: spacing.sm },
  reviewLabel: { ...typography.titleSm, color: colors.text.primary },
  reviewBtnRow: { flexDirection: 'row', gap: spacing.sm },
  reviewBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
  },
  reviewBtnText: { ...typography.titleSm, color: colors.text.secondary },
  reviewBtnTextActive: { color: colors.text.inverse },
  reviewHint: { ...typography.caption, color: colors.text.tertiary },
});
