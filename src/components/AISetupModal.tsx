"use client";

import React, { useState } from "react";
import { CheckCircle2, KeyRound, ShieldCheck, X } from "lucide-react";
import { useApp } from "@/context/AppContext";

export function AISetupModal() {
  const { isAISetupOpen, closeAISetup, aiStatus, refreshAIStatus } = useApp();
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [groqApiKey, setGroqApiKey] = useState("");
  const [openaiApiKey, setOpenaiApiKey] = useState("");
  const [anthropicApiKey, setAnthropicApiKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  if (!isAISetupOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedBanner(false);
    try {
      const payload: Record<string, string> = {};
      if (geminiApiKey.trim()) payload.geminiApiKey = geminiApiKey.trim();
      if (groqApiKey.trim()) payload.groqApiKey = groqApiKey.trim();
      if (openaiApiKey.trim()) payload.openaiApiKey = openaiApiKey.trim();
      if (anthropicApiKey.trim()) payload.anthropicApiKey = anthropicApiKey.trim();

      const res = await fetch("/api/ai-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        await refreshAIStatus();
        setGeminiApiKey("");
        setGroqApiKey("");
        setOpenaiApiKey("");
        setAnthropicApiKey("");
        setSavedBanner(true);
        setTimeout(() => {
          closeAISetup();
          setSavedBanner(false);
        }, 900);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md">
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-500">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Connect Conversational AI Model
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real-time AI coaching — zero fake scripted replies
              </p>
            </div>
          </div>
          <button
            onClick={closeAISetup}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-4">
          <div className="p-3.5 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-800/60 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            <p className="font-medium text-indigo-700 dark:text-indigo-300 mb-1 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" /> Stored Securely Server-Side Only
            </p>
            Configure <strong>any one</strong> provider below (or set{" "}
            <code className="px-1 py-0.5 rounded bg-white/70 dark:bg-slate-900 font-mono">
              GEMINI_API_KEY
            </code>
            ,{" "}
            <code className="px-1 py-0.5 rounded bg-white/70 dark:bg-slate-900 font-mono">
              GROQ_API_KEY
            </code>
            , or{" "}
            <code className="px-1 py-0.5 rounded bg-white/70 dark:bg-slate-900 font-mono">
              OPENAI_API_KEY
            </code>{" "}
            in <code className="font-mono">.env.local</code>). Keys never leave the
            backend server.
          </div>

          {/* Current status pills */}
          {aiStatus && (
            <div className="flex flex-wrap gap-2">
              {aiStatus.availableProviders.map((p) => (
                <span
                  key={p.id}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                    p.configured
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                      : "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500"
                  }`}
                >
                  {p.configured && <CheckCircle2 className="w-3.5 h-3.5" />}
                  {p.name}: {p.configured ? "Ready" : "Not set"}
                </span>
              ))}
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Google Gemini API Key (Free tier available at aistudio.google.com)
              </label>
              <input
                type="password"
                value={geminiApiKey}
                onChange={(e) => setGeminiApiKey(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Groq API Key (Ultra-fast voice chat + Whisper STT)
              </label>
              <input
                type="password"
                value={groqApiKey}
                onChange={(e) => setGroqApiKey(e.target.value)}
                placeholder="gsk_..."
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                OpenAI API Key (GPT-4o-mini + Neural TTS + Whisper)
              </label>
              <input
                type="password"
                value={openaiApiKey}
                onChange={(e) => setOpenaiApiKey(e.target.value)}
                placeholder="sk-..."
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Anthropic API Key (Optional)
              </label>
              <input
                type="password"
                value={anthropicApiKey}
                onChange={(e) => setAnthropicApiKey(e.target.value)}
                placeholder="sk-ant-..."
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {savedBanner && (
            <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> Saved securely! AI Coach is ready.
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={closeAISetup}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                saving ||
                (!geminiApiKey.trim() &&
                  !groqApiKey.trim() &&
                  !openaiApiKey.trim() &&
                  !anthropicApiKey.trim())
              }
              className="px-5 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50 shadow-lg shadow-indigo-500/25 cursor-pointer"
            >
              {saving ? "Saving..." : "Save & Connect AI"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
