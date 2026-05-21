// app/flashcard.tsx
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Animated, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useShallow } from 'zustand/react/shallow';
import { useVocabStore } from '../src/store/useVocabStore';
import { localLookup } from '../src/services/localLookup';
import { colors, spacing, radius, typography } from '../src/theme';
import type { WordCard } from '../src/types';

const THINK_SECONDS = 5;
const { width: SCREEN_W } = Dimensions.get('window');
const CARD_W = SCREEN_W - spacing.lg * 2;

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ── FlipCard ──────────────────────────────────────────────────────────────────

function FlipCard({
  card,
  isFlipped,
  secondsLeft,
  onFlip,
}: {
  card: WordCard;
  isFlipped: boolean;
  secondsLeft: number;
  onFlip: () => void;
}) {
  const flipAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(flipAnim, {
      toValue: isFlipped ? 1 : 0,
      friction: 8,
      tension: 40,
      useNativeDriver: true,
    }).start();
  }, [isFlipped]);

  const frontRotate = flipAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const backRotate  = flipAnim.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] });

  const timerPct = secondsLeft / THINK_SECONDS;

  return (
    <TouchableOpacity activeOpacity={0.95} onPress={onFlip} style={styles.cardTouchable}>
      {/* Front */}
      <Animated.View
        style={[styles.card, styles.cardFront, { transform: [{ rotateY: frontRotate }] }]}
      >
        {/* Timer bar */}
        <View style={styles.timerTrack}>
          <View style={[styles.timerFill, { width: `${timerPct * 100}%` }]} />
        </View>
        <View style={styles.cardBody}>
          {!isFlipped && (
            <Text style={styles.timerNum}>{secondsLeft}</Text>
          )}
          <Text style={styles.cardWord}>{card.word}</Text>
          <Text style={styles.cardPhonetic}>{card.phonetic}</Text>
          <Text style={styles.tapHint}>点击翻转看答案</Text>
        </View>
      </Animated.View>

      {/* Back */}
      <Animated.View
        style={[styles.card, styles.cardBack, { transform: [{ rotateY: backRotate }] }]}
      >
        <View style={styles.cardBody}>
          <Text style={styles.cardWordSmall}>{card.word}</Text>
          <View style={styles.divider} />
          <Text style={styles.cardMeaning}>{card.chinese_meaning}</Text>
          <Text style={styles.cardMnemonic}>{card.mnemonic}</Text>
          <View style={styles.strategyBadge}>
            <Text style={styles.strategyBadgeText}>{card.primary_strategy}</Text>
          </View>
        </View>
      </Animated.View>
    </TouchableOpacity>
  );
}

// ── Main Screen ───────────────────────────────────────────────────────────────

