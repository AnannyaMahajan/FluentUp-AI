"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Sparkles } from "lucide-react";
import { AccentTarget, EnglishLevel } from "@/types";
import { useApp } from "@/context/AppContext";

const LEVELS: Array<{ level: EnglishLevel; desc: string }> = [
  {
    level: "Beginner",
    desc: "I understand simple phrases and want help building basic everyday sentences.",
  },
  {
    level: "Elementary",
    desc: "I can handle simple daily situations, though I pause often to find words.",
  },
  {
    level: "Intermediate",
    desc: "I can hold conversations on familiar topics and want to sound more natural.",
  },
  {
    level: "Upper Intermediate",
    desc: "I speak fairly well at college/work and want crisp grammar, idioms, and flow.",
  },
  {
    level: "Advanced",
    desc: "I'm fluent and want executive polish, nuanced expressions, and public-speaking poise.",
  },
];

const GOALS = [
  "Speak naturally & confidently in everyday conversations",
  "Crack job interviews & professional workplace meetings",
  "Excel in college presentations & group discussions",
  "Travel abroad & connect effortlessly with new people",
  "Eliminate hesitation, filler words, and grammar slips",
];

const ACCENTS: Array<{ accent: AccentTarget; subtitle: string }> = [
  {
    accent: "Neutral / International English",
    subtitle: "Clear, globally intelligible English understood everywhere",
  },
  {
    accent: "American English",
    subtitle: "General American rhythm, linking, and rhotic pronunciation",
  },
  {
    accent: "British English",
    subtitle: "Modern British articulation, vowel clarity, and cadence",
  },
  {
    accent: "Indian English",
    subtitle: "Confident Indian English clarity, pacing, and global intelligibility",
  },
];

const TOPICS = [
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

export function OnboardingFlow() {
  const { user, refreshAuth } = useApp();
  const [step, setStep] = useState(1);
  const [englishLevel, setEnglishLevel] = useState<EnglishLevel>("Intermediate");
  const [primaryGoal, setPrimaryGoal] = useState(GOALS[0]);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(15);
  const [targetAccent, setTargetAccent] = useState<AccentTarget>(
    "Neutral / International English"
  );
  const [favoriteTopics, setFavoriteTopics] = useState<string[]>([
    "Everyday Life",
    "Technology & AI",
    "Career & Interviews",
  ]);
  const [saving, setSaving] = useState(false);

  const toggleTopic = (t: string) => {
    setFavoriteTopics((prev) =>
      prev.includes(t)
        ? prev.length > 1
          ? prev.filter((x) => x !== t)
          : prev
        : [...prev, t]
    );
  };

  const finishOnboarding = async () => {
    setSaving(true);
    try {
      await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          englishLevel,
          primaryGoal,
          dailyGoalMinutes,
          targetAccent,
          favoriteTopics,
          onboardingCompleted: true,
        }),
      });
      await refreshAuth();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-8 bg-slate-50 dark:bg-[#070B14] relative overflow-hidden">
      <div className="pointer-events-none absolute top-0 left-1/3 w-96 h-96 rounded-full bg-indigo-500/15 blur-[120px]" />
      <div className="w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-10 relative z-10">
        {/* Progress Header */}
        <div className="flex items-center justify-between mb-6">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            <Sparkles className="w-4 h-4" /> Personalizing for {user?.name || "You"}
          </span>
          <span className="text-xs font-mono text-slate-500">Step {step} of 5</span>
        </div>

        <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 mb-8 overflow-hidden">
          <div
            style={{ width: `${(step / 5) * 100}%` }}
            className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-300"
          />
        </div>

        <motion.div
          key={step}
          initial={{ opacity: 0, x: 14 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.2 }}
        >
          {step === 1 && (
            <div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                What is your current English level?
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-6">
                Your AI speaking companion adapts its pace, vocabulary, and follow-ups automatically.
              </p>
              <div className="space-y-2.5">
                {LEVELS.map((item) => (
                  <button
                    key={item.level}
                    type="button"
                    onClick={() => setEnglishLevel(item.level)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                      englishLevel === item.level
                        ? "border-indigo-500 bg-indigo-500/10 dark:bg-indigo-500/15"
                        : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-slate-900 dark:text-white">
                        {item.level}
                      </span>
                      {englishLevel === item.level && (
                        <Check className="w-4 h-4 text-indigo-500" />
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {item.desc}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                What is your primary goal?
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-6">
                We&apos;ll tailor your daily sessions, sentence upgrades, and roleplays around what matters most to you.
              </p>
              <div className="space-y-2.5">
                {GOALS.map((goal) => (
                  <button
                    key={goal}
                    type="button"
                    onClick={() => setPrimaryGoal(goal)}
                    className={`w-full text-left p-4 rounded-2xl border flex items-center justify-between transition-all cursor-pointer ${
                      primaryGoal === goal
                        ? "border-indigo-500 bg-indigo-500/10 dark:bg-indigo-500/15"
                        : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <span className="text-sm font-medium text-slate-900 dark:text-white">
                      {goal}
                    </span>
                    {primaryGoal === goal && (
                      <Check className="w-4 h-4 text-indigo-500 shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                How many minutes can you practice daily?
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-6">
                Short, consistent daily voice chats beat cramming once a week.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[10, 15, 20, 30].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDailyGoalMinutes(mins)}
                    className={`p-5 rounded-2xl border text-center transition-all cursor-pointer ${
                      dailyGoalMinutes === mins
                        ? "border-indigo-500 bg-indigo-500/10 dark:bg-indigo-500/15"
                        : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <div className="text-2xl font-extrabold text-slate-900 dark:text-white">
                      {mins}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      mins / day
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 4 && (
            <div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                Which accent clarity goal would you like to work towards?
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-6">
                No accent is ever treated as &ldquo;wrong&rdquo; — we coach clarity, natural rhythm, and intelligibility.
              </p>
              <div className="space-y-2.5">
                {ACCENTS.map((a) => (
                  <button
                    key={a.accent}
                    type="button"
                    onClick={() => setTargetAccent(a.accent)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                      targetAccent === a.accent
                        ? "border-indigo-500 bg-indigo-500/10 dark:bg-indigo-500/15"
                        : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-slate-900 dark:text-white">
                        {a.accent}
                      </span>
                      {targetAccent === a.accent && (
                        <Check className="w-4 h-4 text-indigo-500" />
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {a.subtitle}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 5 && (
            <div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                What topics do you enjoy discussing?
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-6">
                Pick at least 2 topics so your daily speaking sessions always feel genuinely fun.
              </p>
              <div className="flex flex-wrap gap-2.5">
                {TOPICS.map((topic) => {
                  const active = favoriteTopics.includes(topic);
                  return (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => toggleTopic(topic)}
                      className={`px-4 py-2.5 rounded-2xl text-sm font-medium border transition-all cursor-pointer ${
                        active
                          ? "border-indigo-500 bg-indigo-500 text-white shadow-md shadow-indigo-500/20"
                          : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-slate-300"
                      }`}
                    >
                      {topic}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </motion.div>

        <div className="flex items-center justify-between mt-8 pt-6 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </button>

          {step < 5 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 shadow-lg shadow-indigo-500/25 cursor-pointer"
            >
              Continue <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={finishOnboarding}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:opacity-95 shadow-lg shadow-indigo-500/25 cursor-pointer"
            >
              {saving ? "Setting up your coach..." : "Meet My AI Coach"}
              <Sparkles className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
