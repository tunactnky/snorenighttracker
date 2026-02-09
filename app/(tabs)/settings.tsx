import { useState } from "react";
import { View, Text, StyleSheet, Pressable, Platform, Alert, Modal, FlatList } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useApp } from "@/contexts/AppContext";
import { useI18n, LANGUAGES, type LanguageCode } from "@/contexts/I18nContext";
import { useResponsive } from "@/hooks/useResponsive";
import { ScrollView } from "react-native";
import { router } from "expo-router";

interface SettingRowProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  rightElement?: React.ReactNode;
  onPress?: () => void;
}

function SettingRow({ icon, title, subtitle, rightElement, onPress }: SettingRowProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.settingRow, pressed && onPress && { opacity: 0.7 }]}
    >
      <View style={styles.settingIcon}>{icon}</View>
      <View style={styles.settingTextContainer}>
        <Text style={styles.settingTitle}>{title}</Text>
        {subtitle && <Text style={styles.settingSubtitle}>{subtitle}</Text>}
      </View>
      {rightElement || (onPress && (
        <Ionicons name="chevron-forward" size={18} color={Colors.dark.textMuted} />
      ))}
    </Pressable>
  );
}

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const {
    isSubscribed,
    trialEndDate,
    sensitivity,
    setSensitivityLevel,
    sessions,
    deleteSession,
  } = useApp();
  const { t, language, setLanguage } = useI18n();
  const { horizontalPadding, isTablet } = useResponsive();
  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const [showLanguagePicker, setShowLanguagePicker] = useState(false);

  const trialDaysLeft = trialEndDate
    ? Math.max(0, Math.ceil((new Date(trialEndDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : 0;

  const isTrialActive = isSubscribed && trialDaysLeft > 0;

  const SENSITIVITY_LABELS: Record<number, string> = {
    25: t("settings.low"),
    50: t("settings.medium"),
    75: t("settings.high"),
  };

  function cycleSensitivity() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const levels = [25, 50, 75];
    const currentIdx = levels.indexOf(sensitivity);
    const nextIdx = (currentIdx + 1) % levels.length;
    setSensitivityLevel(levels[nextIdx]);
  }

  function handleRestorePurchases() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert(t("settings.restore_purchases"), t("settings.restore_msg"));
  }

  function handleClearData() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert(
      t("settings.clear_title"),
      t("settings.clear_confirm", { count: sessions.length }),
      [
        { text: t("settings.cancel"), style: "cancel" },
        {
          text: t("settings.clear"),
          style: "destructive",
          onPress: async () => {
            for (const session of sessions) {
              await deleteSession(session.id);
            }
          },
        },
      ],
    );
  }

  function handleUpgrade() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push("/paywall");
  }

  const currentLanguageName = LANGUAGES.find((l) => l.code === language)?.name || "English";

  return (
    <View style={[styles.container, { paddingTop: topInset + 16, paddingHorizontal: horizontalPadding }]}>
      <Text style={styles.title}>{t("settings.title")}</Text>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.subscriptionCard}>
          <View style={styles.subHeader}>
            <View style={styles.subIconContainer}>
              <MaterialCommunityIcons name="crown" size={24} color={Colors.dark.accent} />
            </View>
            <View style={styles.subTextContainer}>
              <Text style={styles.subTitle}>
                {isSubscribed ? t("settings.premium_active") : t("settings.free_plan")}
              </Text>
              <Text style={styles.subSubtitle}>
                {isTrialActive
                  ? t("settings.trial_ends", { days: trialDaysLeft })
                  : isSubscribed
                    ? t("settings.full_access")
                    : t("settings.limited_features")}
              </Text>
            </View>
          </View>
          {!isSubscribed && (
            <Pressable
              onPress={handleUpgrade}
              style={({ pressed }) => [
                styles.upgradeButton,
                pressed && { opacity: 0.85 },
              ]}
            >
              <Text style={styles.upgradeButtonText}>{t("settings.upgrade")}</Text>
            </Pressable>
          )}
        </View>

        <Text style={styles.sectionTitle}>{t("settings.language")}</Text>
        <View style={styles.sectionCard}>
          <SettingRow
            icon={<Ionicons name="globe-outline" size={20} color={Colors.dark.primary} />}
            title={t("settings.language")}
            subtitle={currentLanguageName}
            onPress={() => setShowLanguagePicker(true)}
            rightElement={
              <View style={styles.languageBadge}>
                <Text style={styles.languageBadgeText}>{currentLanguageName}</Text>
                <Ionicons name="chevron-down" size={14} color={Colors.dark.primary} />
              </View>
            }
          />
        </View>

        <Text style={styles.sectionTitle}>{t("settings.tracking")}</Text>
        <View style={styles.sectionCard}>
          <SettingRow
            icon={<Ionicons name="mic-outline" size={20} color={Colors.dark.secondary} />}
            title={t("settings.detection_sensitivity")}
            subtitle={SENSITIVITY_LABELS[sensitivity] || t("settings.medium")}
            onPress={cycleSensitivity}
            rightElement={
              <View style={styles.sensitivityBadge}>
                <Text style={styles.sensitivityText}>
                  {SENSITIVITY_LABELS[sensitivity] || t("settings.medium")}
                </Text>
              </View>
            }
          />
        </View>

        <Text style={styles.sectionTitle}>{t("settings.account")}</Text>
        <View style={styles.sectionCard}>
          <SettingRow
            icon={<Ionicons name="refresh-outline" size={20} color={Colors.dark.primary} />}
            title={t("settings.restore_purchases")}
            onPress={handleRestorePurchases}
          />
          <View style={styles.rowDivider} />
          <SettingRow
            icon={<Feather name="info" size={20} color={Colors.dark.textSecondary} />}
            title={t("settings.about")}
            subtitle={t("settings.version")}
          />
        </View>

        <Text style={styles.sectionTitle}>{t("settings.data")}</Text>
        <View style={styles.sectionCard}>
          <SettingRow
            icon={<Ionicons name="trash-outline" size={20} color={Colors.dark.danger} />}
            title={t("settings.clear_all")}
            subtitle={t("settings.sessions_recorded", { count: sessions.length })}
            onPress={handleClearData}
          />
        </View>

        <View style={styles.footerInfo}>
          <MaterialCommunityIcons name="sleep" size={20} color={Colors.dark.textMuted} />
          <Text style={styles.footerText}>SnoreGuard v1.0.0</Text>
        </View>
      </ScrollView>

      <Modal
        visible={showLanguagePicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLanguagePicker(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setShowLanguagePicker(false)}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{t("settings.language")}</Text>
            <FlatList
              data={LANGUAGES}
              keyExtractor={(item) => item.code}
              renderItem={({ item }) => (
                <Pressable
                  style={({ pressed }) => [
                    styles.languageOption,
                    language === item.code && styles.languageOptionActive,
                    pressed && { opacity: 0.7 },
                  ]}
                  onPress={async () => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    await setLanguage(item.code);
                    setShowLanguagePicker(false);
                  }}
                >
                  <Text
                    style={[
                      styles.languageOptionText,
                      language === item.code && styles.languageOptionTextActive,
                    ]}
                  >
                    {item.name}
                  </Text>
                  {language === item.code && (
                    <Ionicons name="checkmark-circle" size={22} color={Colors.dark.primary} />
                  )}
                </Pressable>
              )}
              scrollEnabled={false}
            />
          </View>
        </Pressable>
      </Modal>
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
  scrollContent: {
    paddingBottom: 120,
  },
  subscriptionCard: {
    backgroundColor: Colors.dark.cardBackground,
    borderRadius: 18,
    padding: 18,
    marginBottom: 28,
    borderWidth: 1,
    borderColor: Colors.dark.accent,
  },
  subHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  subIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: Colors.dark.accentMuted,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  subTextContainer: {
    flex: 1,
  },
  subTitle: {
    fontFamily: "DMSans_600SemiBold",
    fontSize: 17,
    color: Colors.dark.text,
    marginBottom: 2,
  },
  subSubtitle: {
    fontFamily: "DMSans_400Regular",
    fontSize: 13,
    color: Colors.dark.textSecondary,
  },
  upgradeButton: {
    backgroundColor: Colors.dark.accent,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 14,
  },
  upgradeButtonText: {
    fontFamily: "DMSans_600SemiBold",
    fontSize: 15,
    color: "#fff",
  },
  sectionTitle: {
    fontFamily: "DMSans_600SemiBold",
    fontSize: 14,
    color: Colors.dark.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  sectionCard: {
    backgroundColor: Colors.dark.cardBackground,
    borderRadius: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
    overflow: "hidden",
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  settingIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.dark.background,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  settingTextContainer: {
    flex: 1,
  },
  settingTitle: {
    fontFamily: "DMSans_500Medium",
    fontSize: 15,
    color: Colors.dark.text,
  },
  settingSubtitle: {
    fontFamily: "DMSans_400Regular",
    fontSize: 12,
    color: Colors.dark.textSecondary,
    marginTop: 1,
  },
  rowDivider: {
    height: 1,
    backgroundColor: Colors.dark.divider,
    marginLeft: 66,
  },
  sensitivityBadge: {
    backgroundColor: Colors.dark.secondaryMuted,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  sensitivityText: {
    fontFamily: "DMSans_600SemiBold",
    fontSize: 12,
    color: Colors.dark.secondary,
  },
  languageBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.dark.primaryMuted,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 4,
  },
  languageBadgeText: {
    fontFamily: "DMSans_600SemiBold",
    fontSize: 12,
    color: Colors.dark.primary,
  },
  footerInfo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 20,
  },
  footerText: {
    fontFamily: "DMSans_400Regular",
    fontSize: 13,
    color: Colors.dark.textMuted,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
  },
  modalContent: {
    backgroundColor: Colors.dark.cardBackground,
    borderRadius: 20,
    padding: 20,
    width: "100%",
    maxWidth: 340,
    borderWidth: 1,
    borderColor: Colors.dark.cardBorder,
  },
  modalTitle: {
    fontFamily: "DMSans_700Bold",
    fontSize: 20,
    color: Colors.dark.text,
    textAlign: "center",
    marginBottom: 16,
  },
  languageOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 4,
  },
  languageOptionActive: {
    backgroundColor: Colors.dark.primaryMuted,
  },
  languageOptionText: {
    fontFamily: "DMSans_500Medium",
    fontSize: 16,
    color: Colors.dark.text,
  },
  languageOptionTextActive: {
    color: Colors.dark.primary,
    fontFamily: "DMSans_600SemiBold",
  },
});
