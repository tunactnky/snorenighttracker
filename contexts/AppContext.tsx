import { createContext, useContext, useState, useEffect, useMemo, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export interface SnoreEvent {
  timestamp: number;
  intensity: number;
}

export interface SleepSession {
  id: string;
  startTime: number;
  endTime: number;
  duration: number;
  snoreEvents: SnoreEvent[];
  snoreCount: number;
  totalSnoreSeconds: number;
  snorePercentage: number;
  recordingUri?: string;
}

interface AppContextValue {
  hasCompletedOnboarding: boolean;
  setOnboardingComplete: () => Promise<void>;
  hasSeenPaywall: boolean;
  setPaywallSeen: () => Promise<void>;
  isSubscribed: boolean;
  setSubscribed: (value: boolean) => void;
  trialEndDate: string | null;
  setTrialEnd: (date: string) => Promise<void>;
  sessions: SleepSession[];
  addSession: (session: SleepSession) => Promise<void>;
  deleteSession: (id: string) => Promise<void>;
  isLoading: boolean;
  sensitivity: number;
  setSensitivityLevel: (level: number) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const KEYS = {
  ONBOARDING: "snoreguard_onboarding_complete",
  PAYWALL: "snoreguard_paywall_seen",
  SUBSCRIBED: "snoreguard_subscribed",
  TRIAL_END: "snoreguard_trial_end",
  SESSIONS: "snoreguard_sessions",
  SENSITIVITY: "snoreguard_sensitivity",
};

export function AppProvider({ children }: { children: ReactNode }) {
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(false);
  const [hasSeenPaywall, setHasSeenPaywall] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [trialEndDate, setTrialEndDate] = useState<string | null>(null);
  const [sessions, setSessions] = useState<SleepSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [sensitivity, setSensitivity] = useState(50);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      const [onboarding, paywall, subscribed, trialEnd, sessionsData, sens] =
        await Promise.all([
          AsyncStorage.getItem(KEYS.ONBOARDING),
          AsyncStorage.getItem(KEYS.PAYWALL),
          AsyncStorage.getItem(KEYS.SUBSCRIBED),
          AsyncStorage.getItem(KEYS.TRIAL_END),
          AsyncStorage.getItem(KEYS.SESSIONS),
          AsyncStorage.getItem(KEYS.SENSITIVITY),
        ]);

      setHasCompletedOnboarding(onboarding === "true");
      setHasSeenPaywall(paywall === "true");
      setIsSubscribed(subscribed === "true");
      setTrialEndDate(trialEnd);
      if (sessionsData) {
        setSessions(JSON.parse(sessionsData));
      }
      if (sens) {
        setSensitivity(parseInt(sens, 10));
      }
    } catch (e) {
      console.error("Failed to load app data:", e);
    } finally {
      setIsLoading(false);
    }
  }

  async function setOnboardingComplete() {
    setHasCompletedOnboarding(true);
    await AsyncStorage.setItem(KEYS.ONBOARDING, "true");
  }

  async function setPaywallSeen() {
    setHasSeenPaywall(true);
    await AsyncStorage.setItem(KEYS.PAYWALL, "true");
  }

  function setSubscribed(value: boolean) {
    setIsSubscribed(value);
    AsyncStorage.setItem(KEYS.SUBSCRIBED, value.toString());
  }

  async function setTrialEnd(date: string) {
    setTrialEndDate(date);
    await AsyncStorage.setItem(KEYS.TRIAL_END, date);
  }

  async function addSession(session: SleepSession) {
    const updated = [session, ...sessions];
    setSessions(updated);
    await AsyncStorage.setItem(KEYS.SESSIONS, JSON.stringify(updated));
  }

  async function deleteSession(id: string) {
    const updated = sessions.filter((s) => s.id !== id);
    setSessions(updated);
    await AsyncStorage.setItem(KEYS.SESSIONS, JSON.stringify(updated));
  }

  async function setSensitivityLevel(level: number) {
    setSensitivity(level);
    await AsyncStorage.setItem(KEYS.SENSITIVITY, level.toString());
  }

  const value = useMemo(
    () => ({
      hasCompletedOnboarding,
      setOnboardingComplete,
      hasSeenPaywall,
      setPaywallSeen,
      isSubscribed,
      setSubscribed,
      trialEndDate,
      setTrialEnd,
      sessions,
      addSession,
      deleteSession,
      isLoading,
      sensitivity,
      setSensitivityLevel,
    }),
    [hasCompletedOnboarding, hasSeenPaywall, isSubscribed, trialEndDate, sessions, isLoading, sensitivity],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used within an AppProvider");
  }
  return context;
}
