import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useShallow } from 'zustand/react/shallow';
import { useVocabStore } from '../src/store/useVocabStore';
import { isValidCard } from '../src/types';
import { colors, spacing, radius, typography } from '../src/theme';

const BATCH_SIZE = 6;
const { width: SCREEN_W } = Dimensions.get('window');

// ── Types ─────────────────────────────────────────────────────────────────────

interface Pair {
  id: string;
  word: string;
  meaning: string;
}

type ItemState = 'idle' | 'selected' | 'matched' | 'wrong';

// ── Helpers ───────────────────────────────────────────────────────────────────

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function makeBatch(
  words: ReturnType<typeof useVocabStore.getState>['todayStats']['learnedWords'],
  start: number
): { pairs: Pair[]; leftOrder: string[]; rightOrder: string[] } {
  const pairs: Pair[] = words.slice(start, start + BATCH_SIZE).map((lw) => ({
    id: lw.card.id,
    word: lw.card.word,
    meaning: lw.card.chinese_meaning,
  }));
  const ids = pairs.map((p) => p.id);
  const leftOrder = shuffle(ids);
  let rightOrder = shuffle(ids);
  // Ensure the two columns aren't identical
  let tries = 0;
  while (ids.length > 1 && rightOrder.join() === leftOrder.join() && tries++ < 10) {
    rightOrder = shuffle(ids);
  }
  return { pairs, leftOrder, rightOrder };
}

// ── MatchButton ───────────────────────────────────────────────────────────────

const STATE_COLORS: Record<ItemState, { bg: string; border: string; text: string }> = {
  idle:     { bg: colors.surface,  border: colors.border,   text: colors.text.primary },
  selected: { bg: colors.primary,  border: colors.primary,  text: colors.text.inverse },
  matched:  { bg: colors.success,  border: colors.success,  text: colors.text.inverse },
  wrong:    { bg: colors.error,    border: colors.error,    text: colors.text.inverse },
};

