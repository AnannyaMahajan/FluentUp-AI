"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  Maximize2,
  Mic,
  MicOff,
  PhoneOff,
  Sparkles,
  TrendingUp,
  Volume2,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { VoiceOrbWaveform, VoiceOrbState } from "@/components/VoiceOrbWaveform";
import { useVoiceEngine } from "@/hooks/useVoiceEngine";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import { SessionReportModal } from "@/components/SessionReportModal";
import {
  DailyTopic,
  GrammarCorrection,
  SentenceUpgradeItem,
  SessionMessage,
  SessionReport,
  SpeakingSession,
  VocabularyItem,
  VoiceTelemetryPayload,
} from "@/types";

interface DashboardData {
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
  };
  todayTopic: DailyTopic;
  completedDailyMeetingToday: boolean;
  todayVocab: VocabularyItem[];
  todayUpgrades: SentenceUpgradeItem[];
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
}

export default function DashboardPage() {
  const { user, profile, aiStatus, openAISetup, refreshAuth } = useApp();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  // Live Interactive AI Assistant Console state on Main Dashboard
  const [activeSession, setActiveSession] = useState<SpeakingSession | null>(null);
  const [messages, setMessages] = useState<SessionMessage[]>([]);
  const [isThinking, setIsThinking] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [consoleError, setConsoleError] = useState<string | null>(null);
  const [completedReport, setCompletedReport] = useState<SessionReport | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const accent = profile?.targetAccent || "Neutral / International English";
  const { isSpeaking, ttsLevels, speak, stopSpeaking } = useSpeechSynthesis(
    accent,
    profile?.preferredVoiceURI || ""
  );

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard");
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Session timer when a quick conversation is active on Dashboard
  useEffect(() => {
    if (activeSession && activeSession.status === "active") {
      timerRef.current = setInterval(() => {
        setElapsedSec((s) => s + 1);
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [activeSession]);

  const sendSpokenTurn = useCallback(
    async (
      sessionToUse: SpeakingSession,
      transcript: string,
      telemetry: VoiceTelemetryPayload
    ) => {
      setIsThinking(true);
      setConsoleError(null);
      try {
        const res = await fetch(`/api/sessions/${sessionToUse.id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "turn",
            content: transcript,
            inputMode: "voice",
            telemetry,
            elapsedSeconds: elapsedSec + 3,
            topic: sessionToUse.topic,
            mode: sessionToUse.mode,
            scenarioId: sessionToUse.scenarioId,
            clientHistory: messagesRef.current
              .slice(-8)
              .map((m) => ({ role: m.role, content: m.content })),
          }),
        });
        const result = await res.json();
        if (!res.ok) {
          if (result.code === "MISSING_AI_API_KEY") {
            openAISetup();
          }
          setConsoleError(result.error || "Could not reach AI assistant.");
          return;
        }
        setMessages((prev) => [...prev, result.userMsg, result.assistantMsg]);
        setActiveSession(result.session);
        speak(result.assistantMsg.content, {
          ttsText: result.assistantMsg.ttsScript,
          onEnd: () => {
            if (activeSessionRef.current?.status === "active") {
              startListeningRef.current?.();
            }
          },
        });
        refreshAuth();
        loadDashboard();
      } catch {
        setConsoleError("Network error while talking to AI coach.");
      } finally {
        setIsThinking(false);
      }
    },
    [elapsedSec, loadDashboard, openAISetup, refreshAuth, speak]
  );

  const activeSessionRef = useRef<SpeakingSession | null>(null);
  activeSessionRef.current = activeSession;
  const messagesRef = useRef<SessionMessage[]>([]);
  messagesRef.current = messages;
  const startListeningRef = useRef<(() => Promise<void>) | null>(null);

  const {
    isListening,
    liveTranscript,
    audioLevels,
    error: micError,
    startListening,
    stopListening,
  } = useVoiceEngine({
    accent,
    autoSubmitSilenceMs: 3200,
    onFinalUtterance: async (transcript, telemetry) => {
      if (!transcript.trim()) return;
      let sess = activeSessionRef.current;
      if (!sess) {
        const startRes = await fetch("/api/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "daily_meeting" }),
        });
        if (startRes.ok) {
          const created = await startRes.json();
          sess = created.session;
          setActiveSession(created.session);
          setMessages(created.messages || []);
          setElapsedSec(0);
        }
      }
      if (sess) {
        await sendSpokenTurn(sess, transcript, telemetry);
      }
    },
  });

  startListeningRef.current = startListening;

  const handleToggleMic = async () => {
    setConsoleError(null);
    if (aiStatus && !aiStatus.configured) {
      openAISetup();
      return;
    }

    if (isSpeaking) {
      stopSpeaking();
    }

    if (isListening) {
      stopListening(true);
      return;
    }

    // If no active session yet, create today's Daily Session & greet first OR immediately listen
    if (!activeSession) {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "daily_meeting" }),
      });
      if (res.ok) {
        const created = await res.json();
        setActiveSession(created.session);
        setMessages(created.messages || []);
        setElapsedSec(0);
        const greeting = created.messages?.[0]?.content;
        if (greeting) {
          speak(greeting, {
            onEnd: () => {
              startListening();
            },
          });
          return;
        }
      }
    }

    await startListening();
  };

  const handleEndConversation = async () => {
    stopSpeaking();
    if (isListening) {
      stopListening(false);
    }
    if (!activeSession) return;
    setIsThinking(true);
    try {
      const res = await fetch(`/api/sessions/${activeSession.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "end",
          durationSeconds: elapsedSec,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        setCompletedReport(json.report);
        setActiveSession(null);
        loadDashboard();
        refreshAuth();
      }
    } finally {
      setIsThinking(false);
    }
  };

  const orbState: VoiceOrbState = isListening
    ? "listening"
    : isThinking
    ? "thinking"
    : isSpeaking
    ? "speaking"
    : "idle";

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${m}:${s}`;
  };

  const latestAssistantMsg = [...messages]
    .reverse()
    .find((m) => m.role === "assistant");
  const latestUserMsg = [...messages].reverse().find((m) => m.role === "user");
  const latestCorrection: GrammarCorrection | undefined =
    latestUserMsg?.corrections?.[0];

  if (loading || !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-80 rounded-3xl bg-slate-200/70 dark:bg-slate-900/70" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-2xl bg-slate-200/70 dark:bg-slate-900/70"
            />
          ))}
        </div>
      </div>
    );
  }

  const { metrics, todayTopic, todayVocab, todayUpgrades, weeklyActivity, improvementAreas } =
    data;
  const maxWeekMins = Math.max(
    profile?.dailyGoalMinutes || 15,
    ...weeklyActivity.map((d) => d.minutes),
    10
  );

  return (
    <div className="space-y-8">
      <SessionReportModal
        report={completedReport}
        topic={todayTopic.title}
        durationSeconds={elapsedSec}
        accent={accent}
        onClose={() => setCompletedReport(null)}
      />

      {/* Top Greeting + AI Setup Alert if needed */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Hey {user?.name}! Ready to speak today?
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Daily Goal: {metrics.todayMinutes} / {metrics.dailyGoalMinutes} mins · Accent Goal:{" "}
            <span className="font-medium text-slate-700 dark:text-slate-200">
              {profile?.targetAccent}
            </span>
          </p>
        </div>

        <Link
          href="/speaking-room"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500/50 shadow-xs transition-all self-start"
        >
          <Maximize2 className="w-4 h-4 text-indigo-500" />
          Open Full Speaking Room
        </Link>
      </div>

      {aiStatus && !aiStatus.configured && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
              <strong>Connect your AI Language Model:</strong> Add{" "}
              <code className="font-mono px-1.5 py-0.5 rounded bg-amber-500/15">
                GEMINI_API_KEY
              </code>
              ,{" "}
              <code className="font-mono px-1.5 py-0.5 rounded bg-amber-500/15">
                GROQ_API_KEY
              </code>
              , or{" "}
              <code className="font-mono px-1.5 py-0.5 rounded bg-amber-500/15">
                OPENAI_API_KEY
              </code>{" "}
              to unlock live 1-on-1 AI conversations. Pronunciation Lab, Sentence Upgrades, and Daily Vocabulary voice practice already work right now!
            </div>
          </div>
          <button
            type="button"
            onClick={openAISetup}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-amber-500 text-slate-950 hover:bg-amber-400 shrink-0 cursor-pointer"
          >
            Configure API Key
          </button>
        </div>
      )}

      {/* ================================================================= */}
      {/* HERO INTERACTIVE AI VOICE ASSISTANT INTERFACE                     */}
      {/* ================================================================= */}
      <section className="relative rounded-3xl overflow-hidden border border-slate-200/80 dark:border-slate-800/90 bg-white/85 dark:bg-slate-900/75 backdrop-blur-2xl shadow-xl p-6 sm:p-8">
        <div className="pointer-events-none absolute -top-28 right-10 w-80 h-80 rounded-full bg-indigo-500/15 blur-[100px]" />
        <div className="pointer-events-none absolute -bottom-28 left-10 w-80 h-80 rounded-full bg-violet-500/15 blur-[100px]" />

        <div className="relative z-10 grid lg:grid-cols-12 gap-8 items-center">
          {/* Left Topic & Live Transcription Panel */}
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 border border-indigo-500/20">
                <Sparkles className="w-3.5 h-3.5" /> Today&apos;s Daily AI Meeting
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                <Clock className="w-3.5 h-3.5 text-indigo-500" />
                {formatTimer(elapsedSec)} / {profile?.dailyGoalMinutes || 15}:00
              </span>
              {data.completedDailyMeetingToday && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Practiced Today
                </span>
              )}
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                {todayTopic.title}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                {todayTopic.subtitle}
              </p>
            </div>

            {/* Live Conversation Transcription Box */}
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/90 dark:bg-slate-950/75 border border-slate-200/80 dark:border-slate-800/80 space-y-3 min-h-[136px]">
              <div className="flex items-start gap-2.5">
                <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 shrink-0 mt-0.5">
                  AI Coach
                </span>
                <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                  {latestAssistantMsg
                    ? latestAssistantMsg.content
                    : todayTopic.starterQuestion}
                </p>
              </div>

              {(isListening || liveTranscript || latestUserMsg) && (
                <div className="pt-2.5 border-t border-slate-200/70 dark:border-slate-800/70 flex items-start gap-2.5">
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5">
                    You
                  </span>
                  <p className="text-sm text-slate-700 dark:text-slate-300 italic">
                    {isListening
                      ? liveTranscript || "Listening... speak naturally!"
                      : latestUserMsg?.content}
                  </p>
                </div>
              )}

              {profile?.correctionMode === "instant" && latestCorrection && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs space-y-1">
                  <div className="font-semibold text-amber-700 dark:text-amber-300">
                    Gentle Upgrade ({latestCorrection.category}):
                  </div>
                  <div className="text-emerald-700 dark:text-emerald-400 font-medium">
                    &ldquo;{latestCorrection.naturalAlternative || latestCorrection.corrected}&rdquo;
                  </div>
                  <div className="text-slate-600 dark:text-slate-400">
                    {latestCorrection.explanation}
                  </div>
                </div>
              )}
            </div>

            {(micError || consoleError) && (
              <p className="text-xs text-rose-500 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3.5 py-2">
                {micError || consoleError}
              </p>
            )}

            {/* Interactive Controls Row */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleToggleMic}
                className={`inline-flex items-center gap-2.5 px-5 py-3 rounded-2xl text-sm font-semibold text-white shadow-lg transition-all cursor-pointer ${
                  isListening
                    ? "bg-emerald-600 hover:bg-emerald-500 shadow-emerald-500/25"
                    : "bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 shadow-indigo-500/25"
                }`}
              >
                {isListening ? (
                  <>
                    <MicOff className="w-4 h-4" /> Finish Speaking Turn
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" />{" "}
                    {activeSession ? "Tap to Speak" : "Start Quick Voice Session"}
                  </>
                )}
              </button>

              {activeSession && (
                <button
                  type="button"
                  onClick={handleEndConversation}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl text-sm font-semibold bg-rose-500/12 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 border border-rose-500/25 transition-colors cursor-pointer"
                >
                  <PhoneOff className="w-4 h-4" /> End Conversation & View Report
                </button>
              )}

              <Link
                href="/speaking-room"
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-2xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Full Studio Mode <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Right Animated Voice Waveform & AI Orb */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center py-4 px-4 rounded-3xl bg-slate-100/60 dark:bg-slate-950/50 border border-slate-200/60 dark:border-slate-800/60">
            <VoiceOrbWaveform
              state={orbState}
              levels={isListening ? audioLevels : isSpeaking ? ttsLevels : audioLevels}
              onOrbClick={handleToggleMic}
            />
            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {todayTopic.suggestedVocab.map((word) => (
                <span
                  key={word}
                  className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800"
                >
                  Try using: <strong>{word}</strong>
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* PERSONAL PROGRESS METRIC CARDS (100% REAL MEASURED ANALYTICS)     */}
      {/* ================================================================= */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <MetricCard
          label="Daily Streak"
          value={`${metrics.dailyStreak}d`}
          sub={`Best: ${metrics.longestStreak} days`}
          icon={<Flame className="w-4 h-4 text-amber-500" />}
        />
        <MetricCard
          label="Speaking Time"
          value={`${metrics.totalSpeakingMinutes}m`}
          sub={`${metrics.totalSessions} session(s)`}
          icon={<Clock className="w-4 h-4 text-indigo-500" />}
        />
        <MetricCard
          label="Vocab Mastered"
          value={`${metrics.vocabularyLearned}`}
          sub={`${todayVocab.length} words today`}
          icon={<BookOpen className="w-4 h-4 text-violet-500" />}
        />
        <MetricCard
          label="Grammar Accuracy"
          value={
            metrics.grammarAccuracy !== null ? `${metrics.grammarAccuracy}%` : "—"
          }
          sub={
            metrics.grammarAccuracy !== null
              ? "Measured from turns"
              : "Complete 1 chat to measure"
          }
          icon={<CheckCircle2 className="w-4 h-4 text-emerald-500" />}
        />
        <MetricCard
          label="Pronunciation"
          value={
            metrics.pronunciationScore !== null
              ? `${metrics.pronunciationScore}%`
              : "—"
          }
          sub={
            metrics.pronunciationScore !== null
              ? `${metrics.totalVoiceTurns} voice turns`
              : "Speak on mic to measure"
          }
          icon={<Volume2 className="w-4 h-4 text-cyan-500" />}
        />
        <MetricCard
          label="Fluency & Poise"
          value={metrics.fluencyScore !== null ? `${metrics.fluencyScore}%` : "—"}
          sub={
            metrics.avgWpm !== null
              ? `Avg pace: ${metrics.avgWpm} WPM`
              : "Voice pace unmeasured"
          }
          icon={<TrendingUp className="w-4 h-4 text-fuchsia-500" />}
        />
      </section>

      {/* ================================================================= */}
      {/* WEEKLY IMPROVEMENT GRAPH & FOCUS AREAS                            */}
      {/* ================================================================= */}
      <section className="grid lg:grid-cols-12 gap-6">
        {/* Weekly Speaking Graph */}
        <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-base font-bold">Weekly Speaking Consistency</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real minutes spoken & pronunciation clarity over the last 7 days
              </p>
            </div>
            <Link
              href="/progress"
              className="text-xs font-semibold text-indigo-500 hover:underline flex items-center gap-1"
            >
              Full Analytics <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-7 gap-3 items-end h-44 pt-4">
            {weeklyActivity.map((day) => {
              const heightPct = Math.max(
                6,
                Math.min(100, Math.round((day.minutes / maxWeekMins) * 100))
              );
              return (
                <div
                  key={day.date}
                  className="flex flex-col items-center justify-end h-full group"
                >
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mb-1.5">
                    {day.minutes > 0 ? `${day.minutes}m` : "0m"}
                  </span>
                  <div className="w-full max-w-[38px] h-28 bg-slate-100 dark:bg-slate-800/70 rounded-xl flex items-end overflow-hidden p-0.5">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-lg transition-all duration-500 ${
                        day.minutes > 0
                          ? "bg-gradient-to-t from-indigo-600 to-violet-400"
                          : "bg-slate-300/50 dark:bg-slate-700/40"
                      }`}
                    />
                  </div>
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-2">
                    {day.dayLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Areas That Need Improvement */}
        <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold">Focus Areas for Growth</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Detected from your real conversations & lab drills
                </p>
              </div>
              <Award className="w-5 h-5 text-indigo-500" />
            </div>

            {improvementAreas.length === 0 ? (
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                No recurring grammar or pronunciation patterns flagged yet! Complete a voice session or a Pronunciation Lab drill to unlock tailored focus areas here.
              </div>
            ) : (
              <div className="space-y-3">
                {improvementAreas.slice(0, 4).map((area, idx) => (
                  <Link
                    key={idx}
                    href={area.actionHref}
                    className="block p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-950/60 dark:hover:bg-slate-950 border border-slate-200/70 dark:border-slate-800 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {area.title}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 font-medium">
                        {area.occurrences}x noted
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
                      {area.tip}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 pt-4 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-500">Want targeted sound practice?</span>
            <Link
              href="/pronunciation-lab"
              className="font-semibold text-indigo-500 hover:underline"
            >
              Open Pronunciation Lab →
            </Link>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* DAILY VOCABULARY & SPEAK BETTER TODAY PREVIEWS                    */}
      {/* ================================================================= */}
      <section className="grid lg:grid-cols-2 gap-6">
        {/* Daily Vocabulary Preview */}
        <div className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold">Today&apos;s Vocabulary Builder</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Practical words & phrases people actually use every day
              </p>
            </div>
            <Link
              href="/vocabulary"
              className="text-xs font-semibold text-indigo-500 hover:underline flex items-center gap-1"
            >
              Practice All ({todayVocab.length}) <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            {todayVocab.slice(0, 3).map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 flex items-start justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm">{item.word}</span>
                    <span className="text-xs font-mono text-slate-400">
                      {item.phonetic}
                    </span>
                    {item.practiced && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    {item.meaning}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    speak(`${item.word}. ${item.exampleSentence}`, {
                      preferBrowserImmediate: true,
                    })
                  }
                  className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-indigo-500 hover:bg-indigo-50 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                  title="Listen to pronunciation"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Speak Better Today Preview */}
        <div className="rounded-3xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold">Speak Better Today</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Upgrade ordinary textbook phrases into natural fluent English
              </p>
            </div>
            <Link
              href="/sentence-upgrades"
              className="text-xs font-semibold text-indigo-500 hover:underline flex items-center gap-1"
            >
              Practice All ({todayUpgrades.length}) <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            {todayUpgrades.slice(0, 3).map((u) => (
              <div
                key={u.id}
                className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs text-slate-400 line-through truncate">
                    {u.basicSentence}
                  </div>
                  <div className="text-sm font-semibold text-indigo-600 dark:text-indigo-300 mt-0.5">
                    {u.naturalSentence}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    speak(u.naturalSentence, { preferBrowserImmediate: true })
                  }
                  className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-indigo-500 hover:bg-indigo-50 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                  title="Hear natural rhythm"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function MetricCard({
  label,
  value,
  sub,
  icon,
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 p-4 flex flex-col justify-between shadow-2xs">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {label}
        </span>
        {icon}
      </div>
      <div className="mt-3">
        <div className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          {value}
        </div>
        <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 truncate">
          {sub}
        </div>
      </div>
    </div>
  );
}
