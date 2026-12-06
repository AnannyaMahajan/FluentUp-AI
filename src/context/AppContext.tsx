"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { AIProviderStatus, User, UserProfile } from "@/types";

interface AppContextValue {
  loadingAuth: boolean;
  user: User | null;
  profile: UserProfile | null;
  aiStatus: AIProviderStatus | null;
  theme: "dark" | "light";
  toggleTheme: () => void;
  refreshAuth: () => Promise<void>;
  refreshAIStatus: () => Promise<void>;
  openAISetup: () => void;
  closeAISetup: () => void;
  isAISetupOpen: boolean;
  logout: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [aiStatus, setAiStatus] = useState<AIProviderStatus | null>(null);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [isAISetupOpen, setIsAISetupOpen] = useState(false);

  useEffect(() => {
    const saved =
      typeof window !== "undefined"
        ? (localStorage.getItem("fluentup_theme") as "dark" | "light" | null)
        : null;
    const initial = saved || "dark";
    setTheme(initial);
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", initial === "dark");
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      if (typeof window !== "undefined") {
        localStorage.setItem("fluentup_theme", next);
      }
      if (typeof document !== "undefined") {
        document.documentElement.classList.toggle("dark", next === "dark");
      }
      return next;
    });
  }, []);

  const refreshAIStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/ai-status");
      if (res.ok) {
        const data = await res.json();
        setAiStatus(data);
      }
    } catch {
      // ignore
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
        setProfile(data.profile || null);
        if (data.authenticated) {
          await refreshAIStatus();
        }
      }
    } catch {
      setUser(null);
      setProfile(null);
    } finally {
      setLoadingAuth(false);
    }
  }, [refreshAIStatus]);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setProfile(null);
  }, []);

  return (
    <AppContext.Provider
      value={{
        loadingAuth,
        user,
        profile,
        aiStatus,
        theme,
        toggleTheme,
        refreshAuth,
        refreshAIStatus,
        openAISetup: () => setIsAISetupOpen(true),
        closeAISetup: () => setIsAISetupOpen(false),
        isAISetupOpen,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
