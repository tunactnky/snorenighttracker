import { useState, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  FlatList,
  Platform,
  useWindowDimensions,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import Animated, {
  useAnimatedStyle,
  withSpring,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { useApp } from "@/contexts/AppContext";
import { useResponsive } from "@/hooks/useResponsive";
import { useI18n } from "@/contexts/I18nContext";

interface OnboardingPage {
  id: string;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  color: string;
}

function PageDot({ index, activeIndex, activeColor }: { index: number; activeIndex: number; activeColor: string }) {
  const isActive = index === activeIndex;
  const animStyle = useAnimatedStyle(() => ({
    width: withSpring(isActive ? 28 : 8, { damping: 15 }),
    opacity: withTiming(isActive ? 1 : 0.3, { duration: 200 }),
    backgroundColor: activeColor,
  }));

  return <Animated.View style={[styles.dot, animStyle]} />;
}

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);
  const { setOnboardingComplete } = useApp();
  const buttonScale = useSharedValue(1);
  const { width: screenWidth } = useWindowDimensions();
  const { horizontalPadding, isTablet } = useResponsive();
  const { t } = useI18n();

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  const pages: OnboardingPage[] = [
    {
      id: "1",
      icon: <MaterialCommunityIcons name="sleep" size={64} color={Colors.dark.primary} />,
      title: t("onboarding.page1_title"),
      subtitle: t("onboarding.page1_subtitle"),
      color: Colors.dark.primary,
    },
    {
      id: "2",
      icon: <Ionicons name="mic" size={64} color={Colors.dark.secondary} />,
      title: t("onboarding.page2_title"),
      subtitle: t("onboarding.page2_subtitle"),
      color: Colors.dark.secondary,
    },
    {
      id: "3",
      icon: <Feather name="bar-chart-2" size={64} color={Colors.dark.accent} />,
      title: t("onboarding.page3_title"),
      subtitle: t("onboarding.page3_subtitle"),
      color: Colors.dark.accent,
    },
  ];

  const isLast = currentIndex === pages.length - 1;
  const activeColor = pages[currentIndex]?.color ?? Colors.dark.primary;

  async function handleNext() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    buttonScale.value = withSpring(0.95, {}, () => {
      buttonScale.value = withSpring(1);
    });

    if (isLast) {
      await setOnboardingComplete();
      router.replace("/paywall");
    } else {
      flatListRef.current?.scrollToIndex({ index: currentIndex + 1, animated: true });
    }
  }

  const buttonAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: buttonScale.value }],
  }));

  const renderPage = ({ item, index }: { item: OnboardingPage; index: number }) => (
    <View style={[styles.page, { width: screenWidth }]}>
      <View style={[styles.iconContainer, { backgroundColor: `${item.color}15` }]}>
        <View style={[styles.iconInner, { backgroundColor: `${item.color}10` }]}>
          {item.icon}
        </View>
      </View>
      <Text style={[styles.title, isTablet && { fontSize: 34 }]}>{item.title}</Text>
      <Text style={[styles.subtitle, isTablet && { fontSize: 18, maxWidth: 400 }]}>{item.subtitle}</Text>
    </View>
  );

  return (
    <View style={[styles.container, { paddingTop: topInset }]}>
      <View style={styles.skipContainer}>
        {!isLast && (
          <Pressable
            onPress={async () => {
              await setOnboardingComplete();
              router.replace("/paywall");
            }}
            hitSlop={16}
          >
            <Text style={styles.skipText}>{t("onboarding.skip")}</Text>
          </Pressable>
        )}
      </View>

      <FlatList
        ref={flatListRef}
        data={pages}
        renderItem={renderPage}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        onMomentumScrollEnd={(e) => {
          const idx = Math.round(e.nativeEvent.contentOffset.x / screenWidth);
          setCurrentIndex(idx);
        }}
        scrollEventThrottle={16}
      />

      <View style={[styles.footer, { paddingBottom: bottomInset + 20, paddingHorizontal: horizontalPadding }]}>
        <View style={styles.dots}>
          {pages.map((_, i) => (
            <PageDot key={i} index={i} activeIndex={currentIndex} activeColor={activeColor} />
          ))}
        </View>

        <Animated.View style={buttonAnimStyle}>
          <Pressable
            onPress={handleNext}
            style={({ pressed }) => [
              styles.nextButton,
              { backgroundColor: activeColor },
              pressed && { opacity: 0.9 },
            ]}
          >
            <Text style={styles.nextButtonText}>
              {isLast ? t("onboarding.get_started") : t("onboarding.continue")}
            </Text>
            <Ionicons name="arrow-forward" size={20} color="#fff" />
          </Pressable>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  skipContainer: {
    alignItems: "flex-end",
    paddingHorizontal: 24,
    paddingVertical: 12,
    height: 48,
  },
  skipText: {
    fontFamily: "DMSans_500Medium",
    fontSize: 16,
    color: Colors.dark.textSecondary,
  },
  page: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
  },
  iconContainer: {
    width: 160,
    height: 160,
    borderRadius: 80,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 48,
  },
  iconInner: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontFamily: "DMSans_700Bold",
    fontSize: 28,
    color: Colors.dark.text,
    textAlign: "center",
    marginBottom: 16,
  },
  subtitle: {
    fontFamily: "DMSans_400Regular",
    fontSize: 16,
    color: Colors.dark.textSecondary,
    textAlign: "center",
    lineHeight: 24,
  },
  footer: {
    paddingHorizontal: 24,
    gap: 24,
  },
  dots: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  nextButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 18,
    borderRadius: 16,
    gap: 8,
  },
  nextButtonText: {
    fontFamily: "DMSans_600SemiBold",
    fontSize: 17,
    color: "#fff",
  },
});