function MatchButton({
  label,
  state,
  onPress,
  isEn,
}: {
  label: string;
  state: ItemState;
  onPress: () => void;
  isEn: boolean;
}) {
  const { bg, border, text } = STATE_COLORS[state];
  const disabled = state === 'matched';

  return (
    <TouchableOpacity
      style={[styles.matchBtn, { backgroundColor: bg, borderColor: border }]}
      onPress={onPress}
      activeOpacity={0.75}
      disabled={disabled}
    >
      {state === 'matched' && <Text style={styles.checkmark}>✓ </Text>}
      <Text
        style={[isEn ? styles.enText : styles.zhText, { color: text }]}
        numberOfLines={3}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────

export default function ReviewScreen() {
  const router = useRouter();
  const allWords = useVocabStore(
    useShallow((s) => s.todayStats.learnedWords.filter((lw) => isValidCard(lw.card)))
  );

  const [pairs, setPairs]           = useState<Pair[]>([]);
  const [leftOrder, setLeftOrder]   = useState<string[]>([]);
  const [rightOrder, setRightOrder] = useState<string[]>([]);
  const [batchStart, setBatchStart] = useState(0);

  const [selectedLeft,  setSelectedLeft]  = useState<string | null>(null);
  const [selectedRight, setSelectedRight] = useState<string | null>(null);
  const [matchedIds,  setMatchedIds]  = useState<Set<string>>(new Set());
  const [wrongPair,   setWrongPair]   = useState<{ left: string; right: string } | null>(null);
  const [errors,      setErrors]      = useState(0);
  const [roundDone,   setRoundDone]   = useState(false);

  // Keep latest allWords available in startBatch without stale closure
  const allWordsRef = useRef(allWords);
  allWordsRef.current = allWords;

  const startBatch = (start: number) => {
    const { pairs: p, leftOrder: l, rightOrder: r } = makeBatch(allWordsRef.current, start);
    setPairs(p);
    setLeftOrder(l);
    setRightOrder(r);
    setMatchedIds(new Set());
    setSelectedLeft(null);
    setSelectedRight(null);
    setWrongPair(null);
    setErrors(0);
    setRoundDone(false);
  };

  useEffect(() => { startBatch(0); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pairMap = Object.fromEntries(pairs.map((p) => [p.id, p]));
  const hasNextBatch = batchStart + BATCH_SIZE < allWords.length;
  const progress = pairs.length > 0 ? matchedIds.size / pairs.length : 0;

  const getState = (id: string, side: 'left' | 'right'): ItemState => {
    if (matchedIds.has(id)) return 'matched';
    if (side === 'left'  && wrongPair?.left === id)  return 'wrong';
    if (side === 'right' && wrongPair?.right === id) return 'wrong';
    if (side === 'left'  && selectedLeft === id)  return 'selected';
    if (side === 'right' && selectedRight === id) return 'selected';
    return 'idle';
  };

  const handleTap = (id: string, side: 'left' | 'right') => {
    if (wrongPair || matchedIds.has(id)) return;

    // Compute what both selections will be after this tap
    const newLeft  = side === 'left'  ? (selectedLeft  === id ? null : id) : selectedLeft;
    const newRight = side === 'right' ? (selectedRight === id ? null : id) : selectedRight;

    // Both sides selected → check
    if (newLeft && newRight) {
      if (newLeft === newRight) {
        // ✓ Correct
        const next = new Set(matchedIds);
        next.add(newLeft);
        setMatchedIds(next);
        setSelectedLeft(null);
        setSelectedRight(null);
        if (next.size === pairs.length) setTimeout(() => setRoundDone(true), 350);
      } else {
        // ✗ Wrong — flash red then reset
        setSelectedLeft(newLeft);
        setSelectedRight(newRight);
        setWrongPair({ left: newLeft, right: newRight });
        setErrors((e) => e + 1);
        setTimeout(() => {
          setWrongPair(null);
          setSelectedLeft(null);
          setSelectedRight(null);
        }, 500);
      }
      return;
    }

    setSelectedLeft(newLeft);
    setSelectedRight(newRight);
  };

  // ── Empty state ──────────────────────────────────────────────────────────────
  if (allWords.length < 2) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <NavBar onBack={() => router.back()} errors={0} />
        <View style={styles.center}>
          <Text style={styles.bigEmoji}>📚</Text>
          <Text style={styles.emptyTitle}>词汇不足</Text>
          <Text style={styles.emptySub}>至少需要学 2 个词才能开始配对复习</Text>
        </View>
      </SafeAreaView>
    );
  }

  // ── Round complete ───────────────────────────────────────────────────────────
  if (roundDone) {
    const reviewed = Math.min(batchStart + BATCH_SIZE, allWords.length);
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <NavBar onBack={() => router.back()} errors={errors} />
        <View style={styles.center}>
          <Text style={styles.bigEmoji}>{errors === 0 ? '🏆' : '🎉'}</Text>
          <Text style={styles.completeTitle}>全部匹配成功！</Text>
          <Text style={styles.completeSub}>
            {errors === 0 ? '完美！零错误 👑' : `${errors} 次错误，继续加油！`}
          </Text>
          <Text style={styles.completeProgress}>
            已复习 {reviewed} / {allWords.length} 词
          </Text>

          <View style={styles.completeBtns}>
            {hasNextBatch && (
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => {
                  const next = batchStart + BATCH_SIZE;
                  setBatchStart(next);
                  startBatch(next);
                }}
              >
                <Text style={styles.primaryBtnText}>下一组 →</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.primaryBtn, hasNextBatch && styles.secondaryBtn]}
              onPress={() => router.back()}
            >
              <Text style={[styles.primaryBtnText, hasNextBatch && styles.secondaryBtnText]}>
                {hasNextBatch ? '结束复习' : '完成 🎊'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // ── Game view ────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <NavBar onBack={() => router.back()} errors={errors} />

      {/* Progress bar */}
      <View style={styles.progressTrack}>
        <Animated.View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
      </View>

      <Text style={styles.instruction}>点击单词，再点击对应的中文释义</Text>

      {/* Columns */}
      <View style={styles.columns}>
        <View style={styles.col}>
          {leftOrder.map((id) => (
            <MatchButton
              key={id}
              label={pairMap[id]?.word ?? ''}
              state={getState(id, 'left')}
              onPress={() => handleTap(id, 'left')}
              isEn
            />
          ))}
        </View>
        <View style={styles.col}>
          {rightOrder.map((id) => (
            <MatchButton
              key={id}
              label={pairMap[id]?.meaning ?? ''}
              state={getState(id, 'right')}
              onPress={() => handleTap(id, 'right')}
              isEn={false}
            />
          ))}
        </View>
      </View>

      {/* Bottom counter */}
      <View style={styles.bottomBar}>
        <Text style={styles.bottomLabel}>
          {matchedIds.size} / {pairs.length} 已匹配
          {allWords.length > BATCH_SIZE
            ? `   第 ${Math.floor(batchStart / BATCH_SIZE) + 1} 组`
            : ''}
        </Text>
      </View>
    </SafeAreaView>
  );
}

// ── NavBar ────────────────────────────────────────────────────────────────────

function NavBar({ onBack, errors }: { onBack: () => void; errors: number }) {
  return (
    <View style={styles.nav}>
      <TouchableOpacity style={styles.navBackBtn} onPress={onBack}>
        <Text style={styles.navBackText}>‹ 返回</Text>
      </TouchableOpacity>
      <Text style={styles.navTitle}>配对复习</Text>
      <View style={styles.navRight}>
        {errors > 0 && (
          <View style={styles.errorBadge}>
            <Text style={styles.errorBadgeText}>✗ {errors}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const COL_W = (SCREEN_W - spacing.lg * 2 - spacing.md) / 2;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },

  // Nav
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
  navBackBtn: { width: 60 },
  navBackText: { ...typography.body, color: colors.primary },
  navTitle: { ...typography.titleMd, color: colors.text.primary },
  navRight: { width: 60, alignItems: 'flex-end' },
  errorBadge: {
    backgroundColor: '#FEE2E2',
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  errorBadgeText: { ...typography.captionBold, color: colors.error },

  // Progress
  progressTrack: {
    height: 4,
    backgroundColor: colors.border,
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 2,
  },

  instruction: {
    ...typography.caption,
    color: colors.text.tertiary,
    textAlign: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },

  // Columns
  columns: {
    flex: 1,
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
    paddingTop: spacing.sm,
  },
  col: {
    width: COL_W,
    gap: spacing.sm,
  },

  // Match button
  matchBtn: {
    width: COL_W,
    minHeight: 64,
    borderRadius: radius.md,
    borderWidth: 2,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  checkmark: {
    ...typography.captionBold,
    color: colors.text.inverse,
  },
  enText: {
    ...typography.titleSm,
    textAlign: 'center',
    flexShrink: 1,
  },
  zhText: {
    ...typography.bodyMd,
    textAlign: 'center',
    flexShrink: 1,
  },

  // Bottom bar
  bottomBar: {
    padding: spacing.lg,
    alignItems: 'center',
  },
  bottomLabel: {
    ...typography.caption,
    color: colors.text.tertiary,
  },

  // Empty / complete states
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  bigEmoji: { fontSize: 64 },
  emptyTitle: { ...typography.titleLg, color: colors.text.primary },
  emptySub: { ...typography.bodyMd, color: colors.text.secondary, textAlign: 'center' },
  completeTitle: { ...typography.displayMd, color: colors.text.primary },
  completeSub: { ...typography.titleSm, color: colors.text.secondary, textAlign: 'center' },
  completeProgress: { ...typography.bodyMd, color: colors.text.tertiary },
  completeBtns: { width: '100%', gap: spacing.sm, marginTop: spacing.md },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.full,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  primaryBtnText: { ...typography.titleSm, color: colors.text.inverse },
  secondaryBtn: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  secondaryBtnText: { color: colors.text.secondary },
});
