"use client";

import React from "react";
import { motion } from "framer-motion";
import { Mic, Sparkles, Volume2 } from "lucide-react";

export type VoiceOrbState = "idle" | "listening" | "thinking" | "speaking";

interface VoiceOrbWaveformProps {
  state: VoiceOrbState;
  levels: number[];
  compact?: boolean;
  onOrbClick?: () => void;
}

export function VoiceOrbWaveform({
  state,
  levels,
  compact = false,
  onOrbClick,
}: VoiceOrbWaveformProps) {
  const statusLabel =
    state === "listening"
      ? "Listening to your voice..."
      : state === "thinking"
      ? "Analyzing & thinking..."
      : state === "speaking"
      ? "FluentUp AI is speaking"
      : "Tap microphone to speak";

  const orbGradient =
    state === "listening"
      ? "from-emerald-400 via-teal-500 to-cyan-500 shadow-emerald-500/35"
      : state === "thinking"
      ? "from-amber-400 via-orange-500 to-violet-500 shadow-amber-500/35"
      : state === "speaking"
      ? "from-indigo-500 via-violet-500 to-fuchsia-500 shadow-violet-500/40"
      : "from-indigo-500/90 via-violet-500/90 to-cyan-500/90 shadow-indigo-500/25";

  const avgLevel =
    levels.length > 0
      ? levels.reduce((acc, v) => acc + v, 0) / levels.length
      : 0.08;

  return (
    <div className="flex flex-col items-center justify-center select-none">
      {/* Glowing Futuristic AI Orb */}
      <div className="relative flex items-center justify-center">
        {/* Ambient pulse rings */}
        {(state === "listening" || state === "speaking") && (
          <>
            <motion.div
              animate={{
                scale: [1, 1.25 + avgLevel * 0.45, 1],
                opacity: [0.35, 0.12, 0.35],
              }}
              transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
              className={`absolute rounded-full blur-xl bg-gradient-to-tr ${orbGradient} ${
                compact ? "w-24 h-24" : "w-36 h-36"
              }`}
            />
            <motion.div
              animate={{
                scale: [1.05, 1.4 + avgLevel * 0.5, 1.05],
                opacity: [0.2, 0.05, 0.2],
              }}
              transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
              className={`absolute rounded-full border border-indigo-400/40 ${
                compact ? "w-28 h-28" : "w-44 h-44"
              }`}
            />
          </>
        )}

        <motion.button
          type="button"
          onClick={onOrbClick}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          animate={
            state === "thinking"
              ? { rotate: 360 }
              : { scale: 1 + (state !== "idle" ? avgLevel * 0.14 : 0) }
          }
          transition={
            state === "thinking"
              ? { duration: 4, repeat: Infinity, ease: "linear" }
              : { type: "spring", stiffness: 260, damping: 20 }
          }
          className={`relative z-10 flex items-center justify-center rounded-full bg-gradient-to-tr ${orbGradient} shadow-2xl cursor-pointer transition-colors ${
            compact ? "w-20 h-20" : "w-28 h-28"
          }`}
          aria-label={statusLabel}
        >
          <div className="absolute inset-1 rounded-full bg-slate-950/20 backdrop-blur-xs" />
          <div className="relative z-10 text-white">
            {state === "listening" ? (
              <Mic className={compact ? "w-7 h-7" : "w-10 h-10"} />
            ) : state === "speaking" ? (
              <Volume2 className={compact ? "w-7 h-7" : "w-10 h-10"} />
            ) : (
              <Sparkles className={compact ? "w-7 h-7" : "w-10 h-10"} />
            )}
          </div>
        </motion.button>
      </div>

      {/* Live Multi-Bar Voice Waveform */}
      <div
        className={`flex items-center justify-center gap-1 ${
          compact ? "h-9 mt-3" : "h-12 mt-5"
        }`}
      >
        {levels.slice(0, compact ? 20 : 28).map((lvl, idx) => {
          const activeHeight =
            state === "idle"
              ? 6 + Math.sin(idx * 0.5) * 2
              : Math.max(6, Math.round(lvl * (compact ? 32 : 44)));

          const barColor =
            state === "listening"
              ? "bg-emerald-400 dark:bg-emerald-400"
              : state === "speaking"
              ? "bg-violet-500 dark:bg-violet-400"
              : state === "thinking"
              ? "bg-amber-400 dark:bg-amber-400"
              : "bg-slate-300 dark:bg-slate-700";

          return (
            <span
              key={idx}
              style={{ height: `${activeHeight}px` }}
              className={`w-1 rounded-full transition-all duration-75 ${barColor}`}
            />
          );
        })}
      </div>

      {/* Status Indicator Pill */}
      <div className="mt-2.5 inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-slate-100/90 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700/70">
        <span
          className={`w-2 h-2 rounded-full ${
            state === "listening"
              ? "bg-emerald-500 animate-ping"
              : state === "speaking"
              ? "bg-violet-500 animate-pulse"
              : state === "thinking"
              ? "bg-amber-500 animate-bounce"
              : "bg-slate-400"
          }`}
        />
        {statusLabel}
      </div>
    </div>
  );
}
