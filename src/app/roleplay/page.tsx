"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Coffee,
  GraduationCap,
  HelpCircle,
  Mic,
  Plane,
  Presentation,
  Sparkles,
  Users,
  Utensils,
  Volume2,
} from "lucide-react";
import { ROLEPLAY_SCENARIOS } from "@/lib/curriculum-data";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import { useApp } from "@/context/AppContext";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Briefcase,
  GraduationCap,
  Users,
  Utensils,
  Plane,
  Sparkles,
  Presentation,
  Mic,
  Coffee,
  HelpCircle,
};

export default function RoleplayPage() {
  const { profile } = useApp();
  const { speak } = useSpeechSynthesis(
    profile?.targetAccent || "Neutral / International English"
  );
  const [filter, setFilter] = useState<string>("All");

  const categories = [
    "All",
    ...Array.from(new Set(ROLEPLAY_SCENARIOS.map((s) => s.category))),
  ];

  const filtered =
    filter === "All"
      ? ROLEPLAY_SCENARIOS
      : ROLEPLAY_SCENARIOS.filter((s) => s.category === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Roleplay & Real-Life Scenarios
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Step into realistic conversations — FluentUp AI plays the other person and evaluates your tone, clarity, and impact.
          </p>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
              filter === cat
                ? "bg-indigo-600 text-white shadow-sm"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-500/40"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Scenarios Grid */}
      <div className="grid md:grid-cols-2 gap-6">
        {filtered.map((scenario) => {
          const Icon = ICON_MAP[scenario.iconName] || Sparkles;
          return (
            <div
              key={scenario.id}
              className="rounded-3xl bg-white dark:bg-slate-900/85 border border-slate-200/80 dark:border-slate-800/80 p-6 flex flex-col justify-between shadow-xs hover:border-indigo-500/40 transition-all"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-500">
                        {scenario.category}
                      </span>
                      <h2 className="text-lg font-bold leading-snug">
                        {scenario.title}
                      </h2>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                    {scenario.difficulty}
                  </span>
                </div>

                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {scenario.description}
                </p>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 text-xs space-y-1">
                  <div>
                    <strong className="text-slate-700 dark:text-slate-200">
                      AI Persona:
                    </strong>{" "}
                    <span className="text-slate-500 dark:text-slate-400">
                      {scenario.aiRole}
                    </span>
                  </div>
                  <div>
                    <strong className="text-slate-700 dark:text-slate-200">
                      Your Role:
                    </strong>{" "}
                    <span className="text-slate-500 dark:text-slate-400">
                      {scenario.userRole}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Objectives
                  </div>
                  {scenario.objectives.map((obj, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{obj}</span>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Power Phrases (Tap to Listen)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {scenario.usefulPhrases.map((phrase, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          speak(phrase, { preferBrowserImmediate: true })
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs bg-indigo-500/8 hover:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20 text-left cursor-pointer"
                      >
                        <Volume2 className="w-3 h-3 shrink-0" />
                        <span>{phrase}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-200/70 dark:border-slate-800 flex justify-end">
                <Link
                  href={`/speaking-room?mode=roleplay&scenario=${encodeURIComponent(
                    scenario.id
                  )}`}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:opacity-95 shadow-md shadow-indigo-500/20"
                >
                  Start Voice Roleplay <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
