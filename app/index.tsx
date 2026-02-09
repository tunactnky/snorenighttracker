import { useEffect } from "react";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { router } from "expo-router";
import { useApp } from "@/contexts/AppContext";
import Colors from "@/constants/colors";

export default function EntryScreen() {
  const { isLoading, hasCompletedOnboarding, hasSeenPaywall } = useApp();

  useEffect(() => {
    if (isLoading) return;

    if (!hasCompletedOnboarding) {
      router.replace("/onboarding");
    } else if (!hasSeenPaywall) {
      router.replace("/paywall");
    } else {
      router.replace("/(tabs)");
    }
  }, [isLoading, hasCompletedOnboarding, hasSeenPaywall]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={Colors.dark.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.background,
    alignItems: "center",
    justifyContent: "center",
  },
});
