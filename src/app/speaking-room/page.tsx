"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Headphones,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  RefreshCw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { VoiceOrbWaveform, VoiceOrbState } from "@/components/VoiceOrbWaveform";
import { useVoiceEngine } from "@/hooks/useVoiceEngine";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import { SessionReportModal } from "@/components/SessionReportModal";
import {
  DAILY_TOPICS,
  ROLEPLAY_SCENARIOS,
} from "@/lib/curriculum-data";
import {
  CorrectionMode,
  SessionMessage,
  SessionMode,
  SessionReport,
  SpeakingSession,
  VoiceTelemetryPayload,
} from "@/types";

export default function SpeakingRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="h-96 rounded-3xl bg-slate-200/60 dark:bg-slate-900/60 animate-pulse" />
      }
    >
      <SpeakingRoomContent />
    </Suspense>
  );
}

function SpeakingRoomContent() {
  const searchParams = useSearchParams();
  const initialMode = (searchParams.get("mode") as SessionMode) || "daily_meeting";
  const initialScenarioId = searchParams.get("scenario") || null;
  const initialTopicId = searchParams.get("topic") || null;

  const { profile, aiStatus, openAISetup, refreshAuth } = useApp();
  const accent = profile?.targetAccent || "Neutral / International English";

  const [selectedMode, setSelectedMode] = useState<SessionMode>(
    initialScenarioId ? "roleplay" : initialMode
  );
  const [selectedTopicId, setSelectedTopicId] = useState<string>(
    initialTopicId || DAILY_TOPICS[0].id
  );
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(
    initialScenarioId || ROLEPLAY_SCENARIOS[0].id
  );
  const [customTopic, setCustomTopic] = useState("");

  const [session, setSession] = useState<SpeakingSession | null>(null);
  const [messages, setMessages] = useState<SessionMessage[]>([]);
  const [isThinking, setIsThinking] = useState(false);
  const [handsFree, setHandsFree] = useState(true);
  const [autoSpeakAI, setAutoSpeakAI] = useState(true);
  const [correctionMode, setCorrectionMode] = useState<CorrectionMode>(
    profile?.correctionMode || "instant"
  );
  const [textDraft, setTextDraft] = useState("");
  const [elapsedSec, setElapsedSec] = useState(0);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [completedReport, setCompletedReport] = useState<SessionReport | null>(null);

  // Repeat-corrected-sentence inline practice state
  const [practiceTarget, setPracticeTarget] = useState<string | null>(null);
  const [practiceResult, setPracticeResult] = useState<{
    target: string;
    spoken: string;
    score: number;
  } | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const sessionRef = useRef<SpeakingSession | null>(null);
  sessionRef.current = session;
  const messagesRef = useRef<SessionMessage[]>([]);
  messagesRef.current = messages;
  const practiceTargetRef = useRef<string | null>(null);
  practiceTargetRef.current = practiceTarget;
  const handsFreeRef = useRef<boolean>(handsFree);
  handsFreeRef.current = handsFree;
  const startListeningRef = useRef<(() => Promise<void>) | null>(null);

  const { isSpeaking, ttsLevels, speak, stopSpeaking } = useSpeechSynthesis(
    accent,
    profile?.preferredVoiceURI || ""
  );

  useEffect(() => {
    if (profile?.correctionMode) {
      setCorrectionMode(profile.correctionMode);
    }
  }, [profile?.correctionMode]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isThinking]);

  // Live session timer
  useEffect(() => {
    if (!session || session.status !== "active") return;
    const t = setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(t);
  }, [session]);

  const handleToggleCorrectionMode = async (nextMode: CorrectionMode) => {
    setCorrectionMode(nextMode);
    await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ correctionMode: nextMode }),
    });
    await refreshAuth();
  };

  const dispatchTurn = useCallback(
    async (
      content: string,
      inputMode: "voice" | "text",
      telemetry?: VoiceTelemetryPayload
    ) => {
      const currentSession = sessionRef.current;
      if (!currentSession || !content.trim()) return;

      setIsThinking(true);
      setRoomError(null);
      try {
        const res = await fetch(`/api/sessions/${currentSession.id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "turn",
            content: content.trim(),
            inputMode,
            telemetry,
            elapsedSeconds: elapsedSec + 2,
            topic: currentSession.topic,
            mode: currentSession.mode,
            scenarioId: currentSession.scenarioId,
            clientHistory: messagesRef.current
              .slice(-8)
              .map((m) => ({ role: m.role, content: m.content })),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          if (data.code === "MISSING_AI_API_KEY") {
            openAISetup();
          }
          setRoomError(data.error || "Failed to send message.");
          return;
        }

        setMessages((prev) => [...prev, data.userMsg, data.assistantMsg]);
        setSession(data.session);
        refreshAuth();

        if (autoSpeakAI && data.assistantMsg?.content) {
          speak(data.assistantMsg.content, {
            ttsText: data.assistantMsg.ttsScript,
            onEnd: () => {
              if (
                inputMode === "voice" &&
                handsFreeRef.current &&
                sessionRef.current?.status === "active"
              ) {
                startListeningRef.current?.();
              }
            },
          });
        }
      } catch {
        setRoomError("Connection error while talking to AI coach.");
      } finally {
        setIsThinking(false);
      }
    },
    [autoSpeakAI, elapsedSec, openAISetup, refreshAuth, speak]
  );

  const {
    isListening,
    liveTranscript,
    audioLevels,
    error: micError,
    startListening,
    stopListening,
    resetTranscript,
  } = useVoiceEngine({
    accent,
    autoSubmitSilenceMs: handsFree ? 3200 : null,
    onFinalUtterance: async (transcript, telemetry) => {
      if (!transcript.trim()) return;

      // Check if user is repeating a corrected sentence!
      if (practiceTargetRef.current) {
        const target = practiceTargetRef.current;
        setPracticeTarget(null);
        const res = await fetch("/api/pronunciation", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            drillId: "chat-repeat",
            targetText: target,
            spokenTranscript: transcript,
            accentTarget: accent,
            telemetry,
          }),
        });
        if (res.ok) {
          const json = await res.json();
          setPracticeResult({
            target,
            spoken: transcript,
            score: json.analysis?.clarityScore ?? 85,
          });
        }
        resetTranscript();
        return;
      }

      resetTranscript();
      await dispatchTurn(transcript, "voice", telemetry);
    },
  });

  startListeningRef.current = startListening;

  const startNewSession = useCallback(
    async (
      modeOverride?: SessionMode,
      scenarioOverride?: string | null,
      topicOverride?: string | null
    ) => {
      setRoomError(null);
      const useMode = modeOverride || selectedMode;
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: useMode,
          scenarioId:
            useMode === "roleplay"
              ? scenarioOverride || selectedScenarioId
              : null,
          topicId:
            useMode === "daily_meeting"
              ? topicOverride || selectedTopicId
              : null,
          customTopic: useMode === "free_talk" ? customTopic : undefined,
        }),
      });
      if (res.ok) {
        const created = await res.json();
        setSession(created.session);
        setMessages(created.messages || []);
        setElapsedSec(0);
        setPracticeResult(null);
        const greeting = created.messages?.[0]?.content;
        if (autoSpeakAI && greeting) {
          speak(greeting, {
            onEnd: () => {
              if (handsFreeRef.current && sessionRef.current?.status === "active") {
                startListeningRef.current?.();
              }
            },
          });
        }
      }
    },
    [
      autoSpeakAI,
      customTopic,
      selectedMode,
      selectedScenarioId,
      selectedTopicId,
      speak,
    ]
  );

  // Auto-launch if navigated from Roleplay page with ?scenario=...
  const autoLaunchedRef = useRef(false);
  useEffect(() => {
    if (initialScenarioId && !autoLaunchedRef.current) {
      autoLaunchedRef.current = true;
      startNewSession("roleplay", initialScenarioId, null);
    }
  }, [initialScenarioId, startNewSession]);

  const handleMicButton = async () => {
    if (aiStatus && !aiStatus.configured && !practiceTarget) {
      openAISetup();
      return;
    }
    if (isSpeaking) {
      stopSpeaking();
    }
    if (isListening) {
      stopListening(true);
    } else {
      await startListening();
    }
  };

  const handleTextSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textDraft.trim()) return;
    if (aiStatus && !aiStatus.configured) {
      openAISetup();
      return;
    }
    const msg = textDraft;
    setTextDraft("");
    await dispatchTurn(msg, "text");
  };

  const handleEndSession = async () => {
    stopSpeaking();
    if (isListening) stopListening(false);
    if (!session) return;

    setIsThinking(true);
    try {
      const res = await fetch(`/api/sessions/${session.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "end",
          durationSeconds: elapsedSec,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setCompletedReport(data.report);
        setSession(null);
        refreshAuth();
      }
    } finally {
      setIsThinking(false);
    }
  };

  const handleRepeatSentencePractice = async (sentence: string) => {
    stopSpeaking();
    setPracticeResult(null);
    setPracticeTarget(sentence);
    await startListening();
  };

  const orbState: VoiceOrbState = isListening
    ? "listening"
    : isThinking
    ? "thinking"
    : isSpeaking
    ? "speaking"
    : "idle";

  const formatTimer = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(
      2,
      "0"
    )}`;

  const activeScenario =
    session?.scenarioId
      ? ROLEPLAY_SCENARIOS.find((s) => s.id === session.scenarioId)
      : null;

  return (
    <div className="space-y-6">
      <SessionReportModal
        report={completedReport}
        topic={session?.topic || "Speaking Session"}
        durationSeconds={elapsedSec}
        accent={accent}
        onClose={() => setCompletedReport(null)}
      />

      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            AI Speaking Room
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Daily 10–20 minute 1-on-1 speaking companion with live pronunciation & grammar coaching
          </p>
        </div>

        {/* Correction Timing Mode Switch */}
        <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 self-start">
          <button
            type="button"
            onClick={() => handleToggleCorrectionMode("instant")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              correctionMode === "instant"
                ? "bg-indigo-600 text-white"
                : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            Instant Corrections
          </button>
          <button
            type="button"
            onClick={() => handleToggleCorrectionMode("end_of_session")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              correctionMode === "end_of_session"
                ? "bg-indigo-600 text-white"
                : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            End-of-Session Feedback
          </button>
        </div>
      </div>

      {/* Session Launcher View (when no active session) */}
      {!session ? (
        <div className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6 shadow-lg">
          <div className="grid sm:grid-cols-3 gap-3">
            {[
              {
                id: "daily_meeting" as const,
                title: "Daily AI Meeting",
                desc: "Structured 10–20 min guided topic & feedback",
              },
              {
                id: "free_talk" as const,
                title: "Free Friendly Chat",
                desc: "Talk naturally about anything on your mind",
              },
              {
                id: "roleplay" as const,
                title: "Real-Life Roleplay",
                desc: "Interviews, presentations, travel & cafes",
              },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMode(m.id)}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                  selectedMode === m.id
                    ? "border-indigo-500 bg-indigo-500/10 dark:bg-indigo-500/15"
                    : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                }`}
              >
                <div className="font-bold text-sm">{m.title}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {m.desc}
                </div>
              </button>
            ))}
          </div>

          {selectedMode === "daily_meeting" && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                Choose Today&apos;s Discussion Topic
              </label>
              <div className="grid sm:grid-cols-2 gap-3 max-h-72 overflow-y-auto pr-1">
                {DAILY_TOPICS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTopicId(t.id)}
                    className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                      selectedTopicId === t.id
                        ? "border-indigo-500 bg-indigo-500/10"
                        : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                    }`}
                  >
                    <div className="text-xs font-semibold text-indigo-500">
                      {t.category}
                    </div>
                    <div className="text-sm font-bold mt-0.5">{t.title}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {t.subtitle}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {selectedMode === "free_talk" && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Optional Custom Topic (or leave blank for spontaneous catch-up)
              </label>
              <input
                type="text"
                value={customTopic}
                onChange={(e) => setCustomTopic(e.target.value)}
                placeholder="e.g., My upcoming hackathon pitch, a book I'm reading, weekend plans..."
                className="w-full px-4 py-3 rounded-2xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          )}

          {selectedMode === "roleplay" && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                Select Real-World Scenario
              </label>
              <div className="grid sm:grid-cols-2 gap-3 max-h-72 overflow-y-auto pr-1">
                {ROLEPLAY_SCENARIOS.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setSelectedScenarioId(sc.id)}
                    className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                      selectedScenarioId === sc.id
                        ? "border-indigo-500 bg-indigo-500/10"
                        : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold">{sc.title}</span>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">
                        {sc.difficulty}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      AI plays: {sc.aiRole}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <div className="text-xs text-slate-500 flex items-center gap-2">
              <Headphones className="w-4 h-4 text-indigo-500" />
              <span>Headphones recommended for crisp hands-free voice flow</span>
            </div>
            <button
              type="button"
              onClick={() => startNewSession()}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:opacity-95 shadow-lg shadow-indigo-500/25 cursor-pointer"
            >
              <Mic className="w-4 h-4" /> Start Live Speaking Session
            </button>
          </div>
        </div>
      ) : (
        /* =============================================================== */
        /* ACTIVE LIVE SPEAKING STUDIO                                     */
        /* =============================================================== */
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left Sticky Voice Orb & Session Controls */}
          <div className="lg:col-span-4 rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-6 space-y-5 lg:sticky lg:top-6">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-300">
                <Clock className="w-3.5 h-3.5" />
                {formatTimer(elapsedSec)}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (autoSpeakAI) stopSpeaking();
                    setAutoSpeakAI((v) => !v);
                  }}
                  title="Toggle AI Voice Output"
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  {autoSpeakAI ? (
                    <Volume2 className="w-4 h-4 text-indigo-500" />
                  ) : (
                    <VolumeX className="w-4 h-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setHandsFree((h) => !h)}
                  title="Auto-send after natural silence pause"
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border cursor-pointer ${
                    handsFree
                      ? "bg-emerald-500/12 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                      : "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500"
                  }`}
                >
                  <SlidersHorizontal className="w-3 h-3 inline mr-1" />
                  {handsFree ? "Auto-Send ON" : "Manual Stop"}
                </button>
              </div>
            </div>

            <div className="text-center">
              <div className="text-xs font-semibold uppercase tracking-wider text-indigo-500">
                {session.mode === "roleplay" ? "Live Roleplay" : "Daily Session"}
              </div>
              <h2 className="text-base font-bold mt-0.5">{session.topic}</h2>
            </div>

            <div className="py-3">
              <VoiceOrbWaveform
                state={orbState}
                levels={
                  isListening ? audioLevels : isSpeaking ? ttsLevels : audioLevels
                }
                onOrbClick={handleMicButton}
              />
            </div>

            {/* Repeat Sentence Practice Banner */}
            {practiceTarget && (
              <div className="p-3.5 rounded-2xl bg-indigo-500/12 border border-indigo-500/30 text-xs space-y-1">
                <div className="font-bold text-indigo-600 dark:text-indigo-300">
                  Now try repeating aloud:
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  &ldquo;{practiceTarget}&rdquo;
                </div>
              </div>
            )}

            {practiceResult && (
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-xs space-y-1">
                <div className="flex items-center justify-between font-bold text-emerald-600 dark:text-emerald-400">
                  <span>Repeat Check Complete!</span>
                  <span>{practiceResult.score}% Clarity</span>
                </div>
                <p className="text-slate-600 dark:text-slate-300">
                  Heard: &ldquo;{practiceResult.spoken}&rdquo;
                </p>
              </div>
            )}

            {/* Live Interim Transcript */}
            {isListening && (
              <div className="p-3 rounded-2xl bg-emerald-500/8 border border-emerald-500/25 text-xs text-slate-700 dark:text-slate-200 min-h-[54px]">
                <span className="font-semibold text-emerald-600 dark:text-emerald-400 block mb-0.5">
                  Live Transcription:
                </span>
                {liveTranscript || "Speak naturally into your microphone..."}
              </div>
            )}

            {(micError || roomError) && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-500">
                {micError || roomError}
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleMicButton}
                disabled={isThinking}
                className={`w-full py-3.5 px-4 rounded-2xl font-semibold text-sm text-white flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer disabled:opacity-50 ${
                  isListening
                    ? "bg-emerald-600 hover:bg-emerald-500 shadow-emerald-500/25"
                    : "bg-gradient-to-r from-indigo-600 to-violet-600 hover:opacity-95 shadow-indigo-500/25"
                }`}
              >
                {isListening ? (
                  <>
                    <MicOff className="w-4 h-4" /> Done Speaking — Send Turn
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" /> Tap to Speak
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleEndSession}
                className="w-full py-2.5 px-4 rounded-2xl text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/25 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <PhoneOff className="w-3.5 h-3.5" /> End Conversation & Generate Report
              </button>
            </div>

            {activeScenario && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                <div className="font-bold text-slate-700 dark:text-slate-200">
                  Mission Objectives:
                </div>
                {activeScenario.objectives.map((obj, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-1.5 text-slate-500 dark:text-slate-400"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-indigo-500 shrink-0 mt-0.5" />
                    <span>{obj}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right Conversation Stream & Coaching Cards */}
          <div className="lg:col-span-8 rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 flex flex-col h-[74vh] min-h-[540px] overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <MessageSquare className="w-4 h-4 text-indigo-500" />
                Live Conversation Transcript
              </div>
              <span className="text-xs text-slate-400">
                {session.turnCount} turn(s) · {session.totalWordsSpoken} words spoken
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[88%] sm:max-w-[80%] rounded-2xl px-4 py-3.5 text-sm leading-relaxed ${
                      msg.role === "user"
                        ? "bg-indigo-600 text-white rounded-br-xs"
                        : "bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-slate-100 rounded-bl-xs"
                    }`}
                  >
                    <p>{msg.content}</p>
                    <div className="mt-2 flex items-center justify-between gap-3 text-[11px] opacity-75">
                      <span>
                        {msg.role === "assistant"
                          ? "FluentUp AI"
                          : msg.inputMode === "voice"
                          ? "Spoken via Mic"
                          : "Typed"}
                      </span>
                      {msg.role === "assistant" && (
                        <button
                          type="button"
                          onClick={() =>
                            speak(msg.content, { ttsText: msg.ttsScript })
                          }
                          className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                        >
                          <Volume2 className="w-3 h-3" /> Replay
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Voice Pronunciation Telemetry Pill on User Turns */}
                  {msg.role === "user" && msg.pronunciation?.measured && (
                    <div className="mt-1.5 flex flex-wrap justify-end gap-1.5 max-w-[88%]">
                      {msg.pronunciation.clarityScore !== null && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-cyan-500/12 text-cyan-700 dark:text-cyan-300 border border-cyan-500/20">
                          Clarity: {msg.pronunciation.clarityScore}%
                        </span>
                      )}
                      {msg.pronunciation.wpm !== null && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {msg.pronunciation.wpm} WPM
                        </span>
                      )}
                      {msg.pronunciation.fillerWords.length > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/12 text-amber-700 dark:text-amber-300">
                          Fillers: {msg.pronunciation.fillerWords.join(", ")}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Smart 5-Point Grammar & Sentence Correction Card (Shown live when Instant Mode is active) */}
                  {msg.role === "user" &&
                    correctionMode === "instant" &&
                    msg.corrections &&
                    msg.corrections.length > 0 && (
                      <div className="mt-2.5 w-full max-w-[88%] space-y-2">
                        {msg.corrections.map((c, idx) => (
                          <div
                            key={idx}
                            className="p-4 rounded-2xl bg-amber-50/90 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/50 text-xs space-y-1.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                                <Sparkles className="w-3.5 h-3.5" /> {c.category} Coach
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    speak(c.naturalAlternative || c.corrected, {
                                      preferBrowserImmediate: true,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-semibold hover:underline cursor-pointer"
                                >
                                  <Volume2 className="w-3.5 h-3.5" /> Hear It
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleRepeatSentencePractice(
                                      c.naturalAlternative || c.corrected
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-500 cursor-pointer"
                                >
                                  <RefreshCw className="w-3 h-3" /> Repeat Aloud
                                </button>
                              </div>
                            </div>
                            <p className="text-slate-500">
                              <strong>What you said:</strong> &ldquo;{c.userSaid}&rdquo;
                            </p>
                            <p className="text-emerald-700 dark:text-emerald-400 font-semibold">
                              <strong>Corrected:</strong> &ldquo;{c.corrected}&rdquo;
                            </p>
                            <p className="text-slate-600 dark:text-slate-300">
                              <strong>Why:</strong> {c.explanation}
                            </p>
                            <p className="text-indigo-600 dark:text-indigo-300 font-medium">
                              <strong>More natural way:</strong> &ldquo;{c.naturalAlternative}&rdquo;
                            </p>
                            <p className="text-slate-500 dark:text-slate-400">
                              <strong>Extra example:</strong> &ldquo;{c.extraExample}&rdquo;
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                  {/* Vocabulary Suggestions on Assistant Turns */}
                  {msg.role === "assistant" &&
                    msg.vocabularySuggestions &&
                    msg.vocabularySuggestions.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2 max-w-[88%]">
                        {msg.vocabularySuggestions.map((v, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() =>
                              speak(`${v.word}. ${v.example}`, {
                                preferBrowserImmediate: true,
                              })
                            }
                            className="text-left px-3 py-2 rounded-xl bg-indigo-500/8 border border-indigo-500/20 text-xs hover:bg-indigo-500/15 transition-colors cursor-pointer"
                          >
                            <span className="font-bold text-indigo-600 dark:text-indigo-300">
                              Phrase tip: {v.word}
                            </span>{" "}
                            <span className="text-slate-500 dark:text-slate-400">
                              — {v.meaning}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              ))}

              {isThinking && (
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span className="w-2 h-2 rounded-full bg-indigo-500 animate-ping" />
                  FluentUp AI is listening & crafting a response...
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Optional Text Fallback Input Bar */}
            <form
              onSubmit={handleTextSend}
              className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center gap-2.5"
            >
              <input
                type="text"
                value={textDraft}
                onChange={(e) => setTextDraft(e.target.value)}
                placeholder="Prefer speaking via the microphone — or type a response here if you're in a quiet place..."
                className="flex-1 px-4 py-2.5 rounded-xl text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="submit"
                disabled={!textDraft.trim() || isThinking}
                className="p-2.5 rounded-xl bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-40 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
