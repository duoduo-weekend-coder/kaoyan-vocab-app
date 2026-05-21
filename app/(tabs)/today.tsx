// app/(tabs)/today.tsx
import React, { useState, useMemo } from 'react';
import {
  View, Text, StyleSheet, FlatList,
  TouchableOpacity, Image, Alert, ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useShallow } from 'zustand/react/shallow';
import { useVocabStore } from '../../src/store/useVocabStore';
import { WordListItem } from '../../src/components/WordListItem';
import { colors, spacing, radius, typography } from '../../src/theme';
import { STRATEGY_LABELS, STRATEGY_COLORS, MemoryStrategy, TOTAL_KAOYAN_WORDS, StudyMode } from '../../src/types';
import { formatDateKey, getMonthInfo } from '../../src/utils/date';
import { localLookup } from '../../src/services/localLookup';
import { getAllWordIds, getWordsByLetter, getAvailableLetters } from '../../src/services/wordList';

const CHECKIN_EMOJIS = ['😊', '🔥', '😴', '💪', '😤'];
const PAGE_SIZE = 40;

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getRecommendedIds(mode: StudyMode, learnedSet: Set<string>): string[] {
  const base = mode.type === 'letter' && mode.letter
    ? getWordsByLetter(mode.letter)
    : getAllWordIds();
  return base.filter((id) => !learnedSet.has(id));
}

