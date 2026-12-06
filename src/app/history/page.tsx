"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  Calendar,
  Clock,
  MessageSquare,
  Mic,
  Volume2,
} from "lucide-react";
import { SessionMessage, SessionReport, SpeakingSession } from "@/types";
import { SessionReportModal } from "@/components/SessionReportModal";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import { useApp } from "@/context/AppContext";

export default function ConversationHistoryPage() {
  const { profile } = useApp();
  const accent = profile?.targetAccent || "Neutral / International English";
  const { speak } = useSpeechSynthesis(accent, profile?.preferredVoiceURI || "");

  const [sessions, setSessions] = useState<SpeakingSession[]>([]);
  const [selectedSession, setSelectedSession] = useState<SpeakingSession | null>(
    null
  );
  const [messages, setMessages] = useState<SessionMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalReport, setModalReport] = useState<SessionReport | null>(null);

  useEffect(() => {
    fetch("/api/sessions")
      .then((r) => r.json())
      .then((data) => {
        const list: SpeakingSession[] = data.sessions || [];
        setSessions(list);
        if (list.length > 0) {
          setSelectedSession(list[0]);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedSession) return;
    fetch(`/api/sessions/${selectedSession.id}`)
      .then((r) => r.json())
      .then((data) => setMessages(data.messages || []));
  }, [selectedSession]);

  return (
    <div className="space-y-6">
      <SessionReportModal
        report={modalReport}
        topic={selectedSession?.topic || "Session Report"}
        durationSeconds={selectedSession?.durationSeconds || 0}
        accent={accent}
        onClose={() => setModalReport(null)}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Conversation History
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Review past transcripts, grammar upgrades, voice metrics, and personalized reports.
          </p>
        </div>

        <Link
          href="/speaking-room"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 self-start"
        >
          <Mic className="w-4 h-4" /> New Speaking Session
        </Link>
      </div>

      {loading ? (
        <div className="h-80 rounded-3xl bg-slate-200/60 dark:bg-slate-900/60 animate-pulse" />
      ) : sessions.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-4">
          <MessageSquare className="w-10 h-10 text-indigo-500 mx-auto" />
          <h2 className="text-lg font-bold">No conversations recorded yet</h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Start your first Daily AI Meeting or Roleplay session in the AI Speaking Room — every transcript and progress report is saved automatically.
          </p>
          <Link
            href="/speaking-room"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500"
          >
            Start First Conversation
          </Link>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Session List */}
          <div className="lg:col-span-4 rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-4 space-y-2.5 max-h-[72vh] overflow-y-auto">
            {sessions.map((s) => {
              const active = selectedSession?.id === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedSession(s)}
                  className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                    active
                      ? "border-indigo-500 bg-indigo-500/10"
                      : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {new Date(s.startedAt).toLocaleDateString()}
                    </span>
                    <span className="uppercase font-semibold text-indigo-500">
                      {s.mode.replace("_", " ")}
                    </span>
                  </div>
                  <div className="font-bold text-sm mt-1 truncate">{s.topic}</div>
                  <div className="flex items-center gap-3 text-xs text-slate-500 mt-2">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {Math.max(1, Math.round(s.durationSeconds / 60))}m
                    </span>
                    <span>{s.turnCount} turns</span>
                    {s.avgClarityScore !== null && (
                      <span className="text-cyan-600 dark:text-cyan-400 font-medium">
                        {s.avgClarityScore}% clarity
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Session Transcript */}
          {selectedSession && (
            <div className="lg:col-span-8 rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h2 className="text-lg font-bold">{selectedSession.topic}</h2>
                  <p className="text-xs text-slate-500">
                    {new Date(selectedSession.startedAt).toLocaleString()} ·{" "}
                    {selectedSession.totalWordsSpoken} words spoken
                  </p>
                </div>

                {selectedSession.report && (
                  <button
                    type="button"
                    onClick={() => setModalReport(selectedSession.report)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 border border-indigo-500/25 hover:bg-indigo-500/20 cursor-pointer"
                  >
                    <Award className="w-4 h-4" /> View Session Report
                  </button>
                )}
              </div>

              <div className="space-y-4 max-h-[56vh] overflow-y-auto pr-1">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-4 rounded-2xl text-sm ${
                      m.role === "user"
                        ? "bg-indigo-600/10 border border-indigo-500/25 ml-6"
                        : "bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 mr-6"
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold mb-1">
                      <span
                        className={
                          m.role === "user" ? "text-indigo-500" : "text-slate-500"
                        }
                      >
                        {m.role === "user" ? "You" : "FluentUp AI"}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          speak(m.content, { preferBrowserImmediate: true })
                        }
                        className="inline-flex items-center gap-1 text-slate-400 hover:text-indigo-500 cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" /> Listen
                      </button>
                    </div>
                    <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                      {m.content}
                    </p>
                    {m.corrections && m.corrections.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-indigo-500/15 space-y-1 text-xs">
                        {m.corrections.map((c, idx) => (
                          <p
                            key={idx}
                            className="text-emerald-700 dark:text-emerald-400"
                          >
                            <strong>Better:</strong> &ldquo;
                            {c.naturalAlternative || c.corrected}&rdquo; —{" "}
                            <span className="text-slate-500">{c.explanation}</span>
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
