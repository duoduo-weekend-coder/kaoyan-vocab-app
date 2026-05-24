import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useVocabStore } from '../../src/store/useVocabStore';
import { MnemonicCard } from '../../src/components/MnemonicCard';
import { colors, spacing, radius, typography } from '../../src/theme';
import { SEED_WORDS } from '../../src/data/seedWords';
import { getAIMode } from '../../src/services/aiProvider';

const QUICK_WORDS = SEED_WORDS.slice(0, 8).map((w) => w.word);
const AI_MODE = getAIMode();

export default function SearchScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const inputRef = useRef<TextInput>(null);

  const {
    currentCard,
    lookupLoading,
    lookupError,
    lookupWord,
    learnWord,
    todayStats,
    clearCurrentCard,
  } = useVocabStore();

  const alreadyLearned = currentCard
    ? todayStats.learnedWords.some((lw) => lw.card.id === currentCard.id)
    : false;

  const handleSearch = () => {
    const trimmed = query.trim();
    if (!trimmed) return;
    lookupWord(trimmed);
  };

  const handleLearn = () => {
    if (currentCard) learnWord(currentCard);
  };

  const handleQuickWord = (word: string) => {
    setQuery(word);
    lookupWord(word);
  };

  const handleClear = () => {
    setQuery('');
    clearCurrentCard();
    inputRef.current?.focus();
  };

  const handleRetry = () => {
    const trimmed = query.trim();
    if (trimmed) lookupWord(trimmed);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.titleRow}>
            <View>
              <Text style={styles.title}>查词</Text>
              <Text style={styles.subtitle}>输入英文单词，AI 为你选择最佳记忆策略</Text>
            </View>
            <View
              style={[
                styles.modeBadge,
                AI_MODE === 'gemini' ? styles.modeBadgeGemini : styles.modeBadgeMock,
              ]}
            >
              <Text
                style={[
                  styles.modeBadgeText,
                  AI_MODE === 'gemini' ? styles.modeBadgeTextGemini : styles.modeBadgeTextMock,
                ]}
              >
                {AI_MODE === 'gemini' ? '✨ Gemini' : '🔧 Mock'}
              </Text>
            </View>
          </View>

          {/* Search bar */}
          <View style={styles.searchRow}>
            <TextInput
              ref={inputRef}
              style={styles.input}
              value={query}
              onChangeText={setQuery}
              placeholder="输入英文单词…"
              placeholderTextColor={colors.text.tertiary}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              onSubmitEditing={handleSearch}
            />
            {query.length > 0 && (
              <TouchableOpacity style={styles.clearBtn} onPress={handleClear}>
                <Text style={styles.clearBtnText}>✕</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.searchBtn, !query.trim() && styles.searchBtnDisabled]}
              onPress={handleSearch}
              disabled={!query.trim() || lookupLoading}
            >
              {lookupLoading ? (
                <ActivityIndicator size="small" color={colors.text.inverse} />
              ) : (
                <Text style={styles.searchBtnText}>查询</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Quick word chips */}
          {!currentCard && !lookupLoading && (
            <View style={styles.quickSection}>
              <Text style={styles.quickLabel}>快速体验</Text>
              <View style={styles.chipRow}>
                {QUICK_WORDS.map((w) => (
                  <TouchableOpacity
                    key={w}
                    style={styles.chip}
                    onPress={() => handleQuickWord(w)}
                  >
                    <Text style={styles.chipText}>{w}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Error state */}
          {lookupError && (
            <View style={styles.errorBox}>
              <Text style={styles.errorIcon}>⚠️</Text>
              <Text style={styles.errorText}>{lookupError}</Text>
              <TouchableOpacity style={styles.retryBtn} onPress={handleRetry}>
                <Text style={styles.retryBtnText}>重试</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Card result */}
          {currentCard && !lookupLoading && (
            <MnemonicCard
              card={currentCard}
              onLearn={handleLearn}
              alreadyLearned={alreadyLearned}
            />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  title: { ...typography.displayMd, color: colors.text.primary },
  subtitle: { ...typography.bodyMd, color: colors.text.secondary, marginTop: spacing.xs },
  modeBadge: {
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    marginTop: spacing.xs,
  },
  modeBadgeMock: { backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border },
  modeBadgeGemini: { backgroundColor: colors.primaryLight },
  modeBadgeText: { ...typography.caption },
  modeBadgeTextMock: { color: colors.text.tertiary },
  modeBadgeTextGemini: { color: colors.primary, fontWeight: '600' },
  searchRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md - 2,
    ...typography.body,
    color: colors.text.primary,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  clearBtn: {
    position: 'absolute',
    right: 72,
    padding: spacing.xs,
    zIndex: 1,
  },
  clearBtnText: {
    fontSize: 14,
    color: colors.text.tertiary,
  },
  searchBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md - 2,
    borderRadius: radius.md,
    minWidth: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBtnDisabled: { backgroundColor: colors.text.tertiary },
  searchBtnText: { ...typography.titleSm, color: colors.text.inverse },
  quickSection: { gap: spacing.sm },
  quickLabel: {
    ...typography.captionBold,
    color: colors.text.tertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    backgroundColor: colors.surface,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipText: { ...typography.bodyMd, color: colors.text.secondary },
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
});
