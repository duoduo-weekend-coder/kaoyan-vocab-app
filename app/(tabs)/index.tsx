import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Dimensions, Image, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useShallow } from 'zustand/react/shallow';
import { useVocabStore } from '../../src/store/useVocabStore';
import { ProgressRing } from '../../src/components/ProgressRing';
import { StrategyBadge } from '../../src/components/StrategyBadge';
import { GoalCompleteModal } from '../../src/components/GoalCompleteModal';
import { colors, spacing, radius, typography } from '../../src/theme';
import { SEED_WORDS } from '../../src/data/seedWords';
import { TOTAL_KAOYAN_WORDS } from '../../src/types';
import { formatDateKey, getMonthInfo } from '../../src/utils/date';

const GOAL_OPTIONS = [5, 10, 15, 20, 30, 40, 50, 60, 80, 100];
const CHECKIN_EMOJIS = ['😊', '🔥', '😴', '💪', '😤'];

const { width } = Dimensions.get('window');

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function HomeScreen() {
  const router = useRouter();
  const [pickingEmoji, setPickingEmoji] = useState(false);

  const {
    todayStats, hydrated, hydrate,
    dailyGoal, setDailyGoal,
    streak, goalJustCompleted, acknowledgeGoalCompleted,
    allLearnedWords, checkInHistory, checkIn,
  } = useVocabStore(
    useShallow((s) => ({
      todayStats: s.todayStats,
      hydrated: s.hydrated,
      hydrate: s.hydrate,
      dailyGoal: s.dailyGoal,
      setDailyGoal: s.setDailyGoal,
      streak: s.streak,
      goalJustCompleted: s.goalJustCompleted,
      acknowledgeGoalCompleted: s.acknowledgeGoalCompleted,
      allLearnedWords: s.allLearnedWords,
      checkInHistory: s.checkInHistory,
      checkIn: s.checkIn,
    }))
  );

  useEffect(() => {
    if (!hydrated) hydrate();
  }, []);

  const count = todayStats.learnedWords.length;
  const pct = Math.min(count / dailyGoal, 1);
  const passageReady = todayStats.passageUnlocked;

  // Growth stats
  const totalLearned = Object.keys(allLearnedWords).length;
  const masteredCount = Object.values(allLearnedWords).filter((e) => e.reviewState === 'mastered').length;
  const remaining = TOTAL_KAOYAN_WORDS - masteredCount;

  // Check-in
  const todayCheckIn = checkInHistory.find((r) => r.date === todayKey());
  const checkedIn = !!todayCheckIn;

  // Calendar
  const { year, month, daysInMonth, firstWeekday, todayDate } = getMonthInfo();
  const checkInMap = Object.fromEntries(checkInHistory.map((r) => [r.date, r]));
  const calendarCells: (number | null)[] = [
    ...Array(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const stepGoal = (dir: 1 | -1) => {
    const idx = GOAL_OPTIONS.indexOf(dailyGoal);
    const next = idx === -1
      ? GOAL_OPTIONS[0]
      : GOAL_OPTIONS[Math.max(0, Math.min(GOAL_OPTIONS.length - 1, idx + dir))];
    setDailyGoal(next);
  };

  const handleEmojiCheckin = (emoji: string) => {
    checkIn({ emoji });
    setPickingEmoji(false);
  };

  const handlePhotoCheckin = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('需要权限', '请在设置中允许访问相册');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled) {
      checkIn({ photoUri: result.assets[0].uri });
    }
  };

  const recentWords = todayStats.learnedWords.slice(-3).reverse();
  const suggestedWords = SEED_WORDS.filter(
    (w) => !todayStats.learnedWords.some((lw) => lw.card.id === w.id)
  ).slice(0, 4);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <GoalCompleteModal
        visible={goalJustCompleted}
        streak={streak}
        onDismiss={acknowledgeGoalCompleted}
      />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.greeting}>今日词汇</Text>
            <Text style={styles.date}>{new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })}</Text>
          </View>
          <TouchableOpacity
            style={styles.searchBtn}
            onPress={() => router.push('/(tabs)/search')}
          >
            <Text style={styles.searchBtnText}>+ 查词</Text>
          </TouchableOpacity>
        </View>

        {/* Growth stats strip */}
        <View style={styles.growthStrip}>
          <View style={styles.growthCell}>
            <Text style={[styles.growthVal, { color: colors.primary }]}>{totalLearned}</Text>
            <Text style={styles.growthLabel}>累计已学词</Text>
          </View>
          <View style={[styles.growthCell, styles.growthCellBorder]}>
            <Text style={[styles.growthVal, { color: colors.success }]}>🔥 {streak}天</Text>
            <Text style={styles.growthLabel}>连续打卡</Text>
          </View>
          <View style={styles.growthCell}>
            <Text style={[styles.growthVal, { color: colors.warning }]}>{remaining.toLocaleString()}</Text>
            <Text style={styles.growthLabel}>待学词汇</Text>
          </View>
        </View>

        {/* Progress ring */}
        <View style={styles.ringCard}>
          <ProgressRing count={count} goal={dailyGoal} size={140} />
          <View style={styles.ringInfo}>
            <Text style={styles.ringTitle}>
              {count === 0
                ? '今天还没开始学习'
                : count < dailyGoal
                ? `距离今日目标还差 ${dailyGoal - count} 个词`
                : '今日目标完成！'}
            </Text>
            <View style={styles.progressBarTrack}>
              <View style={[styles.progressBarFill, { width: `${pct * 100}%` }]} />
            </View>
            <View style={styles.goalStepper}>
              <TouchableOpacity
                style={[styles.stepBtn, dailyGoal <= GOAL_OPTIONS[0] && styles.stepBtnDisabled]}
                onPress={() => stepGoal(-1)}
                activeOpacity={0.7}
                disabled={dailyGoal <= GOAL_OPTIONS[0]}
              >
                <Text style={styles.stepBtnText}>−</Text>
              </TouchableOpacity>
              <Text style={styles.goalLabel}>目标 {dailyGoal} 词/天</Text>
              <TouchableOpacity
                style={[styles.stepBtn, dailyGoal >= GOAL_OPTIONS[GOAL_OPTIONS.length - 1] && styles.stepBtnDisabled]}
                onPress={() => stepGoal(1)}
                activeOpacity={0.7}
                disabled={dailyGoal >= GOAL_OPTIONS[GOAL_OPTIONS.length - 1]}
              >
                <Text style={styles.stepBtnText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Daily check-in */}
        {checkedIn ? (
          <View style={styles.checkedInBar}>
            {todayCheckIn.photoUri ? (
              <Image source={{ uri: todayCheckIn.photoUri }} style={styles.checkinPhoto} />
            ) : (
              <Text style={styles.checkinEmojiBig}>{todayCheckIn.emoji}</Text>
            )}
            <View style={styles.checkedInText}>
              <Text style={styles.checkedInTitle}>今日已打卡 ✓</Text>
              <Text style={styles.checkedInSub}>明天继续加油！</Text>
            </View>
          </View>
        ) : (
          <View style={styles.checkinBar}>
            <View>
              <Text style={styles.checkinTitle}>今日打卡</Text>
              <Text style={styles.checkinSub}>今天心情怎么样？</Text>
            </View>
            {pickingEmoji ? (
              <View style={styles.emojiRow}>
                {CHECKIN_EMOJIS.map((e) => (
                  <TouchableOpacity key={e} onPress={() => handleEmojiCheckin(e)}>
                    <Text style={styles.emojiBtn}>{e}</Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity onPress={handlePhotoCheckin}>
                  <Text style={styles.emojiBtn}>📷</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.checkinCta}
                onPress={() => setPickingEmoji(true)}
              >
                <Text style={styles.checkinCtaText}>选心情 →</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Monthly calendar thumbnail */}
        <View style={styles.calCard}>
          <View style={styles.calHeader}>
            <Text style={styles.calTitle}>{year}年{month + 1}月</Text>
            <TouchableOpacity onPress={() => router.push('/calendar')}>
              <Text style={styles.calLink}>查看完整月历 →</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.calGrid}>
            {['一','二','三','四','五','六','日'].map((d) => (
              <Text key={d} style={styles.calDayLabel}>{d}</Text>
            ))}
          </View>
          <View style={styles.calGrid}>
            {calendarCells.slice(-21).map((day, i) => {
              if (day === null) return <View key={`e-${i}`} style={styles.calCell} />;
              const dateKey = formatDateKey(year, month, day);
              const record = checkInMap[dateKey];
              const isToday = day === todayDate;
              return (
                <View
                  key={dateKey}
                  style={[
                    styles.calCell,
                    isToday && styles.calCellToday,
                    !isToday && record && styles.calCellDone,
                  ]}
                >
                  {record?.emoji ? (
                    <Text style={styles.calEmoji}>{record.emoji}</Text>
                  ) : record?.photoUri ? (
                    <Text style={styles.calEmoji}>📷</Text>
                  ) : (
                    <Text style={[styles.calDayNum, isToday && styles.calDayNumToday]}>{day}</Text>
                  )}
                </View>
              );
            })}
          </View>
        </View>

        {/* Passage unlock */}
        <TouchableOpacity
          style={[styles.passageCard, !passageReady && styles.passageCardLocked]}
          onPress={() => passageReady && router.push('/(tabs)/passage')}
          activeOpacity={passageReady ? 0.8 : 1}
        >
          <View style={styles.passageLeft}>
            <Text style={styles.passageIcon}>{passageReady ? '📖' : '🔒'}</Text>
            <View>
              <Text style={[styles.passageTitle, !passageReady && styles.passageTitleLocked]}>每日阅读段落</Text>
              <Text style={styles.passageSub}>
                {passageReady
                  ? '今日段落已解锁，点击阅读'
                  : `再学 ${dailyGoal - count} 个词即可解锁`}
              </Text>
            </View>
          </View>
          {passageReady && <Text style={styles.chevron}>›</Text>}
        </TouchableOpacity>

        {/* Recent words */}
        {recentWords.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>最近学过</Text>
              <TouchableOpacity onPress={() => router.push('/(tabs)/today')}>
                <Text style={styles.sectionLink}>查看全部 ›</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.recentList}>
              {recentWords.map((lw) => (
                <TouchableOpacity
                  key={lw.card.id}
                  style={styles.recentItem}
                  onPress={() => router.push(`/word/${lw.card.id}`)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.recentWord}>{lw.card.word}</Text>
                  <Text style={styles.recentMeaning} numberOfLines={1}>{lw.card.chinese_meaning}</Text>
                  <StrategyBadge strategy={lw.card.primary_strategy} size="sm" />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Suggested words */}
        {suggestedWords.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>推荐学习</Text>
            <View style={styles.suggestedGrid}>
              {suggestedWords.map((w) => (
                <TouchableOpacity
                  key={w.id}
                  style={styles.suggestedItem}
                  onPress={() => router.push(`/word/${w.id}`)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.suggestedWord}>{w.word}</Text>
                  <Text style={styles.suggestedMeaning} numberOfLines={2}>{w.chinese_meaning}</Text>
                  <StrategyBadge strategy={w.primary_strategy} size="sm" />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  headerLeft: { flex: 1 },
  greeting: { ...typography.displayMd, color: colors.text.primary },
  date: { ...typography.bodyMd, color: colors.text.tertiary, marginTop: spacing.xs },

  // Growth strip
  growthStrip: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  growthCell: { flex: 1, paddingVertical: spacing.md, alignItems: 'center', gap: 2 },
  growthCellBorder: { borderLeftWidth: 1, borderRightWidth: 1, borderColor: colors.border },
  growthVal: { ...typography.titleMd },
  growthLabel: { ...typography.caption, color: colors.text.tertiary },

  // Check-in (unchecked)
  checkinBar: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  checkinTitle: { ...typography.titleSm, color: colors.text.inverse },
  checkinSub: { ...typography.caption, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  emojiRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  emojiBtn: { fontSize: 24 },
  checkinCta: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  checkinCtaText: { ...typography.captionBold, color: colors.text.inverse },

  // Check-in (checked)
  checkedInBar: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  checkinEmojiBig: { fontSize: 32 },
  checkinPhoto: { width: 40, height: 40, borderRadius: radius.sm },
  checkedInText: { flex: 1 },
  checkedInTitle: { ...typography.titleSm, color: colors.success },
  checkedInSub: { ...typography.caption, color: colors.text.tertiary, marginTop: 2 },

  // Calendar thumbnail
  calCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  calHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  calTitle: { ...typography.titleSm, color: colors.text.primary },
  calLink: { ...typography.caption, color: colors.primary },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calDayLabel: {
    width: '14.28%', textAlign: 'center',
    ...typography.caption, color: colors.text.tertiary, marginBottom: 4,
  },
  calCell: {
    width: '14.28%', aspectRatio: 1,
    alignItems: 'center', justifyContent: 'center',
    borderRadius: 999, marginVertical: 1,
  },
  calCellToday: { backgroundColor: colors.success },
  calCellDone: { backgroundColor: colors.primaryLight },
  calEmoji: { fontSize: 14 },
  calDayNum: { ...typography.caption, color: colors.text.tertiary },
  calDayNumToday: { color: colors.text.inverse, fontWeight: '700' },

  searchBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
  },
  searchBtnText: { ...typography.titleSm, color: colors.text.inverse },
  ringCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xl,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  ringInfo: { flex: 1, gap: spacing.sm },
  ringTitle: { ...typography.titleSm, color: colors.text.primary, lineHeight: 22 },
  progressBarTrack: {
    height: 6,
    backgroundColor: colors.border,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 3,
  },
  ringSub: { ...typography.caption, color: colors.text.tertiary },
  goalStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  stepBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnDisabled: {
    backgroundColor: colors.border,
  },
  stepBtnText: {
    ...typography.titleSm,
    color: colors.text.inverse,
    lineHeight: 20,
  },
  goalLabel: { ...typography.caption, color: colors.text.tertiary, flex: 1 },
  passageCard: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  passageCardLocked: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
  },
  passageLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 },
  passageIcon: { fontSize: 28 },
  passageTitle: { ...typography.titleSm, color: colors.text.inverse },
  passageTitleLocked: { color: colors.text.secondary },
  passageSub: { ...typography.caption, color: colors.text.inverse + 'CC', marginTop: 2 },
  chevron: { fontSize: 24, color: colors.text.inverse },
  section: { gap: spacing.md },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { ...typography.titleMd, color: colors.text.primary },
  sectionLink: { ...typography.bodyMd, color: colors.primary },
  recentList: { gap: spacing.sm },
  recentItem: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  recentWord: { ...typography.titleMd, color: colors.text.primary },
  recentMeaning: { ...typography.bodyMd, color: colors.text.secondary },
  suggestedGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  suggestedItem: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
    width: (width - spacing.lg * 2 - spacing.sm) / 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  suggestedWord: { ...typography.titleSm, color: colors.text.primary },
  suggestedMeaning: { ...typography.caption, color: colors.text.secondary, lineHeight: 16 },
});
