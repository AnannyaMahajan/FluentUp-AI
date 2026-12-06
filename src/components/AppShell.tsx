"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AudioWaveform,
  BarChart3,
  BookOpen,
  Flame,
  History,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic,
  Moon,
  Settings,
  Sparkles,
  Sun,
  Theater,
  Volume2,
  X,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { AuthView } from "@/components/AuthView";
import { OnboardingFlow } from "@/components/OnboardingFlow";
import { AISetupModal } from "@/components/AISetupModal";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/speaking-room", label: "AI Speaking Room", icon: Mic, badge: "Live" },
  { href: "/vocabulary", label: "Daily Vocabulary", icon: BookOpen },
  { href: "/sentence-upgrades", label: "Sentence Upgrades", icon: Sparkles },
  { href: "/pronunciation-lab", label: "Pronunciation Lab", icon: Volume2 },
  { href: "/roleplay", label: "Roleplay Scenarios", icon: Theater },
  { href: "/progress", label: "Progress & Analytics", icon: BarChart3 },
  { href: "/history", label: "Conversation History", icon: History },
  { href: "/settings", label: "Profile & Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    loadingAuth,
    user,
    profile,
    aiStatus,
    theme,
    toggleTheme,
    openAISetup,
    logout,
  } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (loadingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#070B14]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center text-white animate-pulse">
            <AudioWaveform className="w-6 h-6" />
          </div>
          <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
            Loading FluentUp AI...
          </span>
        </div>
      </div>
    );
  }

  if (!user || !profile) {
    return <AuthView />;
  }

  if (!profile.onboardingCompleted) {
    return <OnboardingFlow />;
  }

  const brandName = profile.appName || "FluentUp AI";

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100">
      <AISetupModal />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-68 xl:w-72 shrink-0 flex-col border-r border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-950/65 backdrop-blur-xl sticky top-0 h-screen">
        <div className="p-6 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 via-violet-500 to-cyan-400 flex items-center justify-center text-white shadow-md shadow-indigo-500/25">
              <AudioWaveform className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-base tracking-tight block leading-none">
                {brandName}
              </span>
              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                Personal Speaking Mentor
              </span>
            </div>
          </Link>
        </div>

        {/* Streak & Level Pill */}
        <div className="px-4 mb-3">
          <div className="p-3 rounded-2xl bg-gradient-to-r from-indigo-500/10 via-violet-500/10 to-cyan-500/10 border border-indigo-500/20 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-500" />
              <span className="text-xs font-semibold">
                {profile.currentStreak} day streak
              </span>
            </div>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white/80 dark:bg-slate-900/80 text-indigo-600 dark:text-indigo-300">
              {profile.englishLevel}
            </span>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/25"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge && (
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Bottom AI Provider Status + User Footer */}
        <div className="p-4 border-t border-slate-200/80 dark:border-slate-800/80 space-y-3">
          {aiStatus && !aiStatus.configured ? (
            <button
              type="button"
              onClick={openAISetup}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium border bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2 truncate">
                <KeyRound className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Connect AI API Key</span>
              </span>
              <span className="underline shrink-0 ml-1">Configure</span>
            </button>
          ) : (
            <div className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <span className="truncate">Gemini AI Coach Online</span>
            </div>
          )}

          <div className="flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">{user.name}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {profile.targetAccent.replace(" / International English", "")}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleTheme}
                title="Toggle dark/light mode"
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {theme === "dark" ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={logout}
                title="Sign out"
                className="p-2 rounded-xl text-slate-500 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-white/85 dark:bg-slate-950/85 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Menu className="w-5 h-5" />
          </button>
          <Link href="/" className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center text-white">
              <AudioWaveform className="w-4 h-4" />
            </div>
            <span className="font-bold text-sm">{brandName}</span>
          </Link>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl text-slate-500"
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
              onClick={() => setMobileOpen(false)}
            />
            <div className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-950 h-full flex flex-col p-5 z-10 shadow-2xl">
              <div className="flex items-center justify-between mb-5">
                <span className="font-bold text-base">{brandName}</span>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="p-1.5 rounded-xl text-slate-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 space-y-1 overflow-y-auto">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                        active
                          ? "bg-indigo-600 text-white"
                          : "text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    openAISetup();
                  }}
                  className="w-full py-2 px-3 rounded-xl text-xs font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"
                >
                  {aiStatus?.configured
                    ? `AI Connected (${aiStatus.activeProvider})`
                    : "Connect AI API Key"}
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="w-full py-2 px-3 rounded-xl text-xs font-medium text-rose-500 hover:bg-rose-500/10"
                >
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
