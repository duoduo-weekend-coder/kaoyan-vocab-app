import React, { useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Animated,
  TouchableWithoutFeedback,
} from 'react-native';
import { colors, spacing, radius, typography } from '../theme';

interface Props {
  visible: boolean;
  streak: number;
  onDismiss: () => void;
}

const MILESTONES = [3, 7, 30, 100];

function nextMilestoneLabel(streak: number): string {
  const next = MILESTONES.find((m) => m > streak);
  if (!next) return '已达成全部里程碑 👑';
  return `再坚持 ${next - streak} 天解锁 ${next} 天连续徽章`;
}

export function GoalCompleteModal({ visible, streak, onDismiss }: Props) {
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const cardScale       = useRef(new Animated.Value(0.75)).current;
  const cardOpacity     = useRef(new Animated.Value(0)).current;
  const dismissTimer    = useRef<ReturnType<typeof setTimeout> | null>(null);

  const animateOut = (cb?: () => void) => {
    Animated.parallel([
      Animated.timing(backdropOpacity, { toValue: 0, duration: 220, useNativeDriver: true }),
      Animated.timing(cardOpacity,     { toValue: 0, duration: 180, useNativeDriver: true }),
    ]).start(() => cb?.());
  };

  useEffect(() => {
    if (visible) {
      backdropOpacity.setValue(0);
      cardScale.setValue(0.75);
      cardOpacity.setValue(0);

      Animated.parallel([
        Animated.timing(backdropOpacity, { toValue: 1, duration: 250, useNativeDriver: true }),
        Animated.spring(cardScale, { toValue: 1, friction: 6, tension: 120, useNativeDriver: true }),
        Animated.timing(cardOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();

      dismissTimer.current = setTimeout(() => animateOut(onDismiss), 2800);
    }

    return () => {
      if (dismissTimer.current) clearTimeout(dismissTimer.current);
    };
  }, [visible]);

  const handleTap = () => {
    if (dismissTimer.current) clearTimeout(dismissTimer.current);
    animateOut(onDismiss);
  };

  const streakLine =
    streak <= 1 ? '今天迈出了第一步！' : `已连续打卡 ${streak} 天 🔥`;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={handleTap}>
      <TouchableWithoutFeedback onPress={handleTap}>
        <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
          <TouchableWithoutFeedback>
            <Animated.View
              style={[styles.card, { opacity: cardOpacity, transform: [{ scale: cardScale }] }]}
            >
              <Text style={styles.emoji}>🎉</Text>
              <Text style={styles.title}>今日目标完成！</Text>
              <Text style={styles.streakLine}>{streakLine}</Text>
              <View style={styles.divider} />
              <Text style={styles.hint}>{nextMilestoneLabel(streak)}</Text>
              <Text style={styles.tap}>轻触任意处关闭</Text>
            </Animated.View>
          </TouchableWithoutFeedback>
        </Animated.View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    width: 300,
    gap: spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 12,
  },
  emoji: {
    fontSize: 56,
    marginBottom: spacing.xs,
  },
  title: {
    ...typography.displayMd,
    color: colors.text.primary,
    textAlign: 'center',
  },
  streakLine: {
    ...typography.titleSm,
    color: colors.primary,
    textAlign: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    width: '80%',
    marginVertical: spacing.xs,
  },
  hint: {
    ...typography.bodyMd,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  tap: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: spacing.sm,
  },
});