export default function TodayScreen() {
  const router = useRouter();
  const [pickingEmoji, setPickingEmoji] = useState(false);
  const [showCount, setShowCount] = useState(PAGE_SIZE);

  const {
    todayStats,
    dailyGoal,
    allLearnedWords,
    checkInHistory,
    streak,
    studyMode,
    checkIn,
    setStudyMode,
  } = useVocabStore(
    useShallow((s) => ({
      todayStats: s.todayStats,
      dailyGoal: s.dailyGoal,
      allLearnedWords: s.allLearnedWords,
      checkInHistory: s.checkInHistory,
      streak: s.streak,
      studyMode: s.studyMode,
      checkIn: s.checkIn,
      setStudyMode: s.setStudyMode,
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

  // Recommendation list
  const learnedSet = useMemo(
    () => new Set(Object.keys(allLearnedWords)),
    [allLearnedWords]
  );
  const recIds = useMemo(
    () => (studyMode ? getRecommendedIds(studyMode, learnedSet) : []),
    [studyMode, learnedSet]
  );
  const displayedRecs = recIds.slice(0, showCount);

  // Available letters
  const letters = useMemo(() => getAvailableLetters(), []);

  // Check-in state
  const todayCheckIn = checkInHistory.find((r) => r.date === todayKey());
  const checkedIn = !!todayCheckIn;

  // Calendar helpers
  const { year, month, daysInMonth, firstWeekday, todayDate } = getMonthInfo();
  const checkInMap = Object.fromEntries(checkInHistory.map((r) => [r.date, r]));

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

  const selectLetter = (letter: string) => {
    setStudyMode({ type: 'letter', letter });
    setShowCount(PAGE_SIZE);
  };

  const selectSequential = () => {
    setStudyMode({ type: 'sequential' });
    setShowCount(PAGE_SIZE);
  };

  const resetMode = () => {
    setStudyMode(null);
    setShowCount(PAGE_SIZE);
  };

  const renderHeader = () => (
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

      {/* ── Study mode section ── */}
      <View style={styles.studySection}>
        {studyMode === null ? (
          <ModeSelector onLetter={selectLetter} onSequential={selectSequential} letters={letters} />
        ) : (
          <ModeHeader
            mode={studyMode}
            letters={letters}
            recCount={recIds.length}
            onChangeLetter={selectLetter}
            onReset={resetMode}
          />
        )}

        {studyMode !== null && displayedRecs.length > 0 && (
          <>
            {displayedRecs.map((id) => {
              const card = localLookup(id);
              return (
                <TouchableOpacity
                  key={id}
                  style={styles.recItem}
                  onPress={() => router.push(`/word/${id}`)}
                  activeOpacity={0.7}
                >
                  <View style={styles.recItemText}>
                    <Text style={styles.recWord}>{id}</Text>
                    {card && (
                      <Text style={styles.recMeaning} numberOfLines={1}>
                        {card.chinese_meaning}
                      </Text>
                    )}
                  </View>
                  <Text style={styles.recChevron}>›</Text>
                </TouchableOpacity>
              );
            })}
            {showCount < recIds.length && (
              <TouchableOpacity
                style={styles.loadMoreBtn}
                onPress={() => setShowCount((n) => n + PAGE_SIZE)}
              >
                <Text style={styles.loadMoreText}>加载更多 ({recIds.length - showCount} 个)</Text>
              </TouchableOpacity>
            )}
            {recIds.length === 0 && (
              <Text style={styles.recEmpty}>
                {studyMode.type === 'letter'
                  ? `"${studyMode.letter?.toUpperCase()}" 下的词已全部学完 🎉`
                  : '所有词已学完 🎉'}
              </Text>
            )}
          </>
        )}

        {studyMode !== null && recIds.length === 0 && (
          <Text style={styles.recEmpty}>
            {studyMode.type === 'letter'
              ? `"${studyMode.letter?.toUpperCase()}" 下的词已全部学完 🎉`
              : '所有词已学完 🎉'}
          </Text>
        )}
      </View>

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

// ── Sub-components ────────────────────────────────────────────────────────────

function ModeSelector({ onLetter, onSequential, letters }: {
  onLetter: (letter: string) => void;
  onSequential: () => void;
  letters: string[];
}) {
  const [showLetters, setShowLetters] = useState(false);

  return (
    <View style={styles.modeSelectorWrap}>
      <Text style={styles.modeSelectorTitle}>📚 今日学习</Text>
      <Text style={styles.modeSelectorSub}>选择你想要的学习方式</Text>
      <View style={styles.modeBtnRow}>
        <TouchableOpacity
          style={styles.modeCard}
          onPress={() => setShowLetters((v) => !v)}
          activeOpacity={0.8}
        >
          <Text style={styles.modeCardEmoji}>🔤</Text>
          <Text style={styles.modeCardTitle}>按字母学</Text>
          <Text style={styles.modeCardSub}>今天只学某个字母的词</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.modeCard, { backgroundColor: colors.primaryLight }]}
          onPress={onSequential}
          activeOpacity={0.8}
        >
          <Text style={styles.modeCardEmoji}>📋</Text>
          <Text style={styles.modeCardTitle}>按顺序接着学</Text>
          <Text style={styles.modeCardSub}>从词表里继续往下</Text>
        </TouchableOpacity>
      </View>
      {showLetters && (
        <LetterGrid letters={letters} onSelect={onLetter} />
      )}
    </View>
  );
}

function ModeHeader({ mode, letters, recCount, onChangeLetter, onReset }: {
  mode: StudyMode;
  letters: string[];
  recCount: number;
  onChangeLetter: (letter: string) => void;
  onReset: () => void;
}) {
  const [showLetterPicker, setShowLetterPicker] = useState(false);
  const modeLabel = mode.type === 'letter'
    ? `按字母 · ${mode.letter?.toUpperCase()}`
    : '按顺序';

  return (
    <View>
      <View style={styles.modeHeaderRow}>
        <Text style={styles.modeHeaderTitle}>📚 {modeLabel}</Text>
        <View style={styles.modeHeaderActions}>
          {mode.type === 'letter' && (
            <TouchableOpacity onPress={() => setShowLetterPicker((v) => !v)}>
              <Text style={styles.modeHeaderAction}>换字母</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={onReset}>
            <Text style={styles.modeHeaderAction}>切换方式</Text>
          </TouchableOpacity>
        </View>
      </View>
      <Text style={styles.modeHeaderSub}>
        {recCount > 0 ? `${recCount} 个词待学` : '全部学完了 🎉'}
      </Text>
      {showLetterPicker && mode.type === 'letter' && (
        <LetterGrid
          letters={letters}
          selected={mode.letter}
          onSelect={(l) => { onChangeLetter(l); setShowLetterPicker(false); }}
        />
      )}
    </View>
  );
}

function LetterGrid({ letters, selected, onSelect }: {
  letters: string[];
  selected?: string;
  onSelect: (letter: string) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.letterScroll}
      contentContainerStyle={styles.letterScrollContent}
    >
      {letters.map((l) => {
        const active = selected?.toUpperCase() === l;
        return (
          <TouchableOpacity
            key={l}
            style={[styles.letterChip, active && styles.letterChipActive]}
            onPress={() => onSelect(l)}
            activeOpacity={0.7}
          >
            <Text style={[styles.letterChipText, active && styles.letterChipTextActive]}>
              {l}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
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

  // Study mode section
  studySection: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },

  // Mode selector (no mode chosen)
  modeSelectorWrap: { gap: spacing.sm },
  modeSelectorTitle: { ...typography.titleSm, color: colors.text.primary },
  modeSelectorSub: { ...typography.caption, color: colors.text.tertiary },
  modeBtnRow: { flexDirection: 'row', gap: spacing.sm },
  modeCard: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  modeCardEmoji: { fontSize: 28 },
  modeCardTitle: { ...typography.titleSm, color: colors.text.primary, textAlign: 'center' },
  modeCardSub: { ...typography.caption, color: colors.text.tertiary, textAlign: 'center' },

  // Mode header (mode chosen)
  modeHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modeHeaderTitle: { ...typography.titleSm, color: colors.text.primary },
  modeHeaderActions: { flexDirection: 'row', gap: spacing.md },
  modeHeaderAction: { ...typography.caption, color: colors.primary },
  modeHeaderSub: { ...typography.caption, color: colors.text.tertiary, marginTop: 2 },

  // Letter grid
  letterScroll: { marginTop: spacing.sm },
  letterScrollContent: { gap: spacing.xs, paddingVertical: spacing.xs },
  letterChip: {
    width: 36, height: 36,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letterChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  letterChipText: { ...typography.titleSm, color: colors.text.secondary },
  letterChipTextActive: { color: colors.text.inverse },

  // Recommendation list items
  recItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  recItemText: { flex: 1 },
  recWord: { ...typography.titleSm, color: colors.text.primary },
  recMeaning: { ...typography.caption, color: colors.text.tertiary, marginTop: 1 },
  recChevron: { fontSize: 18, color: colors.text.tertiary },
  recEmpty: { ...typography.bodyMd, color: colors.text.tertiary, textAlign: 'center', paddingVertical: spacing.md },

  loadMoreBtn: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
    marginTop: spacing.xs,
  },
  loadMoreText: { ...typography.captionBold, color: colors.primary },

  // Stats + word list
  statsRow: { flexDirection: 'row', gap: spacing.sm },
  listHeader: { ...typography.titleSm, color: colors.text.secondary },
});
