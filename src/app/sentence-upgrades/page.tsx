"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Mic,
  MicOff,
  Sparkles,
  Volume2,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import { useVoiceEngine } from "@/hooks/useVoiceEngine";
import { PronunciationAnalysis, SentenceUpgradeItem } from "@/types";

export default function SentenceUpgradesPage() {
  const { profile, refreshAuth } = useApp();
  const accent = profile?.targetAccent || "Neutral / International English";
  const { speak, stopSpeaking } = useSpeechSynthesis(
    accent,
    profile?.preferredVoiceURI || ""
  );

  const [items, setItems] = useState<SentenceUpgradeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [results, setResults] = useState<Record<string, PronunciationAnalysis>>({});

  const activeItemRef = useRef<SentenceUpgradeItem | null>(null);

  const loadUpgrades = useCallback(async () => {
    try {
      const res = await fetch("/api/upgrades");
      if (res.ok) {
        const json = await res.json();
        setItems(json.items || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUpgrades();
  }, [loadUpgrades]);

  const {
    isListening,
    liveTranscript,
    error: micError,
    startListening,
    stopListening,
    resetTranscript,
  } = useVoiceEngine({
    accent,
    autoSubmitSilenceMs: 2000,
    onFinalUtterance: async (transcript, telemetry) => {
      const current = activeItemRef.current;
      if (!current || !transcript.trim()) return;
      setActiveId(null);
      resetTranscript();

      const res = await fetch("/api/upgrades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          upgradeId: current.id,
          targetSentence: current.naturalSentence,
          transcript,
          telemetry,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.analysis) {
          setResults((prev) => ({ ...prev, [current.id]: data.analysis }));
        }
        await loadUpgrades();
        await refreshAuth();
      }
    },
  });

  const handlePractice = async (item: SentenceUpgradeItem) => {
    stopSpeaking();
    if (isListening && activeId === item.id) {
      stopListening(true);
      return;
    }
    activeItemRef.current = item;
    setActiveId(item.id);
    await startListening();
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 mb-2">
          <Sparkles className="w-3.5 h-3.5" /> Speak Better Today
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          Daily Sentence Upgrades
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Swap textbook or direct-translated sentences for warm, natural expressions native and fluent speakers use every day.
        </p>
      </div>

      {micError && (
        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-500">
          {micError}
        </div>
      )}

      {loading ? (
        <div className="space-y-4 animate-pulse">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-40 rounded-3xl bg-slate-200/60 dark:bg-slate-900/60"
            />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const isRecordingThis = isListening && activeId === item.id;
            const analysis = results[item.id];
            return (
              <div
                key={item.id}
                className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200/80 dark:border-slate-800/80 p-6 space-y-4 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {item.contextTag}
                  </span>
                  <div className="flex items-center gap-2">
                    {item.practiced && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-4 h-4" />
                        Best Score: {item.bestAccuracy ?? 100}%
                      </span>
                    )}
                  </div>
                </div>

                {/* Comparison Grid */}
                <div className="grid md:grid-cols-11 gap-4 items-center">
                  <div className="md:col-span-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                      Basic / Textbook English
                    </span>
                    <p className="text-base font-medium text-slate-500 dark:text-slate-400">
                      &ldquo;{item.basicSentence}&rdquo;
                    </p>
                  </div>

                  <div className="hidden md:flex md:col-span-1 justify-center">
                    <ArrowRight className="w-5 h-5 text-indigo-500" />
                  </div>

                  <div className="md:col-span-6 p-4 rounded-2xl bg-gradient-to-r from-indigo-500/10 to-violet-500/10 border border-indigo-500/25">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
                        More Natural Fluent English
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          speak(item.naturalSentence, {
                            preferBrowserImmediate: true,
                          })
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-300 hover:underline cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" /> Listen
                      </button>
                    </div>
                    <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                      &ldquo;{item.naturalSentence}&rdquo;
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                      Also natural: <em>&ldquo;{item.alternativeSentence}&rdquo;</em>
                    </p>
                  </div>
                </div>

                {/* Explanation + Practice Button */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    <strong>Why it works:</strong> {item.whyItWorks}
                  </p>

                  <button
                    type="button"
                    onClick={() => handlePractice(item)}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white shrink-0 shadow-md cursor-pointer ${
                      isRecordingThis
                        ? "bg-emerald-600 hover:bg-emerald-500"
                        : "bg-indigo-600 hover:bg-indigo-500"
                    }`}
                  >
                    {isRecordingThis ? (
                      <>
                        <MicOff className="w-4 h-4" /> Finish Speaking
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4" /> Practice Speaking Aloud
                      </>
                    )}
                  </button>
                </div>

                {isRecordingThis && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-700 dark:text-emerald-300">
                    {liveTranscript || `Say aloud: "${item.naturalSentence}"`}
                  </div>
                )}

                {analysis && analysis.wordComparison && (
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold">
                        Pronunciation & Clarity: {analysis.clarityScore}%
                      </span>
                      {analysis.wpm && (
                        <span className="text-slate-500">{analysis.wpm} WPM</span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {analysis.wordComparison.map((tok, i) => (
                        <span
                          key={i}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                            tok.status === "matched"
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : tok.status === "close"
                              ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                              : "bg-rose-500/15 text-rose-600 dark:text-rose-300"
                          }`}
                        >
                          {tok.targetWord}
                        </span>
                      ))}
                    </div>
                    <p className="text-xs text-slate-500">{analysis.encouragement}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