export default function FlashcardScreen() {
  const router = useRouter();

  const { allLearnedWords, cardCache } = useVocabStore(
    useShallow((s) => ({ allLearnedWords: s.allLearnedWords, cardCache: s.cardCache }))
  );

  // Build initial deck from learning words
  const initialDeck = useRef<WordCard[]>([]);
  if (initialDeck.current.length === 0) {
    const cards = Object.entries(allLearnedWords)
      .filter(([, v]) => v.reviewState === 'learning')
      .map(([id]) => localLookup(id) ?? (cardCache[id] ?? null))
      .filter((c): c is WordCard => c !== null);
    initialDeck.current = shuffle(cards);
  }

  const [deck, setDeck]           = useState<WordCard[]>(initialDeck.current);
  const [index, setIndex]         = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(THINK_SECONDS);
  const [gotItCount, setGotItCount]   = useState(0);
  const [notYetIds, setNotYetIds]     = useState<string[]>([]);
  const [done, setDone]               = useState(false);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const flippedRef = useRef(false);

  const flipToBack = useCallback(() => {
    if (!flippedRef.current) {
      flippedRef.current = true;
      setIsFlipped(true);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  }, []);

  // Start/reset timer whenever index changes
  useEffect(() => {
    if (done || deck.length === 0) return;
    flippedRef.current = false;
    setIsFlipped(false);
    setSecondsLeft(THINK_SECONDS);

    timerRef.current = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current!);
          flipToBack();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [index, done, deck.length]);

  const advance = (gotIt: boolean) => {
    const currentCard = deck[index];
    if (!gotIt) {
      setNotYetIds((prev) => [...prev, currentCard.id]);
    } else {
      setGotItCount((c) => c + 1);
    }
    const next = index + 1;
    if (next >= deck.length) {
      if (timerRef.current) clearInterval(timerRef.current);
      setDone(true);
    } else {
      setIndex(next);
    }
  };

  const replayNotYet = () => {
    const replayCards = shuffle(
      notYetIds.map((id) => localLookup(id) ?? cardCache[id] ?? null)
        .filter((c): c is WordCard => c !== null)
    );
    setDeck(replayCards);
    setIndex(0);
    setGotItCount(0);
    setNotYetIds([]);
    setDone(false);
  };

  // ── Empty state
  if (deck.length === 0) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <NavBar onBack={() => router.back()} />
        <View style={styles.center}>
          <Text style={styles.bigEmoji}>🎉</Text>
          <Text style={styles.doneTitle}>没有需要复习的词</Text>
          <Text style={styles.doneSub}>把词汇标为"学习中"后就会出现在这里</Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={() => router.back()}>
            <Text style={styles.primaryBtnText}>返回</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ── Results
  if (done) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <NavBar onBack={() => router.back()} />
        <View style={styles.center}>
          <Text style={styles.bigEmoji}>🎉</Text>
          <Text style={styles.doneTitle}>本轮复习完成</Text>
          <View style={styles.resultsRow}>
            <View style={[styles.resultBox, { borderColor: '#BBF7D0', backgroundColor: '#F0FDF4' }]}>
              <Text style={[styles.resultNum, { color: colors.success }]}>{gotItCount}</Text>
              <Text style={styles.resultLabel}>会了</Text>
            </View>
            <View style={[styles.resultBox, { borderColor: '#FECACA', backgroundColor: '#FEF2F2' }]}>
              <Text style={[styles.resultNum, { color: colors.error }]}>{notYetIds.length}</Text>
              <Text style={styles.resultLabel}>还没会</Text>
            </View>
          </View>
          {notYetIds.length > 0 && (
            <TouchableOpacity style={styles.primaryBtn} onPress={replayNotYet}>
              <Text style={styles.primaryBtnText}>再练一轮（{notYetIds.length}个）</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.secondaryBtn} onPress={() => router.back()}>
            <Text style={styles.secondaryBtnText}>返回</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ── Game
  const currentCard = deck[index];
  const progress = index / deck.length;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <NavBar onBack={() => router.back()} />

      {/* Progress bar */}
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
      </View>

      <View style={styles.gameArea}>
        <Text style={styles.counter}>{index + 1} / {deck.length}</Text>

        <FlipCard
          card={currentCard}
          isFlipped={isFlipped}
          secondsLeft={secondsLeft}
          onFlip={flipToBack}
        />

        {isFlipped && (
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.btnNotYet} onPress={() => advance(false)}>
              <Text style={styles.btnNotYetText}>✗ 还没会</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.btnGotIt} onPress={() => advance(true)}>
              <Text style={styles.btnGotItText}>✓ 会了</Text>
            </TouchableOpacity>
          </View>
        )}

        {!isFlipped && (
          <TouchableOpacity style={styles.flipBtn} onPress={flipToBack}>
            <Text style={styles.flipBtnText}>翻转看答案</Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

function NavBar({ onBack }: { onBack: () => void }) {
  return (
    <View style={styles.nav}>
      <TouchableOpacity style={styles.navBackBtn} onPress={onBack}>
        <Text style={styles.navBackText}>‹ 退出</Text>
      </TouchableOpacity>
      <Text style={styles.navTitle}>学习中 · 复习</Text>
      <View style={{ width: 60 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  nav: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface,
  },
  navBackBtn: { width: 60 },
  navBackText: { ...typography.body, color: colors.primary },
  navTitle: { ...typography.titleMd, color: colors.text.primary },

  progressTrack: { height: 4, backgroundColor: colors.border },
  progressFill: { height: '100%', backgroundColor: colors.primary, borderRadius: 2 },

  gameArea: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: spacing.lg, gap: spacing.lg,
  },
  counter: { ...typography.caption, color: colors.text.tertiary },

  cardTouchable: { width: CARD_W, height: 260 },
  card: {
    position: 'absolute', width: CARD_W, height: 260,
    borderRadius: radius.xl, backfaceVisibility: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08, shadowRadius: 16, elevation: 4,
  },
  cardFront: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  cardBack:  { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.primary },

  timerTrack: { height: 4, backgroundColor: colors.border, borderRadius: 2, overflow: 'hidden' },
  timerFill:  { height: '100%', backgroundColor: colors.primary, borderRadius: 2 },

  cardBody: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: spacing.lg, gap: spacing.sm,
  },
  timerNum: { ...typography.displayLg, color: colors.primary, position: 'absolute', top: 16 },
  cardWord: { ...typography.displayLg, color: colors.text.primary, textAlign: 'center' },
  cardWordSmall: { ...typography.titleMd, color: colors.text.tertiary, textAlign: 'center' },
  cardPhonetic: { ...typography.bodyMd, color: colors.text.tertiary },
  tapHint: { ...typography.caption, color: colors.text.tertiary, marginTop: spacing.sm },
  divider: { width: 40, height: 1.5, backgroundColor: colors.border },
  cardMeaning: { ...typography.titleLg, color: colors.text.primary, textAlign: 'center' },
  cardMnemonic: {
    ...typography.caption, color: colors.text.secondary,
    textAlign: 'center', lineHeight: 18,
  },
  strategyBadge: {
    backgroundColor: colors.primaryLight, borderRadius: radius.full,
    paddingHorizontal: spacing.sm, paddingVertical: 2, marginTop: spacing.xs,
  },
  strategyBadgeText: { ...typography.caption, color: colors.primary, fontWeight: '600' },

  actionRow: { flexDirection: 'row', gap: spacing.md, width: '100%' },
  btnNotYet: {
    flex: 1, padding: spacing.md, borderRadius: radius.md,
    backgroundColor: '#FEF2F2', borderWidth: 1.5, borderColor: '#FECACA',
    alignItems: 'center',
  },
  btnNotYetText: { ...typography.titleSm, color: colors.error },
  btnGotIt: {
    flex: 1, padding: spacing.md, borderRadius: radius.md,
    backgroundColor: '#F0FDF4', borderWidth: 1.5, borderColor: '#BBF7D0',
    alignItems: 'center',
  },
  btnGotItText: { ...typography.titleSm, color: colors.success },
  flipBtn: {
    backgroundColor: colors.primary, borderRadius: radius.full,
    paddingVertical: spacing.md, paddingHorizontal: spacing.xl,
  },
  flipBtnText: { ...typography.titleSm, color: colors.text.inverse },

  // Empty / done
  center: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: spacing.xl, gap: spacing.lg,
  },
  bigEmoji: { fontSize: 64 },
  doneTitle: { ...typography.displayMd, color: colors.text.primary },
  doneSub: { ...typography.bodyMd, color: colors.text.secondary, textAlign: 'center' },
  resultsRow: { flexDirection: 'row', gap: spacing.md, width: '100%' },
  resultBox: {
    flex: 1, alignItems: 'center', padding: spacing.lg,
    borderRadius: radius.md, borderWidth: 1,
  },
  resultNum: { ...typography.displayMd },
  resultLabel: { ...typography.caption, color: colors.text.secondary },
  primaryBtn: {
    backgroundColor: colors.primary, borderRadius: radius.full,
    paddingVertical: spacing.md, paddingHorizontal: spacing.xl,
    width: '100%', alignItems: 'center',
  },
  primaryBtnText: { ...typography.titleSm, color: colors.text.inverse },
  secondaryBtn: {
    backgroundColor: 'transparent', borderRadius: radius.full,
    borderWidth: 1.5, borderColor: colors.border,
    paddingVertical: spacing.md, paddingHorizontal: spacing.xl,
    width: '100%', alignItems: 'center',
  },
  secondaryBtnText: { ...typography.titleSm, color: colors.text.secondary },
});
