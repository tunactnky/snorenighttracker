import { View, Text, StyleSheet, Pressable, Platform, ScrollView } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import Animated, {
  useAnimatedStyle,
  withSpring,
  useSharedValue,
  FadeInDown,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useApp } from "@/contexts/AppContext";
import { useResponsive } from "@/hooks/useResponsive";
import { useI18n } from "@/contexts/I18nContext";

interface FeatureItem {
  icon: React.ReactNode;
  title: string;
  description: string;
}

function FeatureRow({ feature, index }: { feature: FeatureItem; index: number }) {
  return (
    <Animated.View
      entering={FadeInDown.delay(200 + index * 100).springify()}
      style={styles.featureRow}
    >
      <View style={styles.featureIcon}>{feature.icon}</View>
      <View style={styles.featureText}>
        <Text style={styles.featureTitle}>{feature.title}</Text>
        <Text style={styles.featureDesc}>{feature.description}</Text>
      </View>
      <Ionicons name="checkmark-circle" size={22} color={Colors.dark.primary} />
    </Animated.View>
  );
}

export default function PaywallScreen() {
  const insets = useSafeAreaInsets();
  const { setPaywallSeen, setSubscribed, setTrialEnd } = useApp();
  const buttonScale = useSharedValue(1);
  const { horizontalPadding, isTablet } = useResponsive();
  const { t } = useI18n();

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const features: FeatureItem[] = [
    {
      icon: <MaterialCommunityIcons name="sleep" size={24} color={Colors.dark.primary} />,
      title: t("paywall.unlimited_tracking"),
      description: t("paywall.unlimited_tracking_desc"),
    },
    {
      icon: <Feather name="bar-chart-2" size={24} color={Colors.dark.secondary} />,
      title: t("paywall.advanced_analytics"),
      description: t("paywall.advanced_analytics_desc"),
    },
    {
      icon: <Ionicons name="notifications-outline" size={24} color={Colors.dark.accent} />,
      title: t("paywall.smart_alerts"),
      description: t("paywall.smart_alerts_desc"),
    },
    {
      icon: <Feather name="download" size={24} color={Colors.dark.primary} />,
      title: t("paywall.export_reports"),
      description: t("paywall.export_reports_desc"),
    },
  ];

  async function handleStartTrial() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    buttonScale.value = withSpring(0.95, {}, () => {
      buttonScale.value = withSpring(1);
    });

    const trialEnd = new Date();
    trialEnd.setDate(trialEnd.getDate() + 7);
    await setTrialEnd(trialEnd.toISOString());
    setSubscribed(true);
    await setPaywallSeen();
    router.replace("/(tabs)");
  }

  async function handleSkip() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await setPaywallSeen();
    router.replace("/(tabs)");
  }

  const buttonAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: buttonScale.value }],
  }));

  return (
    <View style={[styles.container, { paddingTop: topInset }]}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingHorizontal: horizontalPadding }]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <Pressable onPress={handleSkip} style={styles.closeButton} hitSlop={16}>
          <Ionicons name="close" size={24} color={Colors.dark.textSecondary} />
        </Pressable>

        <Animated.View entering={FadeInDown.delay(100).springify()} style={styles.header}>
          <View style={styles.crownBadge}>
            <MaterialCommunityIcons name="crown" size={36} color={Colors.dark.accent} />
          </View>
          <Text style={styles.headerTitle}>{t("paywall.unlock_premium")}</Text>
          <Text style={styles.headerSubtitle}>
            {t("paywall.subtitle")}
          </Text>
        </Animated.View>

        <View style={styles.featuresContainer}>
          {features.map((feature, i) => (
            <FeatureRow key={i} feature={feature} index={i} />
          ))}
        </View>

        <Animated.View
          entering={FadeInDown.delay(600).springify()}
          style={styles.priceContainer}
        >
          <View style={styles.priceBadge}>
            <Text style={styles.priceLabel}>{t("paywall.days_free")}</Text>
          </View>
          <View style={styles.priceRow}>
            <Text style={styles.priceAmount}>{t("paywall.price")}</Text>
            <Text style={styles.pricePeriod}>{t("paywall.price_period")}</Text>
          </View>
          <Text style={styles.priceNote}>{t("paywall.cancel_anytime")}</Text>
        </Animated.View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: bottomInset + 16, paddingHorizontal: horizontalPadding }]}>
        <Animated.View style={buttonAnimStyle}>
          <Pressable
            onPress={handleStartTrial}
            style={({ pressed }) => [styles.trialButton, pressed && { opacity: 0.9 }]}
          >
            <Text style={styles.trialButtonText}>{t("paywall.start_free_trial")}</Text>
          </Pressable>
        </Animated.View>

        <Pressable onPress={handleSkip} hitSlop={12}>
          <Text style={styles.skipText}>{t("paywall.continue_limited")}</Text>
        </Pressable>

        <Text style={styles.legalText}>
          {t("paywall.legal_text")}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  closeButton: {
    alignSelf: "flex-end",
    padding: 8,
    marginBottom: 8,
  },
  header: {
    alignItems: "center",
    marginBottom: 32,
  },
  crownBadge: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.dark.accentMuted,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  headerTitle: {
    fontFamily: "DMSans_700Bold",
    fontSize: 28,
    color: Colors.dark.text,
    marginBottom: 8,
  },
  headerSubtitle: {
    fontFamily: "DMSans_400Regular",
    fontSize: 15,
    color: Colors.dark.textSecondary,
    textAlign: "center",
    lineHeight: 22,
    maxWidth: 300,
  },
  featuresContainer: {
    gap: 4,
    marginBottom: 28,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: Colors.dark.cardBackground,
    borderRadius: 14,
    marginBottom: 8,
  },
  featureIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.dark.background,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  featureText: {
    flex: 1,
  },
  featureTitle: {
    fontFamily: "DMSans_600SemiBold",
    fontSize: 15,
    color: Colors.dark.text,
    marginBottom: 2,
  },
  featureDesc: {
    fontFamily: "DMSans_400Regular",
    fontSize: 13,
    color: Colors.dark.textSecondary,
  },
  priceContainer: {
    alignItems: "center",
    backgroundColor: Colors.dark.cardBackground,
    borderRadius: 20,
    paddingVertical: 24,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: Colors.dark.primary,
  },
  priceBadge: {
    backgroundColor: Colors.dark.primaryMuted,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 12,
  },
  priceLabel: {
    fontFamily: "DMSans_700Bold",
    fontSize: 12,
    color: Colors.dark.primary,
    letterSpacing: 1,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    marginBottom: 8,
  },
  priceAmount: {
    fontFamily: "DMSans_700Bold",
    fontSize: 36,
    color: Colors.dark.text,
  },
  pricePeriod: {
    fontFamily: "DMSans_400Regular",
    fontSize: 15,
    color: Colors.dark.textSecondary,
    marginLeft: 4,
  },
  priceNote: {
    fontFamily: "DMSans_400Regular",
    fontSize: 13,
    color: Colors.dark.textMuted,
  },
  footer: {
    gap: 12,
    alignItems: "center",
  },
  trialButton: {
    backgroundColor: Colors.dark.primary,
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: "center",
    width: "100%",
  },
  trialButtonText: {
    fontFamily: "DMSans_700Bold",
    fontSize: 17,
    color: "#fff",
  },
  skipText: {
    fontFamily: "DMSans_500Medium",
    fontSize: 14,
    color: Colors.dark.textSecondary,
  },
  legalText: {
    fontFamily: "DMSans_400Regular",
    fontSize: 11,
    color: Colors.dark.textMuted,
    textAlign: "center",
    lineHeight: 16,
    paddingHorizontal: 20,
  },
});
