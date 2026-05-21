// app/(tabs)/today.tsx
import React, { useState } from 'react';
import {
  View, Text, StyleSheet, FlatList,
  TouchableOpacity, Image, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useShallow } from 'zustand/react/shallow';
import { useVocabStore } from '../../src/store/useVocabStore';
import { WordListItem } from '../../src/components/WordListItem';
import { colors, spacing, radius, typography } from '../../src/theme';
import { STRATEGY_LABELS, STRATEGY_COLORS, MemoryStrategy, TOTAL_KAOYAN_WORDS } from '../../src/types';

const CHECKIN_EMOJIS = ['😊', '🔥', '😴', '💪', '😤'];

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

// Returns { year, month (0-based), daysInMonth, firstWeekday (0=Mon), todayDate }
function getMonthInfo() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDay = new Date(year, month, 1).getDay();
  const firstWeekday = (firstDay + 6) % 7; // 0 = Monday
  return { year, month, daysInMonth, firstWeekday, todayDate: now.getDate() };
}

export default function TodayScreen() {
  const router = useRouter();
  const [pickingEmoji, setPickingEmoji] = useState(false);

  const {
    todayStats,
    dailyGoal,
    allLearnedWords,
    checkInHistory,
    streak,
    checkIn,
  } = useVocabStore(
    useShallow((s) => ({
      todayStats: s.todayStats,
      dailyGoal: s.dailyGoal,
      allLearnedWords: s.allLearnedWords,
      checkInHistory: s.checkInHistory,
      streak: s.streak,
      checkIn: s.checkIn,
    }))
  );

  const words = todayStats.learnedWords;

  // Derived stats
  const totalLearned = Object.keys(allLearnedWords).length;
  const masteredCount = Object.values(allLearnedWords).filter(
    (e) => e.reviewState === 'mastered'
  ).length;
  const remaining = TOTAL_KAOYAN_WORDS - masteredCount;
  const learningCount = Object.values(allLearnedWords).filter(
    (e) => e.reviewState === 'learning'
  ).length;

  // Check-in state
  const todayCheckIn = checkInHistory.find((r) => r.date === todayKey());
  const checkedIn = !!todayCheckIn;

  // Calendar helpers
  const { year, month, daysInMonth, firstWeekday, todayDate } = getMonthInfo();
  const checkInMap = Object.fromEntries(checkInHistory.map((r) => [r.date, r]));

  // Build calendar cells: nulls for leading empty slots, then day numbers
  const calendarCells: (number | null)[] = [
    ...Array(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const strategyCount = words.reduce<Record<string, number>>((acc, lw) => {
    const s = lw.card.primary_strategy;
    acc[s] = (acc[s] || 0) + 1;
    return acc;
  }, {});
  const topStrategy = Object.entries(strategyCount).sort((a, b) => b[1] - a[1])[0];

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

  const getCellKey = (y: number, m: number, day: number): string => {
    return `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <FlatList
        data={words}
        keyExtractor={(item) => item.card.id}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.header}>

            {/* ── Growth stats strip ── */}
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

            {/* ── Daily check-in ── */}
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

            {/* ── Monthly calendar thumbnail ── */}
            <View style={styles.calCard}>
              <View style={styles.calHeader}>
                <Text style={styles.calTitle}>
                  {year}年{month + 1}月
                </Text>
                <TouchableOpacity onPress={() => router.push('/calendar')}>
                  <Text style={styles.calLink}>查看完整月历 →</Text>
                </TouchableOpacity>
              </View>
              {/* Weekday labels */}
              <View style={styles.calGrid}>
                {['一','二','三','四','五','六','日'].map((d) => (
                  <Text key={d} style={styles.calDayLabel}>{d}</Text>
                ))}
              </View>
              {/* Day cells — last 3 rows only (21 cells from the end) */}
              <View style={styles.calGrid}>
                {calendarCells.slice(-21).map((day, i) => {
                  if (day === null) return <View key={`e-${i}`} style={styles.calCell} />;
                  const dateKey = getCellKey(year, month, day);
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
                        <Text style={[styles.calDayNum, isToday && styles.calDayNumToday]}>
                          {day}
                        </Text>
                      )}
                    </View>
                  );
                })}
              </View>
            </View>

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

            {words.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>📚</Text>
                <Text style={styles.emptyTitle}>今天还没学过词汇</Text>
                <Text style={styles.emptySub}>去搜索栏查找单词，标记为已学后会出现在这里</Text>
                <TouchableOpacity
                  style={styles.goSearchBtn}
                  onPress={() => router.push('/(tabs)/search')}
                >
                  <Text style={styles.goSearchBtnText}>开始查词</Text>
                </TouchableOpacity>
              </View>
            )}

            {words.length > 0 && (
              <Text style={styles.listHeader}>今日词汇</Text>
            )}
          </View>
        }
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

  // Check-in bar (unchecked)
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

  // Check-in bar (checked)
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

  // Calendar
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
  emptyState: { alignItems: 'center', paddingVertical: spacing.xxl, gap: spacing.md },
  emptyIcon: { fontSize: 48 },
  emptyTitle: { ...typography.titleMd, color: colors.text.primary },
  emptySub: { ...typography.bodyMd, color: colors.text.secondary, textAlign: 'center' },
  goSearchBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.full,
    marginTop: spacing.sm,
  },
  goSearchBtnText: { ...typography.titleSm, color: colors.text.inverse },
});
