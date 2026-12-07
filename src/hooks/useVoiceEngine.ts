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
  maxAlternatives?: number;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  onspeechstart?: (() => void) | null;
  onspeechend?: (() => void) | null;
}

export type MicPermissionState = "prompt" | "granted" | "denied" | "unsupported";

function detectMobileBrowser(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  const ua = navigator.userAgent || "";
  if (/Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile/i.test(ua)) {
    return true;
  }
  // iPadOS desktop-mode UA detection
  if (navigator.maxTouchPoints && navigator.maxTouchPoints > 2 && /Macintosh/i.test(ua)) {
    return true;
  }
  return false;
}

function pickSupportedRecorderMimeType(): { mimeType: string; ext: string } {
  if (typeof MediaRecorder === "undefined") {
    return { mimeType: "", ext: "webm" };
  }
  const candidates = [
    { mimeType: "audio/webm;codecs=opus", ext: "webm" },
    { mimeType: "audio/webm", ext: "webm" },
    { mimeType: "audio/mp4", ext: "mp4" },
    { mimeType: "audio/ogg;codecs=opus", ext: "ogg" },
  ];
  for (const c of candidates) {
    if (
      typeof MediaRecorder.isTypeSupported === "function" &&
      MediaRecorder.isTypeSupported(c.mimeType)
    ) {
      return c;
    }
  }
  return { mimeType: "", ext: "mp4" };
}

interface UseVoiceEngineOptions {
  accent?: AccentTarget;
  autoSubmitSilenceMs?: number | null;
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
  const mobileWaveTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mobileRestartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const forceRecorderFallbackRef = useRef<boolean>(false);

  // Telemetry trackers
  const startTimeRef = useRef<number>(0);
  const lastSpeechEventTimeRef = useRef<number>(0);
  const mobileSpeechActiveUntilRef = useRef<number>(0);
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
    if (mobileWaveTimerRef.current) {
      clearInterval(mobileWaveTimerRef.current);
      mobileWaveTimerRef.current = null;
    }
    if (mobileRestartTimerRef.current) {
      clearTimeout(mobileRestartTimerRef.current);
      mobileRestartTimerRef.current = null;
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
    (
      dispatchUtterance = true
    ): { transcript: string; telemetry: VoiceTelemetryPayload } => {
      intentionalStopRef.current = true;
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }
      if (mobileRestartTimerRef.current) {
        clearTimeout(mobileRestartTimerRef.current);
        mobileRestartTimerRef.current = null;
      }

      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }

      const usingRecorder =
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive";

      if (usingRecorder) {
        try {
          mediaRecorderRef.current!.stop();
        } catch {
          // ignore
        }
      }

      setIsListening(false);
      const combined = `${accumulatedFinalRef.current} ${latestInterimRef.current}`
        .replace(/\s+/g, " ")
        .trim();
      const telemetry = buildTelemetry();

      // If using MediaRecorder fallback, recorder.onstop will handle cleanup & dispatch
      if (!usingRecorder) {
        cleanupAudioGraph();
      }

      setInterimTranscript("");
      if (combined) {
        setFinalTranscript(combined);
      }

      if (!usingRecorder && dispatchUtterance && combined && onFinalCallbackRef.current) {
        onFinalCallbackRef.current(combined, telemetry);
      }

