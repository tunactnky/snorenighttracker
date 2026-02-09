import { useState, useRef, useCallback } from "react";
import { View, Text, StyleSheet, Pressable, Platform, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import Animated, { FadeInDown, SlideOutLeft } from "react-native-reanimated";
import { Audio } from "expo-av";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useApp, type SleepSession } from "@/contexts/AppContext";
import { FlatList } from "react-native";
import { useResponsive } from "@/hooks/useResponsive";
import { useI18n } from "@/contexts/I18nContext";

const LOCALE_MAP: Record<string, string> = { en: "en-US", es: "es-ES", zh: "zh-CN", ja: "ja-JP", ko: "ko-KR", fr: "fr-FR", de: "de-DE" };

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) {
    return `${h}h ${m}m`;
  }
  return `${m}m`;
}

function formatPlaybackTime(millis: number): string {
  const totalSeconds = Math.floor(millis / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function formatDate(timestamp: number, t: (key: string) => string, locale: string): string {
  const date = new Date(timestamp);
  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const isYesterday =
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear();

  if (isToday) return t("history.today");
  if (isYesterday) return t("history.yesterday");

  return date.toLocaleDateString(locale, {
    month: "short",
    day: "numeric",
  });
}

function formatTime(timestamp: number, locale: string): string {
  return new Date(timestamp).toLocaleTimeString(locale, {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function SessionCard({
  session,
  index,
  onDelete,
  isPlaying,
  playbackProgress,
  playbackPosition,
  playbackDuration,
  onTogglePlay,
  t,
  locale,
}: {
  session: SleepSession;
  index: number;
  onDelete: () => void;
  isPlaying: boolean;
  playbackProgress: number;
  playbackPosition: number;
  playbackDuration: number;
  onTogglePlay: () => void;
  t: (key: string) => string;
  locale: string;
}) {
  const snoreLevel =
    session.snorePercentage < 15
      ? t("history.low")
      : session.snorePercentage < 40
        ? t("history.moderate")
        : t("history.high");
  const snoreLevelColor =
    session.snorePercentage < 15
      ? Colors.dark.success
      : session.snorePercentage < 40
        ? Colors.dark.accent
        : Colors.dark.danger;

  const hasRecording = !!session.recordingUri;

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 80).springify()}
      exiting={SlideOutLeft.duration(200)}
    >
      <Pressable
        style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
        onLongPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          Alert.alert(t("history.delete_session"), t("history.delete_confirm"), [
            { text: t("history.cancel"), style: "cancel" },
            {
              text: t("history.delete"),
              style: "destructive",
              onPress: onDelete,
            },
          ]);
        }}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardDateRow}>
            <MaterialCommunityIcons name="sleep" size={18} color={Colors.dark.primary} />
            <Text style={styles.cardDate}>{formatDate(session.startTime, t, locale)}</Text>
          </View>
          <View style={[styles.levelBadge, { backgroundColor: `${snoreLevelColor}20` }]}>
            <Text style={[styles.levelBadgeText, { color: snoreLevelColor }]}>
              {snoreLevel}
            </Text>
          </View>
        </View>

        <View style={styles.cardTimeRow}>
          <Text style={styles.cardTime}>
            {formatTime(session.startTime, locale)} — {formatTime(session.endTime, locale)}
          </Text>
        </View>

        <View style={styles.cardStats}>
          <View style={styles.cardStat}>
            <Ionicons name="time-outline" size={16} color={Colors.dark.textSecondary} />
            <Text style={styles.cardStatValue}>{formatDuration(session.duration)}</Text>
          </View>
          <View style={styles.cardStatDivider} />
          <View style={styles.cardStat}>
            <MaterialCommunityIcons
              name="waveform"
              size={16}
              color={Colors.dark.textSecondary}
            />
            <Text style={styles.cardStatValue}>{session.snoreCount} {t("history.events")}</Text>
          </View>
          <View style={styles.cardStatDivider} />
          <View style={styles.cardStat}>
            <Feather name="percent" size={14} color={Colors.dark.textSecondary} />
            <Text style={styles.cardStatValue}>{session.snorePercentage}%</Text>
          </View>
        </View>

        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${Math.min(100, session.snorePercentage)}%`,
                backgroundColor: snoreLevelColor,
              },
            ]}
          />
        </View>

        {hasRecording && (
          <View style={styles.playerContainer}>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                onTogglePlay();
              }}
              style={({ pressed }) => [
                styles.playButton,
                isPlaying && styles.playButtonActive,
                pressed && { opacity: 0.7 },
              ]}
              hitSlop={8}
            >
              <Ionicons
                name={isPlaying ? "pause" : "play"}
                size={18}
                color={isPlaying ? Colors.dark.danger : Colors.dark.primary}
              />
            </Pressable>

            <View style={styles.playerBarContainer}>
              <View style={styles.playerBarBg}>
                <View
                  style={[
                    styles.playerBarFill,
                    {
                      width: `${Math.min(100, playbackProgress * 100)}%`,
                      backgroundColor: isPlaying ? Colors.dark.primary : Colors.dark.textMuted,
                    },
                  ]}
                />
              </View>
            </View>

            <Text style={styles.playerTime}>
              {isPlaying || playbackPosition > 0
                ? `${formatPlaybackTime(playbackPosition)} / ${formatPlaybackTime(playbackDuration)}`
                : formatPlaybackTime(session.duration * 1000)}
            </Text>
          </View>
        )}

        {!hasRecording && (
          <View style={styles.noRecordingRow}>
            <Ionicons name="mic-off-outline" size={14} color={Colors.dark.textMuted} />
            <Text style={styles.noRecordingText}>{t("history.no_audio")}</Text>
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

export default function HistoryScreen() {
  const insets = useSafeAreaInsets();
  const { sessions, deleteSession } = useApp();
  const { horizontalPadding, isTablet } = useResponsive();
  const { t, language } = useI18n();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const locale = LOCALE_MAP[language] || "en-US";

  const [playingSessionId, setPlayingSessionId] = useState<string | null>(null);
  const [playbackProgress, setPlaybackProgress] = useState(0);
  const [playbackPosition, setPlaybackPosition] = useState(0);
  const [playbackDuration, setPlaybackDuration] = useState(0);
  const soundRef = useRef<Audio.Sound | null>(null);

  const stopPlayback = useCallback(async () => {
    if (soundRef.current) {
      try {
        await soundRef.current.stopAsync();
        await soundRef.current.unloadAsync();
      } catch {}
      soundRef.current = null;
    }
    setPlayingSessionId(null);
    setPlaybackProgress(0);
    setPlaybackPosition(0);
    setPlaybackDuration(0);
  }, []);

  const togglePlay = useCallback(async (session: SleepSession) => {
    if (playingSessionId === session.id) {
      await stopPlayback();
      return;
    }

    await stopPlayback();

    if (!session.recordingUri) return;

    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
      });

      const { sound } = await Audio.Sound.createAsync(
        { uri: session.recordingUri },
        { shouldPlay: true },
        (status) => {
          if (!status.isLoaded) return;
          if (status.didJustFinish) {
            stopPlayback();
            return;
          }
          const pos = status.positionMillis ?? 0;
          const dur = status.durationMillis ?? 1;
          setPlaybackPosition(pos);
          setPlaybackDuration(dur);
          setPlaybackProgress(dur > 0 ? pos / dur : 0);
        },
      );

      soundRef.current = sound;
      setPlayingSessionId(session.id);
    } catch (err) {
      console.error("Playback error:", err);
      Alert.alert(t("history.playback_error_title"), t("history.playback_error_msg"));
    }
  }, [playingSessionId, stopPlayback, t]);

  const totalSessions = sessions.length;
  const avgSnorePercentage =
    totalSessions > 0
      ? Math.round(
          sessions.reduce((sum, s) => sum + s.snorePercentage, 0) / totalSessions,
        )
      : 0;
  const totalDuration =
    totalSessions > 0
      ? sessions.reduce((sum, s) => sum + s.duration, 0)
      : 0;

  return (
    <View style={[styles.container, { paddingTop: topInset + 16, paddingHorizontal: horizontalPadding }]}>
      <Text style={styles.title}>{t("history.title")}</Text>

      {totalSessions > 0 && (
        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{totalSessions}</Text>
            <Text style={styles.summaryLabel}>{t("history.sessions")}</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{formatDuration(totalDuration)}</Text>
            <Text style={styles.summaryLabel}>{t("history.total_time")}</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{avgSnorePercentage}%</Text>
            <Text style={styles.summaryLabel}>{t("history.avg_snoring")}</Text>
          </View>
        </View>
      )}

      <FlatList
        data={sessions}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <SessionCard
            session={item}
            index={index}
            onDelete={async () => {
              if (playingSessionId === item.id) {
                await stopPlayback();
              }
              deleteSession(item.id);
            }}
            isPlaying={playingSessionId === item.id}
            playbackProgress={playingSessionId === item.id ? playbackProgress : 0}
            playbackPosition={playingSessionId === item.id ? playbackPosition : 0}
            playbackDuration={playingSessionId === item.id ? playbackDuration : 0}
            onTogglePlay={() => togglePlay(item)}
            t={t}
            locale={locale}
          />
        )}
        contentContainerStyle={[
          styles.listContent,
          sessions.length === 0 && styles.emptyListContent,
        ]}
        showsVerticalScrollIndicator={false}
        scrollEnabled={sessions.length > 0}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <MaterialCommunityIcons
                name="sleep"
                size={48}
                color={Colors.dark.textMuted}
              />
            </View>
            <Text style={styles.emptyTitle}>{t("history.no_sessions")}</Text>
            <Text style={styles.emptySubtitle}>
              {t("history.no_sessions_subtitle")}
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  title: {
    fontFamily: "DMSans_700Bold",
    fontSize: 28,
    color: Colors.dark.text,
    marginBottom: 20,
  },
  summaryRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 20,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: Colors.dark.cardBackground,
    borderRadius: 14,
    padding: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
  },
  summaryValue: {
    fontFamily: "DMSans_700Bold",
    fontSize: 18,
    color: Colors.dark.primary,
    marginBottom: 2,
  },
  summaryLabel: {
    fontFamily: "DMSans_400Regular",
    fontSize: 11,
    color: Colors.dark.textSecondary,
  },
  listContent: {
    paddingBottom: 100,
    gap: 12,
  },
  emptyListContent: {
    flex: 1,
    justifyContent: "center",
  },
  card: {
    backgroundColor: Colors.dark.cardBackground,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  cardDateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cardDate: {
    fontFamily: "DMSans_600SemiBold",
    fontSize: 16,
    color: Colors.dark.text,
  },
  levelBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  levelBadgeText: {
    fontFamily: "DMSans_600SemiBold",
    fontSize: 12,
  },
  cardTimeRow: {
    marginBottom: 14,
  },
  cardTime: {
    fontFamily: "DMSans_400Regular",
    fontSize: 13,
    color: Colors.dark.textSecondary,
  },
  cardStats: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },
  cardStat: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  cardStatValue: {
    fontFamily: "DMSans_500Medium",
    fontSize: 13,
    color: Colors.dark.text,
  },
  cardStatDivider: {
    width: 1,
    height: 16,
    backgroundColor: Colors.dark.divider,
    marginHorizontal: 4,
  },
  progressBar: {
    height: 4,
    backgroundColor: Colors.dark.background,
    borderRadius: 2,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 2,
  },
  playerContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 14,
    gap: 12,
  },
  playButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.dark.primaryMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  playButtonActive: {
    backgroundColor: Colors.dark.dangerMuted,
  },
  playerBarContainer: {
    flex: 1,
  },
  playerBarBg: {
    height: 4,
    backgroundColor: Colors.dark.background,
    borderRadius: 2,
    overflow: "hidden",
  },
  playerBarFill: {
    height: "100%",
    borderRadius: 2,
  },
  playerTime: {
    fontFamily: "DMSans_400Regular",
    fontSize: 11,
    color: Colors.dark.textSecondary,
    minWidth: 70,
    textAlign: "right",
  },
  noRecordingRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
    gap: 6,
  },
  noRecordingText: {
    fontFamily: "DMSans_400Regular",
    fontSize: 12,
    color: Colors.dark.textMuted,
  },
  emptyState: {
    alignItems: "center",
    paddingHorizontal: 40,
  },
  emptyIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: Colors.dark.cardBackground,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  emptyTitle: {
    fontFamily: "DMSans_600SemiBold",
    fontSize: 20,
    color: Colors.dark.text,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontFamily: "DMSans_400Regular",
    fontSize: 15,
    color: Colors.dark.textSecondary,
    textAlign: "center",
    lineHeight: 22,
  },
});
