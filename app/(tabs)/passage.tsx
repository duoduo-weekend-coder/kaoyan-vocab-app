import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useVocabStore } from '../../src/store/useVocabStore';
import { colors, spacing, radius, typography } from '../../src/theme';

export default function PassageScreen() {
  const router = useRouter();
  const { todayStats, passageLoading, generatePassage, regeneratePassage, dailyGoal } = useVocabStore();
  const { passage, passageUnlocked, learnedWords } = todayStats;

  useEffect(() => {
    if (passageUnlocked && !passage && !passageLoading) {
      generatePassage();
    }
  }, [passageUnlocked]);

  if (!passageUnlocked) {
    const remaining = dailyGoal - learnedWords.length;
    const pct = (learnedWords.length / dailyGoal) * 100;

    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.lockedContainer}>
          <Text style={styles.lockIcon}>🔒</Text>
          <Text style={styles.lockedTitle}>每日阅读段落</Text>
          <Text style={styles.lockedSub}>
            {learnedWords.length === 0
              ? `学习 ${dailyGoal} 个词后，AI 将把你今天的词汇编入一篇定制阅读文章`
              : `还差 ${remaining} 个词即可解锁 — 继续加油！`}
          </Text>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${pct}%` }]} />
          </View>
          <Text style={styles.progressLabel}>
            {learnedWords.length} / {dailyGoal} 词
          </Text>
          <TouchableOpacity
            style={styles.searchBtn}
            onPress={() => router.push('/(tabs)/search')}
          >
            <Text style={styles.searchBtnText}>继续查词</Text>
          </TouchableOpacity>
          {learnedWords.length > 0 && (
            <Text style={styles.lockedTip}>
              提示：在首页调整每日目标即可更快解锁
            </Text>
          )}
        </View>
      </SafeAreaView>
    );
  }

  if (passageLoading || !passage) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>AI 正在生成今日阅读段落…</Text>
          <Text style={styles.loadingSub}>
            正在将你今天学过的 {learnedWords.length} 个词汇编入文章，请稍候
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Badge */}
        <View style={styles.badge}>
          <Text style={styles.badgeText}>✨ 今日阅读</Text>
        </View>

        {/* Title */}
        <Text style={styles.title}>{passage.title}</Text>

        {/* Passage */}
        <View style={styles.passageBox}>
          <HighlightedPassage
            text={passage.passage}
            highlights={passage.highlighted_words}
            onWordPress={(word) => router.push(`/word/${word.toLowerCase()}`)}
          />
        </View>

        {/* Highlighted words */}
        {passage.highlighted_words.length > 0 && (
          <View style={styles.wordsSection}>
            <Text style={styles.wordsSectionTitle}>文中出现的今日词汇</Text>
            <View style={styles.wordChips}>
              {passage.highlighted_words.map((w) => (
                <TouchableOpacity
                  key={w}
                  style={styles.wordChip}
                  onPress={() => router.push(`/word/${w.toLowerCase()}`)}
                >
                  <Text style={styles.wordChipText}>{w}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Chinese summary */}
        <View style={styles.summaryBox}>
          <Text style={styles.summaryLabel}>中文摘要</Text>
          <Text style={styles.summaryText}>{passage.chinese_summary}</Text>
        </View>

        {/* Regenerate */}
        <TouchableOpacity
          style={styles.regenBtn}
          onPress={regeneratePassage}
          disabled={passageLoading}
          activeOpacity={0.7}
        >
          <Text style={styles.regenBtnText}>↺ 重新生成</Text>
        </TouchableOpacity>

        <View style={{ height: spacing.xxl }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function HighlightedPassage({
  text,
  highlights,
  onWordPress,
}: {
  text: string;
  highlights: string[];
  onWordPress: (word: string) => void;
}) {
  const highlightSet = new Set(highlights.map((h) => h.toLowerCase()));

  return (
    <View>
      {text.split('\n').map((para, pi) => {
        if (para.trim() === '') return <View key={`gap-${pi}`} style={{ height: spacing.md }} />;

        const tokens = para.split(/(\s+|[.,!?;:'"()\[\]—–-])/);
        return (
          <Text key={pi} style={styles.paragraph}>
            {tokens.map((token, ti) => {
              const clean = token.replace(/[^a-zA-Z]/g, '').toLowerCase();
              if (clean && highlightSet.has(clean)) {
                return (
                  <Text
                    key={ti}
                    style={styles.highlight}
                    onPress={() => onWordPress(clean)}
                  >
                    {token}
                  </Text>
                );
              }
              return token;
            })}
          </Text>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg },
  lockedContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.lg,
  },
  lockIcon: { fontSize: 56 },
  lockedTitle: { ...typography.displayMd, color: colors.text.primary, textAlign: 'center' },
  lockedSub: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 24,
  },
  progressTrack: {
    width: '100%',
    height: 8,
    backgroundColor: colors.border,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: colors.primary, borderRadius: 4 },
  progressLabel: { ...typography.bodyMd, color: colors.text.tertiary },
  searchBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.full,
  },
  searchBtnText: { ...typography.titleSm, color: colors.text.inverse },
  lockedTip: {
    ...typography.caption,
    color: colors.text.tertiary,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    padding: spacing.xl,
  },
  loadingText: { ...typography.titleMd, color: colors.text.primary, textAlign: 'center' },
  loadingSub: { ...typography.bodyMd, color: colors.text.secondary, textAlign: 'center' },
  badge: {
    backgroundColor: colors.primaryLight,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    alignSelf: 'flex-start',
  },
  badgeText: { ...typography.captionBold, color: colors.primary },
  title: { ...typography.displayMd, color: colors.text.primary },
  passageBox: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  paragraph: {
    ...typography.body,
    color: colors.text.primary,
    lineHeight: 28,
  },
  highlight: {
    color: colors.primary,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  wordsSection: { gap: spacing.sm },
  wordsSectionTitle: { ...typography.titleSm, color: colors.text.secondary },
  wordChips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  wordChip: {
    backgroundColor: colors.primaryLight,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  wordChipText: { ...typography.captionBold, color: colors.primary },
  summaryBox: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
  },
  summaryLabel: {
    ...typography.captionBold,
    color: colors.text.tertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  summaryText: { ...typography.body, color: colors.text.secondary, lineHeight: 24 },
  regenBtn: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  regenBtnText: { ...typography.bodyMd, color: colors.text.secondary },
});
