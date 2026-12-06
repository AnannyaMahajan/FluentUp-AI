"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Mic,
  MicOff,
  Sparkles,
  Volume2,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import { useVoiceEngine } from "@/hooks/useVoiceEngine";
import { VocabularyItem } from "@/types";

export default function VocabularyPage() {
  const { profile, openAISetup, refreshAuth } = useApp();
  const accent = profile?.targetAccent || "Neutral / International English";
  const { speak, stopSpeaking } = useSpeechSynthesis(
    accent,
    profile?.preferredVoiceURI || ""
  );

  const [todayItems, setTodayItems] = useState<VocabularyItem[]>([]);
  const [allItems, setAllItems] = useState<VocabularyItem[]>([]);
  const [tab, setTab] = useState<"today" | "vault">("today");
  const [loading, setLoading] = useState(true);
  const [generatingMore, setGeneratingMore] = useState(false);

  const [activeChallengeId, setActiveChallengeId] = useState<string | null>(null);
  const [challengeFeedback, setChallengeFeedback] = useState<
    Record<string, { ok: boolean; message: string; clarity: number | null }>
  >({});

  const activeItemRef = useRef<VocabularyItem | null>(null);

  const loadVocab = useCallback(async () => {
    try {
      const res = await fetch("/api/vocabulary");
      if (res.ok) {
        const data = await res.json();
        setTodayItems(data.todayItems || []);
        setAllItems(data.allItems || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVocab();
  }, [loadVocab]);

  const {
    isListening,
    liveTranscript,
    error: micError,
    startListening,
    stopListening,
    resetTranscript,
  } = useVoiceEngine({
    accent,
    autoSubmitSilenceMs: 2200,
    onFinalUtterance: async (transcript, telemetry) => {
      const targetItem = activeItemRef.current;
      if (!targetItem || !transcript.trim()) return;

      setActiveChallengeId(null);
      resetTranscript();

      const res = await fetch("/api/vocabulary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vocabId: targetItem.id,
          word: targetItem.word,
          transcript,
          telemetry,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        setChallengeFeedback((prev) => ({
          ...prev,
          [targetItem.id]: {
            ok: Boolean(json.usedTargetWord),
            message: json.feedback,
            clarity: json.analysis?.clarityScore ?? null,
          },
        }));
        await loadVocab();
        await refreshAuth();
      }
    },
  });

  const handleToggleChallengeMic = async (item: VocabularyItem) => {
    stopSpeaking();
    if (isListening && activeChallengeId === item.id) {
      stopListening(true);
      return;
    }
    activeItemRef.current = item;
    setActiveChallengeId(item.id);
    await startListening();
  };

  const handleGenerateMore = async () => {
    setGeneratingMore(true);
    try {
      const res = await fetch("/api/vocabulary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "generate_more" }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.code === "MISSING_AI_API_KEY") {
          openAISetup();
        }
        return;
      }
      setTodayItems(data.todayItems || []);
      setAllItems(data.allItems || []);
    } finally {
      setGeneratingMore(false);
    }
  };

  const itemsToShow = tab === "today" ? todayItems : allItems;
  const practicedCount = todayItems.filter((i) => i.practiced).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Daily Vocabulary Builder
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Practical, high-impact English words, phrasal verbs, and idioms you&apos;ll actually use in real life.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex p-1 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setTab("today")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                tab === "today"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Today&apos;s Words ({practicedCount}/{todayItems.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("vault")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                tab === "vault"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Vocabulary Vault ({allItems.length})
            </button>
          </div>

          <button
            type="button"
            disabled={generatingMore || todayItems.length >= 10}
            onClick={handleGenerateMore}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-semibold bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 border border-indigo-500/25 hover:bg-indigo-500/20 disabled:opacity-45 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {generatingMore ? "Generating..." : "+5 AI Personalized Words"}
          </button>
        </div>
      </div>

      {micError && (
        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-500">
          {micError}
        </div>
      )}

      {loading ? (
        <div className="grid md:grid-cols-2 gap-6 animate-pulse">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-72 rounded-3xl bg-slate-200/60 dark:bg-slate-900/60"
            />
          ))}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {itemsToShow.map((item) => {
            const isRecordingThis = isListening && activeChallengeId === item.id;
            const fb = challengeFeedback[item.id];
            return (
              <div
                key={item.id}
                className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200/80 dark:border-slate-800/80 p-6 flex flex-col justify-between space-y-5 shadow-xs"
              >
                <div className="space-y-4">
                  {/* Top Word + IPA + Listen */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xl font-extrabold text-slate-900 dark:text-white">
                          {item.word}
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-indigo-500/12 text-indigo-600 dark:text-indigo-300">
                          {item.partOfSpeech}
                        </span>
                        {item.practiced && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="w-3 h-3" /> Practiced
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-1">
                        {item.phonetic}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        speak(`${item.word}. ${item.exampleSentence}`, {
                          preferBrowserImmediate: true,
                        })
                      }
                      className="p-2.5 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 cursor-pointer"
                      title="Listen to pronunciation & example"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Meaning & Example */}
                  <div className="space-y-2 text-sm">
                    <p className="text-slate-700 dark:text-slate-200 font-medium">
                      {item.meaning}
                    </p>
                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 text-xs space-y-1.5">
                      <p className="text-slate-800 dark:text-slate-200 italic">
                        &ldquo;{item.exampleSentence}&rdquo;
                      </p>
                      <p className="text-slate-500 dark:text-slate-400">
                        <strong className="text-slate-700 dark:text-slate-300">
                          Everyday tip:
                        </strong>{" "}
                        {item.everydayUsage}
                      </p>
                    </div>
                  </div>

                  {/* Synonyms */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-semibold text-slate-400 mr-1">
                      Synonyms:
                    </span>
                    {item.synonyms.map((syn) => (
                      <span
                        key={syn}
                        className="px-2.5 py-0.5 rounded-full text-xs bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                      >
                        {syn}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Short Speaking Challenge */}
                <div className="p-4 rounded-2xl bg-gradient-to-r from-indigo-500/8 to-violet-500/8 border border-indigo-500/20 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                        <BookOpen className="w-3.5 h-3.5" /> Speaking Challenge
                      </span>
                      <p className="text-xs text-slate-700 dark:text-slate-200 mt-1">
                        {item.speakingChallenge}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleChallengeMic(item)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white shrink-0 cursor-pointer ${
                        isRecordingThis
                          ? "bg-emerald-600 hover:bg-emerald-500"
                          : "bg-indigo-600 hover:bg-indigo-500"
                      }`}
                    >
                      {isRecordingThis ? (
                        <>
                          <MicOff className="w-3.5 h-3.5" /> Done
                        </>
                      ) : (
                        <>
                          <Mic className="w-3.5 h-3.5" /> Speak
                        </>
                      )}
                    </button>
                  </div>

                  {isRecordingThis && (
                    <p className="text-xs italic text-emerald-600 dark:text-emerald-400">
                      {liveTranscript || "Listening... speak your sentence using the word!"}
                    </p>
                  )}

                  {fb && (
                    <div
                      className={`p-2.5 rounded-xl text-xs ${
                        fb.ok
                          ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                          : "bg-amber-500/12 text-amber-700 dark:text-amber-300"
                      }`}
                    >
                      {fb.message}{" "}
                      {fb.clarity !== null && (
                        <strong className="ml-1">({fb.clarity}% clarity)</strong>
                      )}
                    </div>
                  )}

                  {!fb && item.practiceTranscript && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Your practiced sentence: &ldquo;{item.practiceTranscript}&rdquo;{" "}
                      {item.clarityScore !== null && `(${item.clarityScore}% clarity)`}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
