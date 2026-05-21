// app/calendar.tsx
import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ScrollView, Image, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useShallow } from 'zustand/react/shallow';
import { useVocabStore } from '../src/store/useVocabStore';
import { colors, spacing, radius, typography } from '../src/theme';
import type { CheckInRecord } from '../src/types';

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];
const MONTH_NAMES = ['一月','二月','三月','四月','五月','六月',
                     '七月','八月','九月','十月','十一月','十二月'];

function dateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstWeekday(year: number, month: number): number {
  return (new Date(year, month, 1).getDay() + 6) % 7; // 0 = Monday
}

export default function CalendarScreen() {
  const router = useRouter();
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedRecord, setSelectedRecord] = useState<CheckInRecord | null>(null);

  const checkInHistory = useVocabStore(useShallow((s) => s.checkInHistory));
  const checkInMap = Object.fromEntries(checkInHistory.map((r) => [r.date, r]));

  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const firstWeekday = getFirstWeekday(viewYear, viewMonth);
  const todayKey = dateKey(today.getFullYear(), today.getMonth(), today.getDate());

  const cells: (number | null)[] = [
    ...Array(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  // Pad to full rows
  while (cells.length % 7 !== 0) cells.push(null);

  const prevMonth = () => {
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11); }
    else setViewMonth(m => m - 1);
  };
  const nextMonth = () => {
    const isCurrentMonth = viewYear === today.getFullYear() && viewMonth === today.getMonth();
    if (isCurrentMonth) return; // don't go into the future
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0); }
    else setViewMonth(m => m + 1);
  };

  const isCurrentMonth =
    viewYear === today.getFullYear() && viewMonth === today.getMonth();

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* Nav */}
      <View style={styles.nav}>
        <TouchableOpacity style={styles.navBack} onPress={() => router.back()}>
          <Text style={styles.navBackText}>‹ 返回</Text>
        </TouchableOpacity>
        <Text style={styles.navTitle}>打卡月历</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Month navigation */}
        <View style={styles.monthNav}>
          <TouchableOpacity onPress={prevMonth} style={styles.monthNavBtn}>
            <Text style={styles.monthNavArrow}>‹</Text>
          </TouchableOpacity>
          <Text style={styles.monthLabel}>
            {viewYear}年 {MONTH_NAMES[viewMonth]}
          </Text>
          <TouchableOpacity
            onPress={nextMonth}
            style={[styles.monthNavBtn, isCurrentMonth && styles.monthNavBtnDisabled]}
            disabled={isCurrentMonth}
          >
            <Text style={[styles.monthNavArrow, isCurrentMonth && styles.monthNavArrowDisabled]}>›</Text>
          </TouchableOpacity>
        </View>

        {/* Weekday header */}
        <View style={styles.weekRow}>
          {WEEKDAYS.map((d) => (
            <Text key={d} style={styles.weekLabel}>{d}</Text>
          ))}
        </View>

        {/* Day grid */}
        <View style={styles.grid}>
          {cells.map((day, i) => {
            if (day === null) return <View key={`e-${i}`} style={styles.cell} />;
            const key = dateKey(viewYear, viewMonth, day);
            const record = checkInMap[key];
            const isToday = key === todayKey;
            const isFuture = new Date(viewYear, viewMonth, day) > today;

            return (
              <TouchableOpacity
                key={key}
                style={[
                  styles.cell,
                  styles.dayCell,
                  isToday && styles.dayCellToday,
                  !isToday && record && styles.dayCellDone,
                  isFuture && styles.dayCellFuture,
                ]}
                onPress={() => record && setSelectedRecord(record)}
                disabled={!record}
                activeOpacity={record ? 0.7 : 1}
              >
                {record?.emoji ? (
                  <Text style={styles.cellEmoji}>{record.emoji}</Text>
                ) : record?.photoUri ? (
                  <Text style={styles.cellEmoji}>📷</Text>
                ) : (
                  <Text style={[
                    styles.dayNum,
                    isToday && styles.dayNumToday,
                    isFuture && styles.dayNumFuture,
                  ]}>
                    {day}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Legend */}
        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.success }]} />
            <Text style={styles.legendLabel}>今天</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.primaryLight }]} />
            <Text style={styles.legendLabel}>已打卡</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.border }]} />
            <Text style={styles.legendLabel}>未打卡</Text>
          </View>
        </View>
      </ScrollView>

      {/* Day detail modal */}
      <Modal
        visible={!!selectedRecord}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedRecord(null)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setSelectedRecord(null)}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalDate}>{selectedRecord?.date}</Text>
            {selectedRecord?.photoUri ? (
              <Image
                source={{ uri: selectedRecord.photoUri }}
                style={styles.modalPhoto}
                resizeMode="cover"
              />
            ) : selectedRecord?.emoji ? (
              <Text style={styles.modalEmoji}>{selectedRecord.emoji}</Text>
            ) : null}
            <TouchableOpacity style={styles.modalClose} onPress={() => setSelectedRecord(null)}>
              <Text style={styles.modalCloseText}>关闭</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const CELL_SIZE = '14.28%' as const;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  nav: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface,
  },
  navBack: { width: 60 },
  navBackText: { ...typography.body, color: colors.primary },
  navTitle: { ...typography.titleMd, color: colors.text.primary },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },

  monthNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthNavBtn: { padding: spacing.sm },
  monthNavBtnDisabled: { opacity: 0.3 },
  monthNavArrow: { fontSize: 24, color: colors.primary },
  monthNavArrowDisabled: { color: colors.text.tertiary },
  monthLabel: { ...typography.titleMd, color: colors.text.primary },

  weekRow: { flexDirection: 'row' },
  weekLabel: {
    width: CELL_SIZE, textAlign: 'center',
    ...typography.captionBold, color: colors.text.tertiary,
  },

  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: CELL_SIZE, aspectRatio: 1, padding: 2 },
  dayCell: {
    alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.full,
  },
  dayCellToday: { backgroundColor: colors.success },
  dayCellDone: { backgroundColor: colors.primaryLight },
  dayCellFuture: { opacity: 0.3 },
  cellEmoji: { fontSize: 18 },
  dayNum: { ...typography.caption, color: colors.text.tertiary },
  dayNumToday: { color: colors.text.inverse, fontWeight: '700' },
  dayNumFuture: { color: colors.text.tertiary },

  legend: { flexDirection: 'row', gap: spacing.lg, justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { ...typography.caption, color: colors.text.tertiary },

  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center', justifyContent: 'center',
  },
  modalCard: {
    backgroundColor: colors.surface, borderRadius: radius.xl,
    padding: spacing.xl, alignItems: 'center', gap: spacing.lg,
    width: 260,
  },
  modalDate: { ...typography.titleSm, color: colors.text.secondary },
  modalEmoji: { fontSize: 64 },
  modalPhoto: { width: 200, height: 200, borderRadius: radius.lg },
  modalClose: {
    backgroundColor: colors.primary, borderRadius: radius.full,
    paddingHorizontal: spacing.xl, paddingVertical: spacing.sm,
  },
  modalCloseText: { ...typography.titleSm, color: colors.text.inverse },
});
