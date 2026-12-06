"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  Sparkles,
  TrendingUp,
  Volume2,
} from "lucide-react";
import { GrammarCorrection } from "@/types";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import { useApp } from "@/context/AppContext";

interface ProgressPayload {
  metrics: {
    dailyStreak: number;
    longestStreak: number;
    totalSpeakingMinutes: number;
    todayMinutes: number;
    dailyGoalMinutes: number;
    vocabularyLearned: number;
    grammarAccuracy: number | null;
    pronunciationScore: number | null;
    speakingConfidence: number | null;
    fluencyScore: number | null;
    avgWpm: number | null;
    totalSessions: number;
    totalVoiceTurns: number;
    totalFillers: number;
  };
  weeklyActivity: Array<{
    date: string;
    dayLabel: string;
    minutes: number;
    turns: number;
    grammarAccuracy: number | null;
    pronunciationScore: number | null;
  }>;
  improvementAreas: Array<{
    title: string;
    type: "grammar" | "pronunciation" | "fluency";
    occurrences: number;
    actionHref: string;
    tip: string;
  }>;
  recentMistakes: Array<GrammarCorrection & { createdAt: string }>;
}

export default function ProgressAnalyticsPage() {
  const { profile } = useApp();
  const { speak } = useSpeechSynthesis(
    profile?.targetAccent || "Neutral / International English"
  );
  const [data, setData] = useState<ProgressPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-32 rounded-3xl bg-slate-200/60 dark:bg-slate-900/60" />
        <div className="h-72 rounded-3xl bg-slate-200/60 dark:bg-slate-900/60" />
      </div>
    );
  }

  const { metrics, weeklyActivity, improvementAreas, recentMistakes } = data;
  const maxMins = Math.max(
    metrics.dailyGoalMinutes || 15,
    ...weeklyActivity.map((d) => d.minutes),
    10
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          Progress & Analytics
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Transparent measurements backed 100% by your actual speaking turns, voice telemetry, and grammar sessions.
        </p>
      </div>

      {/* Top Core Gauges */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <GaugeCard
          title="Speaking Confidence"
          score={metrics.speakingConfidence}
          subtitle={
            metrics.speakingConfidence !== null
              ? "Based on clarity, pace & low pauses"
              : "Complete voice turns to measure"
          }
          icon={<Award className="w-5 h-5 text-indigo-500" />}
        />
        <GaugeCard
          title="Fluency Progress"
          score={metrics.fluencyScore}
          subtitle={
            metrics.avgWpm !== null
              ? `Avg Pace: ${metrics.avgWpm} WPM · ${metrics.totalFillers} fillers`
              : "Speak via mic to measure pace"
          }
          icon={<TrendingUp className="w-5 h-5 text-violet-500" />}
        />
        <GaugeCard
          title="Grammar Accuracy"
          score={metrics.grammarAccuracy}
          subtitle={
            metrics.grammarAccuracy !== null
              ? `Across ${metrics.totalSessions} session(s)`
              : "Complete a chat session first"
          }
          icon={<CheckCircle2 className="w-5 h-5 text-emerald-500" />}
        />
        <GaugeCard
          title="Pronunciation Score"
          score={metrics.pronunciationScore}
          subtitle={
            metrics.pronunciationScore !== null
              ? `${metrics.totalVoiceTurns} analyzed voice turns`
              : "Record audio to unlock score"
          }
          icon={<Volume2 className="w-5 h-5 text-cyan-500" />}
        />
      </div>

      {/* Secondary Lifetime Totals */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <Flame className="w-6 h-6 text-amber-500" />
          <div>
            <div className="text-xl font-extrabold">{metrics.dailyStreak} Days</div>
            <div className="text-xs text-slate-500">Current Streak</div>
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <Clock className="w-6 h-6 text-indigo-500" />
          <div>
            <div className="text-xl font-extrabold">{metrics.totalSpeakingMinutes} Mins</div>
            <div className="text-xs text-slate-500">Total Speaking Time</div>
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <BookOpen className="w-6 h-6 text-violet-500" />
          <div>
            <div className="text-xl font-extrabold">{metrics.vocabularyLearned}</div>
            <div className="text-xs text-slate-500">Words Practiced Aloud</div>
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <BarChart3 className="w-6 h-6 text-emerald-500" />
          <div>
            <div className="text-xl font-extrabold">{metrics.totalVoiceTurns}</div>
            <div className="text-xs text-slate-500">Measured Voice Turns</div>
          </div>
        </div>
      </div>

      {/* Weekly 7-Day Multi-Metric Chart */}
      <div className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold">7-Day Improvement Breakdown</h2>
            <p className="text-xs text-slate-500">
              Daily speaking minutes alongside measured grammar & pronunciation scores
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" /> Speaking Mins
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Grammar %
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-500" /> Pronunciation %
            </span>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-3 pt-4">
          {weeklyActivity.map((day) => {
            const minPct = Math.max(
              6,
              Math.min(100, Math.round((day.minutes / maxMins) * 100))
            );
            return (
              <div
                key={day.date}
                className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 flex flex-col items-center space-y-3"
              >
                <span className="text-xs font-bold">{day.dayLabel}</span>
                <div className="w-full h-28 flex items-end justify-center gap-1.5">
                  <div
                    style={{ height: `${minPct}%` }}
                    title={`${day.minutes} mins`}
                    className="w-3 rounded-t-md bg-indigo-500 transition-all"
                  />
                  <div
                    style={{ height: `${day.grammarAccuracy ?? 6}%` }}
                    title={
                      day.grammarAccuracy !== null
                        ? `Grammar: ${day.grammarAccuracy}%`
                        : "No grammar data"
                    }
                    className={`w-3 rounded-t-md transition-all ${
                      day.grammarAccuracy !== null
                        ? "bg-emerald-500"
                        : "bg-slate-300/40 dark:bg-slate-800"
                    }`}
                  />
                  <div
                    style={{ height: `${day.pronunciationScore ?? 6}%` }}
                    title={
                      day.pronunciationScore !== null
                        ? `Pronunciation: ${day.pronunciationScore}%`
                        : "No voice data"
                    }
                    className={`w-3 rounded-t-md transition-all ${
                      day.pronunciationScore !== null
                        ? "bg-cyan-500"
                        : "bg-slate-300/40 dark:bg-slate-800"
                    }`}
                  />
                </div>
                <div className="text-[11px] font-mono text-slate-500 text-center">
                  {day.minutes}m · {day.turns}t
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Areas Needing Improvement + Recent Corrections Log */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <h2 className="text-base font-bold">Areas That Need Attention</h2>
          {improvementAreas.length === 0 ? (
            <p className="text-xs text-slate-500 leading-relaxed">
              No recurring issues detected yet! Keep chatting in the AI Speaking Room and practicing in Pronunciation Lab to surface personalized patterns here.
            </p>
          ) : (
            <div className="space-y-3">
              {improvementAreas.map((item, i) => (
                <Link
                  key={i}
                  href={item.actionHref}
                  className="block p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 hover:border-indigo-500/40"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm">{item.title}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-500/12 text-indigo-500 font-semibold">
                      {item.occurrences}x
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{item.tip}</p>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" /> Recent Grammar & Sentence Upgrades
          </h2>
          {recentMistakes.length === 0 ? (
            <p className="text-xs text-slate-500 leading-relaxed">
              Whenever the AI coach spots a grammar slip or unnatural expression during your speaking sessions, you&apos;ll find your personal review cards here.
            </p>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              {recentMistakes.map((m, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold">
                      {m.category}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        speak(m.naturalAlternative || m.corrected, {
                          preferBrowserImmediate: true,
                        })
                      }
                      className="inline-flex items-center gap-1 text-indigo-500 font-semibold hover:underline cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> Hear Upgrade
                    </button>
                  </div>
                  <p className="text-slate-500">
                    <strong>You said:</strong> &ldquo;{m.userSaid}&rdquo;
                  </p>
                  <p className="text-emerald-600 dark:text-emerald-400 font-semibold">
                    <strong>Corrected:</strong> &ldquo;{m.corrected}&rdquo;
                  </p>
                  <p className="text-indigo-600 dark:text-indigo-300 font-medium">
                    <strong>Natural version:</strong> &ldquo;{m.naturalAlternative}&rdquo;
                  </p>
                  <p className="text-slate-500">{m.explanation}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function GaugeCard({
  title,
  score,
  subtitle,
  icon,
}: {
  title: string;
  score: number | null;
  subtitle: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-500">{title}</span>
        {icon}
      </div>
      <div className="text-3xl font-extrabold">
        {score !== null ? `${score}%` : "—"}
      </div>
      <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
        <div
          style={{ width: `${score ?? 0}%` }}
          className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500"
        />
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</p>
    </div>
  );
}
