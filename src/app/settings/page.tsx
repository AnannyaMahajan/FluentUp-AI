"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  KeyRound,
  Moon,
  Save,
  Sun,
  Volume2,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import { AccentTarget, CorrectionMode, EnglishLevel } from "@/types";

const LEVELS: EnglishLevel[] = [
  "Beginner",
  "Elementary",
  "Intermediate",
  "Upper Intermediate",
  "Advanced",
];

const ACCENTS: AccentTarget[] = [
  "Neutral / International English",
  "American English",
  "British English",
  "Indian English",
];

const ALL_TOPICS = [
  "Everyday Life",
  "Technology & AI",
  "Career & Interviews",
  "Movies & Pop Culture",
  "College & Campus Life",
  "Travel & Food",
  "Personal Growth",
  "Startups & Business",
  "Sports & Fitness",
  "Friendly Debates",
];

export default function SettingsPage() {
  const {
    user,
    profile,
    aiStatus,
    theme,
    toggleTheme,
    openAISetup,
    refreshAuth,
  } = useApp();

  const [name, setName] = useState(user?.name || "");
  const [appName, setAppName] = useState(profile?.appName || "FluentUp AI");
  const [englishLevel, setEnglishLevel] = useState<EnglishLevel>(
    profile?.englishLevel || "Intermediate"
  );
  const [primaryGoal, setPrimaryGoal] = useState(profile?.primaryGoal || "");
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(
    profile?.dailyGoalMinutes || 15
  );
  const [targetAccent, setTargetAccent] = useState<AccentTarget>(
    profile?.targetAccent || "Neutral / International English"
  );
  const [correctionMode, setCorrectionMode] = useState<CorrectionMode>(
    profile?.correctionMode || "instant"
  );
  const [preferredVoiceURI, setPreferredVoiceURI] = useState(
    profile?.preferredVoiceURI || ""
  );
  const [favoriteTopics, setFavoriteTopics] = useState<string[]>(
    profile?.favoriteTopics || []
  );

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const { voices, speak } = useSpeechSynthesis(targetAccent, preferredVoiceURI);

  useEffect(() => {
    if (user && profile) {
      setName(user.name);
      setAppName(profile.appName || "FluentUp AI");
      setEnglishLevel(profile.englishLevel);
      setPrimaryGoal(profile.primaryGoal);
      setDailyGoalMinutes(profile.dailyGoalMinutes);
      setTargetAccent(profile.targetAccent);
      setCorrectionMode(profile.correctionMode);
      setPreferredVoiceURI(profile.preferredVoiceURI || "");
      setFavoriteTopics(profile.favoriteTopics);
    }
  }, [profile, user]);

  const toggleTopic = (t: string) => {
    setFavoriteTopics((prev) =>
      prev.includes(t)
        ? prev.length > 1
          ? prev.filter((x) => x !== t)
          : prev
        : [...prev, t]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          appName,
          englishLevel,
          primaryGoal,
          dailyGoalMinutes,
          targetAccent,
          correctionMode,
          preferredVoiceURI,
          favoriteTopics,
        }),
      });
      if (res.ok) {
        await refreshAuth();
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 3000);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          User Profile & Settings
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Personalize your AI speaking companion, accent preference, feedback style, voice, and AI model connection.
        </p>
      </div>

      {/* AI Provider Connection Card */}
      <div className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-bold">
            <KeyRound className="w-4 h-4 text-indigo-500" />
            AI Language Model & Speech Engines
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {aiStatus?.configured
              ? `Connected to ${aiStatus.activeProvider?.toUpperCase()} — live conversational intelligence active.`
              : "No LLM key configured yet. Configure Gemini, Groq, OpenAI, or Anthropic."}
          </p>
        </div>
        <button
          type="button"
          onClick={openAISetup}
          className="px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 shrink-0 cursor-pointer"
        >
          Manage API Keys
        </button>
      </div>

      {/* Main Personalization Form */}
      <form
        onSubmit={handleSave}
        className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6"
      >
        <div className="grid sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Your Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Custom App / Companion Name
            </label>
            <input
              type="text"
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              placeholder="FluentUp AI"
              className="w-full px-4 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              English Level
            </label>
            <select
              value={englishLevel}
              onChange={(e) => setEnglishLevel(e.target.value as EnglishLevel)}
              className="w-full px-4 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
            >
              {LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Target Accent Clarity Goal
            </label>
            <select
              value={targetAccent}
              onChange={(e) => setTargetAccent(e.target.value as AccentTarget)}
              className="w-full px-4 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
            >
              {ACCENTS.map((acc) => (
                <option key={acc} value={acc}>
                  {acc}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Daily Speaking Goal (Minutes)
            </label>
            <select
              value={dailyGoalMinutes}
              onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
              className="w-full px-4 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
            >
              {[10, 15, 20, 30, 45].map((m) => (
                <option key={m} value={m}>
                  {m} minutes / day
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Grammar Correction Style
            </label>
            <select
              value={correctionMode}
              onChange={(e) =>
                setCorrectionMode(e.target.value as CorrectionMode)
              }
              className="w-full px-4 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
            >
              <option value="instant">
                Instant Gentle Corrections (Live cards)
              </option>
              <option value="end_of_session">
                End-of-Session Report Only (Uninterrupted flow)
              </option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
            Primary Learning Goal
          </label>
          <input
            type="text"
            value={primaryGoal}
            onChange={(e) => setPrimaryGoal(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
          />
        </div>

        {/* Voice Selector */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              AI Assistant Voice ({voices.length} English voices detected)
            </label>
            <button
              type="button"
              onClick={() =>
                speak(
                  `Hey ${name || "there"}! I'm excited to practice English with you today.`,
                  { accentOverride: targetAccent, preferBrowserImmediate: true }
                )
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-500 hover:underline cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" /> Test Voice
            </button>
          </div>
          <select
            value={preferredVoiceURI}
            onChange={(e) => setPreferredVoiceURI(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
          >
            <option value="">
              Auto-Select Best Natural Voice for {targetAccent}
            </option>
            {voices.map((v) => (
              <option key={v.voiceURI} value={v.voiceURI}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
        </div>

        {/* Favorite Topics */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
            Favourite Conversation Topics
          </label>
          <div className="flex flex-wrap gap-2">
            {ALL_TOPICS.map((t) => {
              const active = favoriteTopics.includes(t);
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => toggleTopic(t)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    active
                      ? "bg-indigo-600 border-indigo-600 text-white"
                      : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {t}
                </button>
              );
            })}
          </div>
        </div>

        {/* Theme Switcher */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-sm font-bold">Interface Theme</div>
            <div className="text-xs text-slate-500">
              Currently using {theme === "dark" ? "Dark" : "Light"} mode
            </div>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 cursor-pointer"
          >
            {theme === "dark" ? (
              <>
                <Sun className="w-4 h-4 text-amber-400" /> Switch to Light Mode
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-indigo-500" /> Switch to Dark Mode
              </>
            )}
          </button>
        </div>

        <div className="flex items-center justify-between pt-2">
          <div>
            {savedNotice && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4" /> Profile & preferences saved!
              </span>
            )}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:opacity-95 shadow-lg shadow-indigo-500/25 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save Preferences"}
          </button>
        </div>
      </form>
    </div>
  );
}
