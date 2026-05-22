// app/word/[id].tsx
import React, { useEffect, useRef, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, ActivityIndicator,
  PanResponder, Animated,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useVocabStore } from '../../src/store/useVocabStore';
import { MnemonicCard } from '../../src/components/MnemonicCard';
import { colors, spacing, radius, typography } from '../../src/theme';
import { ReviewState, isValidCard } from '../../src/types';
import { getAllWordIds, getWordsByLetter } from '../../src/services/wordList';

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
    studyMode,
  } = useVocabStore();

  const wordId = Array.isArray(id) ? id[0] : id;

  useEffect(() => {
    if (wordId) lookupWord(wordId);
  }, [wordId]);

  const cardIsValid = currentCard ? isValidCard(currentCard) : false;
  const alreadyLearned = currentCard
    ? todayStats.learnedWords.some((lw) => lw.card.id === currentCard.id && isValidCard(lw.card))
    : false;

  const persistedEntry = wordId ? allLearnedWords[wordId] : null;
  const currentReviewState = persistedEntry?.reviewState ?? null;

  const handleLearn = () => {
    if (currentCard) learnWord(currentCard);
  };

  // Ordered word list based on current study mode
  const navIds = useMemo(() => {
    if (studyMode?.type === 'letter' && studyMode.letter) {
      return getWordsByLetter(studyMode.letter);
    }
    return getAllWordIds();
  }, [studyMode]);

  const nextWordId = useMemo(() => {
    const idx = navIds.indexOf(wordId ?? '');
    return idx >= 0 && idx < navIds.length - 1 ? navIds[idx + 1] : null;
  }, [navIds, wordId]);

  const prevWordId = useMemo(() => {
    const idx = navIds.indexOf(wordId ?? '');
    return idx > 0 ? navIds[idx - 1] : null;
  }, [navIds, wordId]);

  // Swipe gesture
  const translateX = useRef(new Animated.Value(0)).current;

  // Ref keeps closure always up-to-date with latest state
  const goToWordRef = useRef<(targetId: string | null, dir: 'next' | 'prev') => void>(() => {});
  goToWordRef.current = (targetId: string | null, dir: 'next' | 'prev') => {
    if (!targetId) return;
    // Auto-mark current word as learning when swiping away
    if (currentCard && cardIsValid) learnWord(currentCard);
    Animated.timing(translateX, {
      toValue: dir === 'next' ? -360 : 360,
      duration: 160,
      useNativeDriver: true,
    }).start(() => router.replace(`/word/${targetId}`));
  };

  const panResponder = useRef(
    PanResponder.create({
      // Only claim clearly horizontal gestures; skip left-edge (iOS back swipe)
      onMoveShouldSetPanResponder: (e, { dx, dy }) =>
        e.nativeEvent.pageX > 30 &&
        Math.abs(dx) > 20 &&
        Math.abs(dx) > Math.abs(dy) * 1.5,
      onPanResponderMove: (_, { dx }) => {
        translateX.setValue(dx * 0.4);
      },
      onPanResponderRelease: (_, { dx, vx }) => {
        if (dx < -80 || (dx < -30 && vx < -0.5)) {
          // Right-to-left → next word
          goToWordRef.current(nextWordId, 'next');
        } else if (dx > 80 || (dx > 30 && vx > 0.5)) {
          // Left-to-right → previous word
          goToWordRef.current(prevWordId, 'prev');
        } else {
          Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
      },
    })
  ).current;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']} {...panResponder.panHandlers}>
      <View style={styles.nav}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ 返回</Text>
        </TouchableOpacity>
        <Text style={styles.navTitle}>词汇详情</Text>
        <View style={styles.navRight}>
          {nextWordId && <Text style={styles.navNextHint}>左划下一个</Text>}
          {!nextWordId && prevWordId && <Text style={styles.navNextHint}>右划上一个</Text>}
        </View>
      </View>

      <Animated.View style={[styles.flex1, { transform: [{ translateX }] }]}>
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
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex1: { flex: 1 },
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
  navRight: { width: 60, alignItems: 'flex-end' },
  navNextHint: { ...typography.caption, color: colors.text.tertiary },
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
