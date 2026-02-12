import { useState, useRef, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Platform,
  Alert,
  AppState,
  type AppStateStatus,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Audio } from "expo-av";
import * as Crypto from "expo-crypto";
import * as Haptics from "expo-haptics";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withRepeat,
  withSequence,
  Easing,
  cancelAnimation,
  interpolateColor,
} from "react-native-reanimated";
import Colors from "@/constants/colors";
import { useApp, type SnoreEvent } from "@/contexts/AppContext";
import { useI18n } from "@/contexts/I18nContext";
import { useResponsive } from "@/hooks/useResponsive";

const SNORE_THRESHOLD_BASE = -35;
const RECORDING_INTERVAL = 1000;

export default function TrackScreen() {
  const insets = useSafeAreaInsets();
  const { addSession, sensitivity, isSubscribed } = useApp();
  const { t } = useI18n();
  const { horizontalPadding, isTablet } = useResponsive();
  const topInset = Platform.OS === "web" ? 67 : insets.top;

  const [isRecording, setIsRecording] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [snoreCount, setSnoreCount] = useState(0);
  const [currentLevel, setCurrentLevel] = useState(0);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);

  const recordingRef = useRef<Audio.Recording | null>(null);
  const startTimeRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const snoreEventsRef = useRef<SnoreEvent[]>([]);
  const snoreSecondsRef = useRef(0);
  const snoreCountRef = useRef(0);
  const isRecordingRef = useRef(false);

  const pulseScale = useSharedValue(1);
  const pulseOpacity = useSharedValue(0.3);
  const outerPulseScale = useSharedValue(1);
  const recordingProgress = useSharedValue(0);
  const buttonScale = useSharedValue(1);

  useEffect(() => {
    checkPermission();

    const appStateListener = AppState.addEventListener("change", (nextState: AppStateStatus) => {
      if (nextState === "active" && isRecordingRef.current && startTimeRef.current > 0) {
        setElapsedTime(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }
    });

    return () => {
      cleanup();
      appStateListener.remove();
    };
  }, []);

  useEffect(() => {
    if (isRecording) {
      pulseScale.value = withRepeat(
        withSequence(
          withTiming(1.15, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        true,
      );
      pulseOpacity.value = withRepeat(
        withSequence(
          withTiming(0.6, { duration: 1200 }),
          withTiming(0.2, { duration: 1200 }),
        ),
        -1,
        true,
      );
      outerPulseScale.value = withRepeat(
        withSequence(
          withTiming(1.3, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        true,
      );
    } else {
      cancelAnimation(pulseScale);
      cancelAnimation(pulseOpacity);
      cancelAnimation(outerPulseScale);
      pulseScale.value = withSpring(1);
      pulseOpacity.value = withTiming(0.3);
      outerPulseScale.value = withSpring(1);
    }
  }, [isRecording]);

  async function checkPermission() {
    try {
      const { status } = await Audio.getPermissionsAsync();
      setHasPermission(status === "granted");
    } catch {
      setHasPermission(false);
    }
  }

  async function requestPermission() {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      setHasPermission(status === "granted");
      if (status === "granted") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      return status === "granted";
    } catch {
      return false;
    }
  }

  function cleanup() {
    if (timerRef.current) clearInterval(timerRef.current);
    isRecordingRef.current = false;
    if (recordingRef.current) {
      try {
        recordingRef.current.stopAndUnloadAsync();
      } catch {}
    }
  }

  async function startRecording() {
    let granted = hasPermission;
    if (!granted) {
      granted = await requestPermission();
      if (!granted) {
        Alert.alert(
          t("track.mic_required_title"),
          t("track.mic_required_msg"),
        );
        return;
      }
    }

    try {
      if (recordingRef.current) {
        try {
          await recordingRef.current.stopAndUnloadAsync();
        } catch {}
        recordingRef.current = null;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
        interruptionModeIOS: 0,
        shouldDuckAndroid: true,
        interruptionModeAndroid: 1,
        playThroughEarpieceAndroid: false,
      });

      const recordingOptions: Audio.RecordingOptions = {
        isMeteringEnabled: true,
        android: {
          extension: ".m4a",
          outputFormat: 2,
          audioEncoder: 3,
          sampleRate: 44100,
          numberOfChannels: 1,
          bitRate: 128000,
        },
        ios: {
          extension: ".m4a",
          outputFormat: undefined as unknown as number,
          audioQuality: 96,
          sampleRate: 44100,
          numberOfChannels: 1,
          bitRate: 128000,
          linearPCMBitDepth: 16,
          linearPCMIsBigEndian: false,
          linearPCMIsFloat: false,
        },
        web: {
          mimeType: "audio/webm",
          bitsPerSecond: 128000,
        },
      };

      const { recording } = await Audio.Recording.createAsync(recordingOptions);

      recording.setProgressUpdateInterval(RECORDING_INTERVAL);
      recording.setOnRecordingStatusUpdate((status) => {
        if (!status.isRecording) return;
        if (status.metering !== undefined) {
          const db = status.metering;
          const normalizedLevel = Math.max(0, Math.min(1, (db + 60) / 60));
          setCurrentLevel(normalizedLevel);

          const threshold = SNORE_THRESHOLD_BASE - ((sensitivity - 50) / 50) * 15;
          if (db > threshold) {
            snoreSecondsRef.current += 1;
            const lastEvent = snoreEventsRef.current[snoreEventsRef.current.length - 1];
            if (!lastEvent || Date.now() - lastEvent.timestamp > 5000) {
              snoreCountRef.current += 1;
              setSnoreCount(snoreCountRef.current);
              snoreEventsRef.current.push({
                timestamp: Date.now(),
                intensity: normalizedLevel,
              });
              if (AppState.currentState === "active") {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              }
            }
          }
        }
      });

      recordingRef.current = recording;
      startTimeRef.current = Date.now();
      snoreEventsRef.current = [];
      snoreSecondsRef.current = 0;
      snoreCountRef.current = 0;
      setSnoreCount(0);
      setElapsedTime(0);
      setIsRecording(true);
      isRecordingRef.current = true;

      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

      timerRef.current = setInterval(() => {
        if (isRecordingRef.current) {
          setElapsedTime(Math.floor((Date.now() - startTimeRef.current) / 1000));
        }
      }, 1000);
    } catch (err) {
      console.error("Failed to start recording:", err);
      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true,
        });
      } catch {}
      Alert.alert(t("track.error_title"), t("track.error_recording"));
    }
  }

  async function stopRecording() {
    if (!recordingRef.current) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    if (timerRef.current) clearInterval(timerRef.current);
    isRecordingRef.current = false;

    let recordingUri: string | undefined;
    try {
      await recordingRef.current.stopAndUnloadAsync();
      recordingUri = recordingRef.current.getURI() ?? undefined;
    } catch {}

    const endTime = Date.now();
    const duration = Math.floor((endTime - startTimeRef.current) / 1000);

    if (duration >= 5) {
      const session = {
        id: Crypto.randomUUID(),
        startTime: startTimeRef.current,
        endTime,
        duration,
        snoreEvents: snoreEventsRef.current,
        snoreCount: snoreCountRef.current,
        totalSnoreSeconds: snoreSecondsRef.current,
        snorePercentage: duration > 0 ? Math.round((snoreSecondsRef.current / duration) * 100) : 0,
        recordingUri,
      };
      await addSession(session);
    }

    recordingRef.current = null;
    setIsRecording(false);
    setCurrentLevel(0);
    setElapsedTime(0);
    setSnoreCount(0);

    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
    });
  }

  function formatTime(seconds: number): string {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) {
      return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
    }
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }

  const pulseAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
    opacity: pulseOpacity.value,
  }));

  const outerPulseAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: outerPulseScale.value }],
    opacity: pulseOpacity.value * 0.5,
  }));

  const levelBarStyle = useAnimatedStyle(() => {
    const height = withSpring(Math.max(4, currentLevel * 120), { damping: 12, stiffness: 150 });
    return { height };
  });

  const buttonAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: buttonScale.value }],
  }));

  function handlePress() {
    buttonScale.value = withSpring(0.92, {}, () => {
      buttonScale.value = withSpring(1);
    });
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  }

  const levelBars = Array.from({ length: 12 }, (_, i) => i);

  return (
    <View style={[styles.container, { paddingTop: topInset + 20, paddingHorizontal: horizontalPadding }]}>
      <View style={styles.topSection}>
        <Text style={styles.greeting}>
          {isRecording ? t("track.recording") : t("track.ready")}
        </Text>
        <Text style={styles.subtitle}>
          {isRecording
            ? t("track.recording_subtitle")
            : t("track.ready_subtitle")}
        </Text>
      </View>

      <View style={styles.centerSection}>
        {isRecording && (
          <Animated.View style={[styles.outerPulse, outerPulseAnimStyle]} />
        )}
        {isRecording && (
          <Animated.View style={[styles.middlePulse, pulseAnimStyle]} />
        )}

        <Animated.View style={buttonAnimStyle}>
          <Pressable
            onPress={handlePress}
            style={[
              styles.recordButton,
              isRecording && styles.recordButtonActive,
            ]}
          >
            {isRecording ? (
              <Ionicons name="stop" size={40} color="#fff" />
            ) : (
              <MaterialCommunityIcons name="microphone" size={44} color="#fff" />
            )}
          </Pressable>
        </Animated.View>

        {isRecording && (
          <View style={styles.levelContainer}>
            {levelBars.map((i) => {
              const barHeight = Math.max(4, currentLevel * 60 * Math.sin((i / 12) * Math.PI + Date.now() / 300));
              return (
                <View
                  key={i}
                  style={[
                    styles.levelBar,
                    {
                      height: Math.max(4, barHeight),
                      backgroundColor: currentLevel > 0.6 ? Colors.dark.accent : Colors.dark.primary,
                    },
                  ]}
                />
              );
            })}
          </View>
        )}
      </View>

      <View style={styles.statsSection}>
        <View style={styles.timerContainer}>
          <Text style={styles.timerLabel}>
            {isRecording ? t("track.duration") : t("track.last_session")}
          </Text>
          <Text style={styles.timerValue}>{formatTime(elapsedTime)}</Text>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <View style={[styles.statIconBg, { backgroundColor: Colors.dark.primaryMuted }]}>
              <MaterialCommunityIcons name="sleep" size={20} color={Colors.dark.primary} />
            </View>
            <Text style={styles.statValue}>{snoreCount}</Text>
            <Text style={styles.statLabel}>{t("track.snore_events")}</Text>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.statIconBg, { backgroundColor: Colors.dark.secondaryMuted }]}>
              <Ionicons name="mic" size={20} color={Colors.dark.secondary} />
            </View>
            <Text style={styles.statValue}>
              {currentLevel > 0 ? `${Math.round(currentLevel * 100)}%` : "--"}
            </Text>
            <Text style={styles.statLabel}>{t("track.audio_level")}</Text>
          </View>
        </View>
      </View>

      {hasPermission === false && (
        <View style={styles.permissionBanner}>
          <Ionicons name="alert-circle" size={18} color={Colors.dark.accent} />
          <Text style={styles.permissionText}>
            {t("track.mic_needed")}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  topSection: {
    alignItems: "center",
    marginBottom: 20,
  },
  greeting: {
    fontFamily: "DMSans_700Bold",
    fontSize: 26,
    color: Colors.dark.text,
    marginBottom: 6,
  },
  subtitle: {
    fontFamily: "DMSans_400Regular",
    fontSize: 15,
    color: Colors.dark.textSecondary,
    textAlign: "center",
  },
  centerSection: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  outerPulse: {
    position: "absolute",
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: Colors.dark.primaryMuted,
  },
  middlePulse: {
    position: "absolute",
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: Colors.dark.primaryMuted,
  },
  recordButton: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: Colors.dark.primary,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: Colors.dark.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 10,
  },
  recordButtonActive: {
    backgroundColor: Colors.dark.danger,
    shadowColor: Colors.dark.danger,
  },
  levelContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    marginTop: 40,
    height: 60,
  },
  levelBar: {
    width: 6,
    borderRadius: 3,
    minHeight: 4,
  },
  statsSection: {
    paddingBottom: 100,
  },
  timerContainer: {
    alignItems: "center",
    marginBottom: 20,
  },
  timerLabel: {
    fontFamily: "DMSans_500Medium",
    fontSize: 13,
    color: Colors.dark.textMuted,
    letterSpacing: 1,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  timerValue: {
    fontFamily: "DMSans_700Bold",
    fontSize: 48,
    color: Colors.dark.text,
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.dark.cardBackground,
    borderRadius: 16,
    padding: 16,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
  },
  statIconBg: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  statValue: {
    fontFamily: "DMSans_700Bold",
    fontSize: 22,
    color: Colors.dark.text,
    marginBottom: 2,
  },
  statLabel: {
    fontFamily: "DMSans_400Regular",
    fontSize: 12,
    color: Colors.dark.textSecondary,
  },
  permissionBanner: {
    position: "absolute",
    bottom: 100,
    left: 24,
    right: 24,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.dark.accentMuted,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    gap: 8,
  },
  permissionText: {
    fontFamily: "DMSans_500Medium",
    fontSize: 13,
    color: Colors.dark.accent,
  },
});
