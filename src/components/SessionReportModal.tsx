"use client";

import React from "react";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import { AccentTarget, SessionReport } from "@/types";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";

interface SessionReportModalProps {
  report: SessionReport | null;
  topic: string;
  durationSeconds: number;
  accent: AccentTarget;
  onClose: () => void;
}

export function SessionReportModal({
  report,
  topic,
  durationSeconds,
  accent,
  onClose,
}: SessionReportModalProps) {
  const { speak } = useSpeechSynthesis(accent);

  if (!report) return null;

  const mins = Math.floor(durationSeconds / 60);
  const secs = durationSeconds % 60;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md overflow-y-auto">
      <div className="w-full max-w-3xl my-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-700 text-white flex items-center justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-100">
              <Award className="w-4 h-4" /> Personalized Session Report
            </span>
            <h2 className="text-xl font-bold mt-0.5">{topic}</h2>
            <p className="text-xs text-indigo-100 mt-0.5">
              Duration: {mins}m {secs}s
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 max-h-[78vh] overflow-y-auto space-y-6">
          {/* Summary */}
          <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/60 dark:border-indigo-800/50 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
            {report.summary}
          </div>

          {/* Roleplay Evaluation if applicable */}
          {report.roleplayEvaluation && (
            <div className="p-4 rounded-2xl bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200/60 dark:border-violet-800/50 space-y-2">
              <h3 className="text-sm font-bold text-violet-700 dark:text-violet-300">
                Roleplay Communication Evaluation
              </h3>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                <strong>Task Completion:</strong> {report.roleplayEvaluation.taskCompletion}
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                <strong>Tone & Politeness:</strong> {report.roleplayEvaluation.politenessAndTone}
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                <strong>Confidence:</strong> {report.roleplayEvaluation.confidenceNotes}
              </p>
            </div>
          )}

          {/* What You Did Well */}
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-2.5 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" /> What You Did Well
            </h3>
            <div className="space-y-2">
              {report.strengths.map((s, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-emerald-500/8 border border-emerald-500/20 text-sm text-slate-700 dark:text-slate-200"
                >
                  {s}
                </div>
              ))}
            </div>
          </div>

          {/* Pronunciation & Acoustic Summary */}
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400 mb-2.5 flex items-center gap-2">
              <Volume2 className="w-4 h-4" /> Pronunciation & Delivery Analysis
            </h3>
            {report.pronunciationSummary.measuredVoiceTurns === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/70">
                No spoken voice turns were recorded in this session (text mode only). Use the microphone button next session to measure real pronunciation clarity, WPM pace, and pause smoothness!
              </p>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/80">
                    <div className="text-xs text-slate-500">Clarity Score</div>
                    <div className="text-lg font-bold text-slate-900 dark:text-white">
                      {report.pronunciationSummary.avgClarityScore !== null
                        ? `${report.pronunciationSummary.avgClarityScore}%`
                        : "—"}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/80">
                    <div className="text-xs text-slate-500">Speaking Pace</div>
                    <div className="text-lg font-bold text-slate-900 dark:text-white">
                      {report.pronunciationSummary.avgWpm
                        ? `${report.pronunciationSummary.avgWpm} WPM`
                        : "—"}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/80">
                    <div className="text-xs text-slate-500">Filler Words</div>
                    <div className="text-lg font-bold text-slate-900 dark:text-white">
                      {report.pronunciationSummary.totalFillerWords}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/80">
                    <div className="text-xs text-slate-500">Long Pauses</div>
                    <div className="text-lg font-bold text-slate-900 dark:text-white">
                      {report.pronunciationSummary.totalUnnaturalPauses}
                    </div>
                  </div>
                </div>

                {report.pronunciationSummary.wordsToPractice.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {report.pronunciationSummary.wordsToPractice.map((w, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() =>
                          speak(w.word, { preferBrowserImmediate: true })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border border-cyan-500/25 cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>{w.word}</span>
                        <span className="font-mono opacity-75">{w.ipa}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Grammar & Sentence Improvements */}
          {report.mistakes.length > 0 && (
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-2.5 flex items-center gap-2">
                <Sparkles className="w-4 h-4" /> Grammar & Sentence Upgrades ({report.mistakes.length})
              </h3>
              <div className="space-y-3">
                {report.mistakes.map((m, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded-full font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                        {m.category}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          speak(m.naturalAlternative || m.corrected, {
                            preferBrowserImmediate: true,
                          })
                        }
                        className="inline-flex items-center gap-1 text-indigo-500 hover:underline cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" /> Listen
                      </button>
                    </div>
                    <p className="text-slate-500">
                      <strong>1. What you said:</strong> &ldquo;{m.userSaid}&rdquo;
                    </p>
                    <p className="text-emerald-600 dark:text-emerald-400 font-medium">
                      <strong>2. Corrected sentence:</strong> &ldquo;{m.corrected}&rdquo;
                    </p>
                    <p className="text-slate-600 dark:text-slate-300">
                      <strong>3. Why:</strong> {m.explanation}
                    </p>
                    <p className="text-indigo-600 dark:text-indigo-400 font-medium">
                      <strong>4. Natural alternative:</strong> &ldquo;{m.naturalAlternative}&rdquo;
                    </p>
                    <p className="text-slate-500 dark:text-slate-400">
                      <strong>5. Extra example:</strong> &ldquo;{m.extraExample}&rdquo;
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* New Words Learned */}
          {report.newWordsLearned.length > 0 && (
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-2.5 flex items-center gap-2">
                <BookOpen className="w-4 h-4" /> Useful Words & Expressions from Session
              </h3>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {report.newWordsLearned.map((v, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-xs"
                  >
                    <div className="font-bold text-slate-900 dark:text-white">
                      {v.word}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                      {v.meaning}
                    </div>
                    <div className="text-indigo-600 dark:text-indigo-400 italic mt-1">
                      &ldquo;{v.example}&rdquo;
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Focus Area for Tomorrow */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-indigo-500/10 to-violet-500/10 border border-indigo-500/25 flex items-start gap-3">
            <Compass className="w-5 h-5 text-indigo-500 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
                Focus Area for Tomorrow
              </h4>
              <p className="text-sm text-slate-700 dark:text-slate-200 mt-0.5">
                {report.focusForTomorrow}
              </p>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 cursor-pointer"
          >
            Done & Save Progress
          </button>
        </div>
      </div>
    </div>
  );
}
