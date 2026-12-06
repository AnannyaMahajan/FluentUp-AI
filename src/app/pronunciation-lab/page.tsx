"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Globe2,
  Mic,
  MicOff,
  RefreshCw,
  TrendingUp,
  Volume2,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { VoiceOrbWaveform } from "@/components/VoiceOrbWaveform";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import { useVoiceEngine } from "@/hooks/useVoiceEngine";
import { ACCENT_PROFILES, PronunciationDrillItem } from "@/lib/curriculum-data";
import {
  AccentTarget,
  PronunciationAnalysis,
  PronunciationAttempt,
} from "@/types";

const ACCENT_OPTIONS: AccentTarget[] = [
  "Neutral / International English",
  "American English",
  "British English",
  "Indian English",
];

export default function PronunciationLabPage() {
  const { profile, refreshAuth } = useApp();
  const [selectedAccent, setSelectedAccent] = useState<AccentTarget>(
    profile?.targetAccent || "Neutral / International English"
  );
  const [drills, setDrills] = useState<PronunciationDrillItem[]>([]);
  const [selectedDrillId, setSelectedDrillId] = useState<string>("");
  const [customMode, setCustomMode] = useState(false);
  const [customSentence, setCustomSentence] = useState(
    "I'd love to walk you through the main highlights of our project today."
  );

  const [latestAnalysis, setLatestAnalysis] =
    useState<PronunciationAnalysis | null>(null);
  const [drillHistory, setDrillHistory] = useState<PronunciationAttempt[]>([]);
  const [analyzing, setAnalyzing] = useState(false);

  const { isSpeaking, ttsLevels, speak, stopSpeaking } = useSpeechSynthesis(
    selectedAccent,
    profile?.preferredVoiceURI || ""
  );

  useEffect(() => {
    if (profile?.targetAccent) {
      setSelectedAccent(profile.targetAccent);
    }
  }, [profile?.targetAccent]);

  const loadLabData = useCallback(async (drillId?: string) => {
    const query = drillId ? `?drillId=${encodeURIComponent(drillId)}` : "";
    const res = await fetch(`/api/pronunciation${query}`);
    if (res.ok) {
      const data = await res.json();
      setDrills(data.drills || []);
      if (!drillId && data.drills?.length > 0) {
        setSelectedDrillId(data.drills[0].id);
      }
      if (drillId) {
        setDrillHistory(data.attempts || []);
      }
    }
  }, []);

  useEffect(() => {
    loadLabData();
  }, [loadLabData]);

  useEffect(() => {
    const activeId = customMode ? "custom-practice" : selectedDrillId;
    if (activeId) {
      loadLabData(activeId);
    }
  }, [customMode, loadLabData, selectedDrillId]);

  const currentDrill = drills.find((d) => d.id === selectedDrillId) || drills[0];
  const targetSentence = customMode
    ? customSentence
    : currentDrill?.sentence || "";
  const activeDrillKey = customMode
    ? "custom-practice"
    : currentDrill?.id || "drill";

  const targetRef = useRef({ key: activeDrillKey, text: targetSentence, accent: selectedAccent });
  targetRef.current = { key: activeDrillKey, text: targetSentence, accent: selectedAccent };

  const {
    isListening,
    liveTranscript,
    audioLevels,
    error: micError,
    startListening,
    stopListening,
    resetTranscript,
  } = useVoiceEngine({
    accent: selectedAccent,
    autoSubmitSilenceMs: 2100,
    onFinalUtterance: async (transcript, telemetry) => {
      if (!transcript.trim() || !targetRef.current.text.trim()) return;
      setAnalyzing(true);
      resetTranscript();
      try {
        const res = await fetch("/api/pronunciation", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            drillId: targetRef.current.key,
            targetText: targetRef.current.text,
            spokenTranscript: transcript,
            accentTarget: targetRef.current.accent,
            telemetry,
          }),
        });
        if (res.ok) {
          const json = await res.json();
          setLatestAnalysis(json.analysis);
          setDrillHistory(json.historyForDrill || []);
          refreshAuth();
        }
      } finally {
        setAnalyzing(false);
      }
    },
  });

  const handleRecordToggle = async () => {
    stopSpeaking();
    if (isListening) {
      stopListening(true);
    } else {
      await startListening();
    }
  };

  const handleAccentChange = async (acc: AccentTarget) => {
    setSelectedAccent(acc);
    await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetAccent: acc }),
    });
    await refreshAuth();
  };

  const accentInfo = ACCENT_PROFILES[selectedAccent];

  // Improvement calculation across attempts for this drill
  const firstAttempt = drillHistory[0];
  const latestAttempt = drillHistory[drillHistory.length - 1];
  const improvementDelta =
    drillHistory.length >= 2 && firstAttempt && latestAttempt
      ? Math.round(latestAttempt.clarityScore - firstAttempt.clarityScore)
      : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          Accent & Pronunciation Lab
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Analyze spoken clarity, tricky phonemes, syllable stress, unnatural pauses, and track improvement across repeated attempts.
        </p>
      </div>

      {/* Accent Focus Selector */}
      <div className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-500">
          <Globe2 className="w-4 h-4" /> Choose Your Accent & Clarity Goal
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {ACCENT_OPTIONS.map((acc) => (
            <button
              key={acc}
              type="button"
              onClick={() => handleAccentChange(acc)}
              className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                selectedAccent === acc
                  ? "border-indigo-500 bg-indigo-500/12 dark:bg-indigo-500/15"
                  : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
              }`}
            >
              <div className="text-sm font-bold">{acc}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {ACCENT_PROFILES[acc].badge}
              </div>
            </button>
          ))}
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 text-xs space-y-2">
          <p className="text-slate-700 dark:text-slate-200 font-medium">
            {accentInfo.philosophy}
          </p>
          <div className="flex flex-wrap gap-2">
            {accentInfo.keyFocusAreas.map((area, idx) => (
              <span
                key={idx}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
              >
                • {area}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Main Lab Grid */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Drill Picker */}
        <div className="lg:col-span-4 rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Practice Drills</h2>
            <button
              type="button"
              onClick={() => {
                setCustomMode((c) => !c);
                setLatestAnalysis(null);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                customMode
                  ? "bg-indigo-600 text-white"
                  : "bg-indigo-500/10 text-indigo-600 dark:text-indigo-300"
              }`}
            >
              {customMode ? "Using Custom Text" : "+ Custom Text"}
            </button>
          </div>

          <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
            {drills.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  setCustomMode(false);
                  setSelectedDrillId(d.id);
                  setLatestAnalysis(null);
                }}
                className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                  !customMode && selectedDrillId === d.id
                    ? "border-indigo-500 bg-indigo-500/10"
                    : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-indigo-500">
                    {d.category}
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">
                    {d.focusSound}
                  </span>
                </div>
                <div className="text-sm font-bold mt-0.5">{d.title}</div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                  &ldquo;{d.sentence}&rdquo;
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Active Practice & Analysis Stage */}
        <div className="lg:col-span-8 space-y-6">
          <div className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6">
            {customMode ? (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Enter Any Sentence or Presentation Line to Practice
                </label>
                <textarea
                  rows={3}
                  value={customSentence}
                  onChange={(e) => setCustomSentence(e.target.value)}
                  className="w-full p-4 rounded-2xl text-base font-medium bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            ) : (
              currentDrill && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/12 text-indigo-600 dark:text-indigo-300">
                      Focus: {currentDrill.focusSound}
                    </span>
                    <span className="text-xs font-mono text-slate-400">
                      {currentDrill.ipa}
                    </span>
                  </div>
                  <p className="text-xl sm:text-2xl font-extrabold leading-relaxed text-slate-900 dark:text-white">
                    &ldquo;{currentDrill.sentence}&rdquo;
                  </p>
                  <div className="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/60 dark:border-indigo-800/50 text-xs text-slate-700 dark:text-slate-300">
                    <strong>{selectedAccent} Tip:</strong>{" "}
                    {currentDrill.soundTips[selectedAccent]}
                  </div>
                </div>
              )
            )}

            {/* Waveform + Model Audio + Record Controls */}
            <div className="flex flex-col items-center py-4 rounded-2xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/70 dark:border-slate-800">
              <VoiceOrbWaveform
                compact
                state={
                  isListening
                    ? "listening"
                    : analyzing
                    ? "thinking"
                    : isSpeaking
                    ? "speaking"
                    : "idle"
                }
                levels={isListening ? audioLevels : isSpeaking ? ttsLevels : audioLevels}
                onOrbClick={handleRecordToggle}
              />

              {isListening && (
                <p className="mt-3 text-xs italic text-emerald-600 dark:text-emerald-400 px-4 text-center">
                  {liveTranscript || "Read the sentence aloud naturally..."}
                </p>
              )}

              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    speak(targetSentence, {
                      accentOverride: selectedAccent,
                      rate: 0.94,
                      preferBrowserImmediate: true,
                    })
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500 text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4 text-indigo-500" /> Hear Model ({selectedAccent.split(" ")[0]})
                </button>

                <button
                  type="button"
                  onClick={() =>
                    speak(targetSentence, {
                      accentOverride: selectedAccent,
                      rate: 0.76,
                      preferBrowserImmediate: true,
                    })
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500 text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Slow 0.75x
                </button>

                <button
                  type="button"
                  onClick={handleRecordToggle}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-white shadow-md cursor-pointer ${
                    isListening
                      ? "bg-emerald-600 hover:bg-emerald-500"
                      : "bg-gradient-to-r from-indigo-600 to-violet-600 hover:opacity-95"
                  }`}
                >
                  {isListening ? (
                    <>
                      <MicOff className="w-4 h-4" /> Stop & Analyze
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4" />{" "}
                      {drillHistory.length > 0 ? "Repeat Attempt" : "Speak Sentence"}
                    </>
                  )}
                </button>
              </div>
            </div>

            {micError && (
              <p className="text-xs text-rose-500">{micError}</p>
            )}

            {/* Detailed Analysis Output */}
            {latestAnalysis && (
              <div className="space-y-5 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                    <div className="text-xs text-slate-500">Clarity Score</div>
                    <div className="text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
                      {latestAnalysis.clarityScore ?? 0}%
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                    <div className="text-xs text-slate-500">Word Match</div>
                    <div className="text-2xl font-extrabold">
                      {latestAnalysis.targetMatchScore ?? 0}%
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                    <div className="text-xs text-slate-500">Speaking Pace</div>
                    <div className="text-2xl font-extrabold">
                      {latestAnalysis.wpm ? `${latestAnalysis.wpm} WPM` : "—"}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800">
                    <div className="text-xs text-slate-500">Pauses / Fillers</div>
                    <div className="text-2xl font-extrabold">
                      {latestAnalysis.pauseCount} / {latestAnalysis.fillerWords.length}
                    </div>
                  </div>
                </div>

                {/* Word-by-word clickable phonetic breakdown */}
                {latestAnalysis.wordComparison && (
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                      Word-by-Word Clarity Map (Click any word to hear it)
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {latestAnalysis.wordComparison.map((tok, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            speak(tok.targetWord, {
                              accentOverride: selectedAccent,
                              preferBrowserImmediate: true,
                            })
                          }
                          className={`px-3 py-1.5 rounded-xl text-sm font-semibold border transition-transform hover:scale-105 cursor-pointer ${
                            tok.status === "matched"
                              ? "bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                              : tok.status === "close"
                              ? "bg-amber-500/12 border-amber-500/30 text-amber-700 dark:text-amber-300"
                              : "bg-rose-500/12 border-rose-500/30 text-rose-600 dark:text-rose-300"
                          }`}
                        >
                          {tok.targetWord}
                          {tok.spokenWord &&
                            tok.status !== "matched" &&
                            ` (heard: ${tok.spokenWord})`}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Difficult Sounds Guidance */}
                {latestAnalysis.difficultSounds.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                      Targeted Sound Coaching
                    </div>
                    {latestAnalysis.difficultSounds.map((s, i) => (
                      <div
                        key={i}
                        className="p-3.5 rounded-2xl bg-amber-500/8 border border-amber-500/20 text-xs space-y-1"
                      >
                        <div className="font-bold text-slate-900 dark:text-white">
                          {s.sound} ({s.ipa}) — Words: {s.words.join(", ")}
                        </div>
                        <p className="text-slate-600 dark:text-slate-300">
                          {s.guidance}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="p-3.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-xs text-indigo-700 dark:text-indigo-200 flex items-center justify-between gap-3">
                  <span>{latestAnalysis.encouragement}</span>
                  <button
                    type="button"
                    onClick={handleRecordToggle}
                    className="inline-flex items-center gap-1 font-bold underline shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Try Again
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Attempt Comparison History for Current Drill */}
          {drillHistory.length > 0 && (
            <div className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-emerald-500" /> Repeated Attempts Comparison
                  </h3>
                  <p className="text-xs text-slate-500">
                    Track how each repetition sharpens your clarity
                  </p>
                </div>
                {improvementDelta !== null && (
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold ${
                      improvementDelta >= 0
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                    }`}
                  >
                    {improvementDelta >= 0
                      ? `+${improvementDelta}% since Attempt #1`
                      : `${improvementDelta}% vs Attempt #1`}
                  </span>
                )}
              </div>

              <div className="space-y-2.5">
                {drillHistory.slice(-5).map((att) => (
                  <div
                    key={att.id}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-4 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-indigo-500 mr-2">
                        Attempt #{att.attemptNumber}
                      </span>
                      <span className="text-slate-600 dark:text-slate-300 truncate">
                        &ldquo;{att.spokenTranscript}&rdquo;
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      {att.wpm && (
                        <span className="text-slate-400 font-mono">
                          {att.wpm} WPM
                        </span>
                      )}
                      <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                        {att.clarityScore}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
