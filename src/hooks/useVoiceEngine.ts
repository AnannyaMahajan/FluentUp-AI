"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AccentTarget, VoiceTelemetryPayload } from "@/types";
import { ACCENT_PROFILES } from "@/lib/curriculum-data";

// Minimal Web Speech API declarations for TypeScript
interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}
interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}
interface SpeechRecognitionLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

export type MicPermissionState = "prompt" | "granted" | "denied" | "unsupported";

interface UseVoiceEngineOptions {
  accent?: AccentTarget;
  autoSubmitSilenceMs?: number | null; // e.g., 2100ms in hands-free mode, or null for manual stop
  onFinalUtterance?: (transcript: string, telemetry: VoiceTelemetryPayload) => void;
}

export function useVoiceEngine(options: UseVoiceEngineOptions = {}) {
  const {
    accent = "Neutral / International English",
    autoSubmitSilenceMs = null,
    onFinalUtterance,
  } = options;

  const [isListening, setIsListening] = useState(false);
  const [isTranscribingFallback, setIsTranscribingFallback] = useState(false);
  const [permissionState, setPermissionState] =
    useState<MicPermissionState>("prompt");
  const [error, setError] = useState<string | null>(null);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [finalTranscript, setFinalTranscript] = useState("");
  const [audioLevels, setAudioLevels] = useState<number[]>(() =>
    new Array(28).fill(0.06)
  );

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  // Telemetry trackers
  const startTimeRef = useRef<number>(0);
  const lastSpeechEventTimeRef = useRef<number>(0);
  const longPausesRef = useRef<number[]>([]);
  const confidenceSamplesRef = useRef<number[]>([]);
  const rmsSamplesRef = useRef<number[]>([]);
  const voicedFramesRef = useRef<number>(0);
  const totalFramesRef = useRef<number>(0);
  const accumulatedFinalRef = useRef<string>("");
  const latestInterimRef = useRef<string>("");
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intentionalStopRef = useRef<boolean>(false);
  const onFinalCallbackRef = useRef(onFinalUtterance);
  onFinalCallbackRef.current = onFinalUtterance;

  const cleanupAudioGraph = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevels(new Array(28).fill(0.06));
  }, []);

  const buildTelemetry = useCallback((): VoiceTelemetryPayload => {
    const durationSeconds = Math.max(
      0.8,
      (Date.now() - (startTimeRef.current || Date.now())) / 1000
    );
    const confs = confidenceSamplesRef.current.filter((c) => c > 0);
    const avgConf =
      confs.length > 0
        ? confs.reduce((a, b) => a + b, 0) / confs.length
        : null;

    const rmsArr = rmsSamplesRef.current;
    let rmsStability: number | null = null;
    if (rmsArr.length > 5) {
      const mean = rmsArr.reduce((a, b) => a + b, 0) / rmsArr.length;
      const variance =
        rmsArr.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / rmsArr.length;
      const stdDev = Math.sqrt(variance);
      rmsStability = Math.max(0, Math.min(1, 1 - stdDev * 3));
    }

    const voicedRatio =
      totalFramesRef.current > 0
        ? voicedFramesRef.current / totalFramesRef.current
        : null;

    return {
      usedMicrophone: true,
      sttConfidence: avgConf,
      durationSeconds,
      pauseCount: longPausesRef.current.length,
      longPausesSeconds: [...longPausesRef.current],
      rmsStability,
      voicedRatio,
    };
  }, []);

  const stopListening = useCallback(
    (dispatchUtterance = true): { transcript: string; telemetry: VoiceTelemetryPayload } => {
      intentionalStopRef.current = true;
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }

      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }

      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        mediaRecorderRef.current.stop();
      }

      setIsListening(false);
      const combined = `${accumulatedFinalRef.current} ${latestInterimRef.current}`
        .replace(/\s+/g, " ")
        .trim();
      const telemetry = buildTelemetry();
      cleanupAudioGraph();

      setInterimTranscript("");
      if (combined) {
        setFinalTranscript(combined);
      }

      if (dispatchUtterance && combined && onFinalCallbackRef.current) {
        onFinalCallbackRef.current(combined, telemetry);
      }

      return { transcript: combined, telemetry };
    },
    [buildTelemetry, cleanupAudioGraph]
  );

  const startListening = useCallback(async () => {
    setError(null);
    setInterimTranscript("");
    setFinalTranscript("");
    accumulatedFinalRef.current = "";
    latestInterimRef.current = "";
    longPausesRef.current = [];
    confidenceSamplesRef.current = [];
    rmsSamplesRef.current = [];
    voicedFramesRef.current = 0;
    totalFramesRef.current = 0;
    intentionalStopRef.current = false;

    if (
      typeof window === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setPermissionState("unsupported");
      setError("Microphone capture is not supported in this browser.");
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;
      setPermissionState("granted");
    } catch (err) {
      console.warn("Microphone permission error:", err);
      setPermissionState("denied");
      setError(
        "Microphone access was blocked. Please allow microphone permission in your browser address bar to speak with FluentUp AI."
      );
      return;
    }

    startTimeRef.current = Date.now();
    lastSpeechEventTimeRef.current = Date.now();

    // Connect live Web Audio AnalyserNode for genuine waveform & acoustic telemetry
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.76;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!audioCtxRef.current) return;
        analyser.getByteFrequencyData(dataArray);
        const bars: number[] = [];
        const step = Math.max(1, Math.floor(dataArray.length / 28));
        let sumSq = 0;
        for (let i = 0; i < 28; i++) {
          const val = (dataArray[i * step] || 0) / 255;
          bars.push(Math.max(0.06, Math.min(1, val * 1.35)));
          sumSq += val * val;
        }
        const rms = Math.sqrt(sumSq / 28);
        totalFramesRef.current += 1;
        if (rms > 0.08) {
          voicedFramesRef.current += 1;
          rmsSamplesRef.current.push(rms);
        }
        setAudioLevels(bars);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch (e) {
      console.warn("AudioContext setup warning:", e);
    }

    // Check Browser SpeechRecognition
    const SpeechRecCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike })
        .SpeechRecognition ||
      (
        window as unknown as {
          webkitSpeechRecognition?: new () => SpeechRecognitionLike;
        }
      ).webkitSpeechRecognition;

    if (SpeechRecCtor) {
      const recognition = new SpeechRecCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = ACCENT_PROFILES[accent]?.langCode || "en-US";

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        const now = Date.now();
        const gapSec = (now - lastSpeechEventTimeRef.current) / 1000;
        if (
          accumulatedFinalRef.current.length > 0 &&
          gapSec >= 1.45 &&
          gapSec < 15
        ) {
          longPausesRef.current.push(Number(gapSec.toFixed(1)));
        }
        lastSpeechEventTimeRef.current = now;

        let newFinalChunk = "";
        let interimChunk = "";

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const alt = res[0];
          if (!alt) continue;
          if (res.isFinal) {
            newFinalChunk += alt.transcript + " ";
            if (typeof alt.confidence === "number" && alt.confidence > 0) {
              confidenceSamplesRef.current.push(alt.confidence);
            }
          } else {
            interimChunk += alt.transcript;
          }
        }

        if (newFinalChunk) {
          accumulatedFinalRef.current =
            `${accumulatedFinalRef.current} ${newFinalChunk}`
              .replace(/\s+/g, " ")
              .trim();
          setFinalTranscript(accumulatedFinalRef.current);
        }
        latestInterimRef.current = interimChunk;
        setInterimTranscript(interimChunk);

        // Reset optional hands-free silence auto-send timer
        if (autoSubmitSilenceMs && autoSubmitSilenceMs >= 1200) {
          if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = setTimeout(() => {
            const totalSpoken =
              `${accumulatedFinalRef.current} ${latestInterimRef.current}`.trim();
            if (totalSpoken.split(/\s+/).length >= 2) {
              stopListening(true);
            }
          }, autoSubmitSilenceMs);
        }
      };

      recognition.onerror = (ev: SpeechRecognitionErrorEventLike) => {
        if (ev.error === "no-speech" || ev.error === "aborted") {
          return;
        }
        if (ev.error === "not-allowed") {
          setPermissionState("denied");
          setError("Microphone access denied. Please allow microphone access.");
          stopListening(false);
          return;
        }
        setError(`Speech recognition notice: ${ev.error}`);
      };

      recognition.onend = () => {
        // Keep continuous session alive if user hasn't stopped manually
        if (!intentionalStopRef.current && mediaStreamRef.current) {
          try {
            recognition.start();
          } catch {
            setIsListening(false);
            cleanupAudioGraph();
          }
        }
      };

      try {
        recognition.start();
        recognitionRef.current = recognition;
        setIsListening(true);
      } catch (err) {
        console.error("Failed to start SpeechRecognition:", err);
        setError("Could not start live speech recognition.");
        cleanupAudioGraph();
      }
      return;
    }

    // Fallback: MediaRecorder -> Backend Whisper STT (/api/speech/transcribe)
    try {
      recordedChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) recordedChunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        const blob = new Blob(recordedChunksRef.current, { type: "audio/webm" });
        if (blob.size < 500) return;
        setIsTranscribingFallback(true);
        try {
          const fd = new FormData();
          fd.append("audio", blob, "speech.webm");
          const res = await fetch("/api/speech/transcribe", {
            method: "POST",
            body: fd,
          });
          const data = await res.json();
          if (!res.ok) {
            setError(
              data.error ||
                "Browser Web Speech API is unavailable here (use Chrome or Edge for instant browser STT, or add GROQ_API_KEY / OPENAI_API_KEY for Whisper STT)."
            );
          } else if (data.transcript) {
            setFinalTranscript(data.transcript);
            const telemetry = buildTelemetry();
            telemetry.sttConfidence = data.confidence || 0.9;
            if (onFinalCallbackRef.current) {
              onFinalCallbackRef.current(data.transcript, telemetry);
            }
          }
        } catch {
          setError("Could not transcribe recorded audio.");
        } finally {
          setIsTranscribingFallback(false);
        }
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsListening(true);
    } catch {
      setError(
        "Speech recognition is not supported in this browser. Try Chrome or Microsoft Edge."
      );
      cleanupAudioGraph();
    }
  }, [accent, autoSubmitSilenceMs, buildTelemetry, cleanupAudioGraph, stopListening]);

  useEffect(() => {
    return () => {
      intentionalStopRef.current = true;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      cleanupAudioGraph();
    };
  }, [cleanupAudioGraph]);

  const liveTranscript = `${finalTranscript} ${interimTranscript}`
    .replace(/\s+/g, " ")
    .trim();

  return {
    isListening,
    isTranscribingFallback,
    permissionState,
    error,
    setError,
    interimTranscript,
    finalTranscript,
    liveTranscript,
    audioLevels,
    startListening,
    stopListening,
    resetTranscript: () => {
      setInterimTranscript("");
      setFinalTranscript("");
      accumulatedFinalRef.current = "";
      latestInterimRef.current = "";
    },
  };
}