      return { transcript: combined, telemetry };
    },
    [buildTelemetry, cleanupAudioGraph]
  );

  // Cloud Audio Recorder mode (used when browser lacks SpeechRecognition OR when mobile SpeechRecognition throws audio-capture/service error)
  const startCloudRecorderMode = useCallback(async () => {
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
    } catch {
      setPermissionState("denied");
      setError(
        "Microphone access was blocked. Please allow microphone permission in your browser settings."
      );
      return;
    }

    startTimeRef.current = Date.now();
    let lastLoudFrameAt = Date.now();
    let hasDetectedSpeech = false;

    // Connect live Web Audio AnalyserNode for waveform + automatic silence detection
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx();
      if (ctx.state === "suspended") {
        await ctx.resume().catch(() => {});
      }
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
        if (rms > 0.075) {
          voicedFramesRef.current += 1;
          rmsSamplesRef.current.push(rms);
          lastLoudFrameAt = Date.now();
          if (voicedFramesRef.current >= 10) {
            hasDetectedSpeech = true;
          }
        } else if (
          hasDetectedSpeech &&
          autoSubmitSilenceMs &&
          Date.now() - lastLoudFrameAt >= autoSubmitSilenceMs
        ) {
          stopListening(true);
          return;
        }
        setAudioLevels(bars);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      // ignore AudioContext error
    }

    try {
      recordedChunksRef.current = [];
      const chosenFormat = pickSupportedRecorderMimeType();
      const recorder = chosenFormat.mimeType
        ? new MediaRecorder(stream, { mimeType: chosenFormat.mimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        const telemetry = buildTelemetry();
        cleanupAudioGraph();

        const blobType =
          recorder.mimeType || chosenFormat.mimeType || "audio/webm";
        const blob = new Blob(recordedChunksRef.current, { type: blobType });
        if (blob.size < 600) return;

        setIsTranscribingFallback(true);
        setInterimTranscript("Processing your voice...");
        try {
          const fd = new FormData();
          fd.append("audio", blob, `speech.${chosenFormat.ext}`);
          const res = await fetch("/api/speech/transcribe", {
            method: "POST",
            body: fd,
          });
          const data = await res.json();
          setInterimTranscript("");
          if (!res.ok) {
            setError(data.error || "Could not transcribe spoken audio.");
          } else if (data.transcript && String(data.transcript).trim()) {
            const cleanText = String(data.transcript).trim();
            setFinalTranscript(cleanText);
            telemetry.sttConfidence = data.confidence || 0.9;
            if (onFinalCallbackRef.current) {
              onFinalCallbackRef.current(cleanText, telemetry);
            }
          }
        } catch {
          setInterimTranscript("");
          setError("Network issue while transcribing audio. Please try again.");
        } finally {
          setIsTranscribingFallback(false);
        }
      };

      recorder.start(250);
      mediaRecorderRef.current = recorder;
      setIsListening(true);
    } catch {
      setError("Could not start audio recorder on this device.");
      cleanupAudioGraph();
    }
  }, [autoSubmitSilenceMs, buildTelemetry, cleanupAudioGraph, stopListening]);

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

    const isMobile = detectMobileBrowser();

    const SpeechRecCtor =
      typeof window !== "undefined"
        ? (
            window as unknown as {
              SpeechRecognition?: new () => SpeechRecognitionLike;
            }
          ).SpeechRecognition ||
          (
            window as unknown as {
              webkitSpeechRecognition?: new () => SpeechRecognitionLike;
            }
          ).webkitSpeechRecognition
        : undefined;

    // If SpeechRecognition is missing OR previously failed on this mobile browser, use Cloud Audio Recorder (Gemini/Whisper STT)!
    if (!SpeechRecCtor || forceRecorderFallbackRef.current) {
      await startCloudRecorderMode();
      return;
    }

    // CRITICAL MOBILE FIX:
    // On smartphones (Android & iOS), opening getUserMedia() locks the hardware microphone exclusively,
    // causing SpeechRecognition to hear dead silence!
    // Therefore:
    // - On Desktop/Laptop: open getUserMedia + AudioContext for real-time FFT spectrum bars alongside SpeechRecognition.
    // - On Mobile: give SpeechRecognition 100% EXCLUSIVE access to the phone's microphone, and drive the waveform from speech events!
    if (!isMobile) {
      if (
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setPermissionState("unsupported");
        setError("Microphone capture is not supported in this browser.");
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        mediaStreamRef.current = stream;
        setPermissionState("granted");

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
      } catch {
        setPermissionState("denied");
        setError(
          "Microphone access was blocked. Please allow microphone permission in your browser address bar."
        );
        return;
      }
    } else {
      // Mobile Speech-Reactive Waveform Animator (zero hardware mic conflict!)
      let phase = 0;
      mobileWaveTimerRef.current = setInterval(() => {
        phase += 0.38;
        const activelySpeaking = Date.now() < mobileSpeechActiveUntilRef.current;
        totalFramesRef.current += 1;
        if (activelySpeaking) {
          voicedFramesRef.current += 1;
          rmsSamplesRef.current.push(0.45);
        }
        const amp = activelySpeaking ? 0.82 : 0.16;
        const bars = Array.from({ length: 28 }, (_, idx) => {
          const center = 1 - Math.abs(idx - 13.5) / 16;
          const wave =
            Math.abs(Math.sin(phase + idx * 0.45)) * 0.65 +
            Math.abs(Math.cos(phase * 1.6 - idx * 0.3)) * 0.35;
          return Math.max(0.07, Math.min(0.95, wave * center * amp));
        });
        setAudioLevels(bars);
      }, 65);
    }

    startTimeRef.current = Date.now();
    lastSpeechEventTimeRef.current = Date.now();

    const launchRecognitionInstance = () => {
      if (intentionalStopRef.current) return;

      const recognition = new SpeechRecCtor();
      // Android Chrome has well-known bugs with continuous = true; single-utterance auto-restarting is far more reliable on mobile!
      recognition.continuous = !isMobile;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.lang = ACCENT_PROFILES[accent]?.langCode || "en-US";

      recognition.onspeechstart = () => {
        setPermissionState("granted");
        mobileSpeechActiveUntilRef.current = Date.now() + 900;
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        setPermissionState("granted");
        const now = Date.now();
        mobileSpeechActiveUntilRef.current = now + 750;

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
          const cleanChunk = newFinalChunk.trim();
          // Guard against Android Chrome occasionally re-emitting the exact trailing phrase on restart
          if (
            cleanChunk &&
            !accumulatedFinalRef.current
              .toLowerCase()
              .endsWith(cleanChunk.toLowerCase())
          ) {
            accumulatedFinalRef.current =
              `${accumulatedFinalRef.current} ${cleanChunk}`
                .replace(/\s+/g, " ")
                .trim();
            setFinalTranscript(accumulatedFinalRef.current);
          }
        }
        latestInterimRef.current = interimChunk;
        setInterimTranscript(interimChunk);

        // Reset optional hands-free silence auto-send timer
        if (autoSubmitSilenceMs && autoSubmitSilenceMs >= 1200) {
          if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = setTimeout(() => {
            const totalSpoken =
              `${accumulatedFinalRef.current} ${latestInterimRef.current}`.trim();
            if (totalSpoken.split(/\s+/).length >= 1) {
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
          setError(
            "Microphone access denied. Please allow microphone permission in your browser."
          );
          stopListening(false);
          return;
        }
        // On mobile browsers (e.g. Samsung Internet / Brave / iOS WebView) where native SpeechRecognition fails with audio-capture or service-not-allowed,
        // automatically switch to MediaRecorder + Gemini Cloud STT!
        if (
          isMobile &&
          (ev.error === "audio-capture" ||
            ev.error === "service-not-allowed" ||
            ev.error === "network")
        ) {
          intentionalStopRef.current = true;
          cleanupAudioGraph();
          forceRecorderFallbackRef.current = true;
          intentionalStopRef.current = false;
          startCloudRecorderMode();
          return;
        }
        setError(`Speech recognition notice: ${ev.error}`);
      };

      recognition.onend = () => {
        // On mobile, if interim text wasn't finalized before OS ended segment, preserve it!
        if (isMobile && latestInterimRef.current.trim()) {
          const leftover = latestInterimRef.current.trim();
          if (
            !accumulatedFinalRef.current
              .toLowerCase()
              .endsWith(leftover.toLowerCase())
          ) {
            accumulatedFinalRef.current =
              `${accumulatedFinalRef.current} ${leftover}`
                .replace(/\s+/g, " ")
                .trim();
            setFinalTranscript(accumulatedFinalRef.current);
          }
          latestInterimRef.current = "";
          setInterimTranscript("");
        }

        if (!intentionalStopRef.current) {
          // Small 140ms settle delay on mobile before restarting segment
          mobileRestartTimerRef.current = setTimeout(
            () => {
              if (!intentionalStopRef.current) {
                launchRecognitionInstance();
              }
            },
            isMobile ? 140 : 40
          );
        }
      };

      try {
        recognition.start();
        recognitionRef.current = recognition;
        setIsListening(true);
      } catch {
        if (isMobile) {
          cleanupAudioGraph();
          forceRecorderFallbackRef.current = true;
          startCloudRecorderMode();
        } else {
          setError("Could not start live speech recognition.");
          cleanupAudioGraph();
        }
      }
    };

    launchRecognitionInstance();
  }, [
    accent,
    autoSubmitSilenceMs,
    cleanupAudioGraph,
    startCloudRecorderMode,
    stopListening,
  ]);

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
