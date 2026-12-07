"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AccentTarget } from "@/types";
import { ACCENT_PROFILES } from "@/lib/curriculum-data";

const HINGLISH_OR_DEVANAGARI_REGEX =
  /[\u0900-\u097F]|\b(yahan|nahi|hoga|mein|hum|bolte|hain|lagta|ek|baar|mere|saath|karo|kyunki|matlab|dekho|bilkul|bahut|badiya|shabash|sahi|bola|kaho|aap|tum|thoda|jagah|galat|isliye)\b/i;

// 44-byte silent PCM WAV used once on first user tap to unlock HTMLAudioElement playback on iOS Safari & Android Chrome
const SILENT_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

function splitIntoNaturalSentences(text: string): string[] {
  const rawParts = text
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[.!?।])\s+/);

  const chunks: string[] = [];
  for (const part of rawParts) {
    const trimmed = part.trim();
    if (trimmed) chunks.push(trimmed);
  }
  return chunks.length > 0 ? chunks : [text.trim()];
}

function isCorrectedModelSentence(sentence: string): boolean {
  return (
    /correct sentence is/i.test(sentence) ||
    /more natural way to say/i.test(sentence) ||
    /bolte hain|बोलते हैं/i.test(sentence) ||
    /^['"][^'"]+['"][.!]?$/.test(sentence.trim())
  );
}

export function useSpeechSynthesis(
  accent: AccentTarget = "Neutral / International English",
  preferredVoiceURI = ""
) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [ttsLevels, setTtsLevels] = useState<number[]>(() =>
    new Array(28).fill(0.06)
  );

  const sharedAudioRef = useRef<HTMLAudioElement | null>(null);
  const currentObjectUrlRef = useRef<string | null>(null);
  const audioUnlockedRef = useRef<boolean>(false);
  const animIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pauseTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelledRef = useRef<boolean>(false);

  // Unlock persistent HTMLAudioElement on first user tap/click so mobile Safari & Chrome allow neural audio playback anytime
  useEffect(() => {
    if (typeof window === "undefined") return;

    if (!sharedAudioRef.current) {
      sharedAudioRef.current = new Audio();
      sharedAudioRef.current.preload = "auto";
    }

    const unlockAudio = () => {
      if (audioUnlockedRef.current || !sharedAudioRef.current) return;
      audioUnlockedRef.current = true;
      const el = sharedAudioRef.current;
      el.src = SILENT_WAV_DATA_URI;
      el.volume = 0.01;
      el.play()
        .then(() => {
          el.pause();
          el.volume = 1.0;
        })
        .catch(() => {
          el.volume = 1.0;
        });
    };

    window.addEventListener("pointerdown", unlockAudio, { once: true, passive: true });
    window.addEventListener("touchstart", unlockAudio, { once: true, passive: true });
    window.addEventListener("click", unlockAudio, { once: true, passive: true });

    return () => {
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("touchstart", unlockAudio);
      window.removeEventListener("click", unlockAudio);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    const loadVoices = () => {
      const available = window.speechSynthesis
        .getVoices()
        .filter((v) => {
          const lang = v.lang.toLowerCase();
          return lang.startsWith("en") || lang.startsWith("hi");
        });
      setVoices(available);
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  const stopCadenceAnimation = useCallback(() => {
    if (animIntervalRef.current) {
      clearInterval(animIntervalRef.current);
      animIntervalRef.current = null;
    }
    setTtsLevels(new Array(28).fill(0.06));
  }, []);

  const startCadenceAnimation = useCallback(() => {
    stopCadenceAnimation();
    let phase = 0;
    animIntervalRef.current = setInterval(() => {
      phase += 0.28;
      const next = Array.from({ length: 28 }, (_, idx) => {
        const centerFactor = 1 - Math.abs(idx - 13.5) / 16;
        const wave =
          Math.abs(Math.sin(phase + idx * 0.42)) * 0.65 +
          Math.abs(Math.cos(phase * 1.5 - idx * 0.25)) * 0.35;
        return Math.max(0.08, Math.min(0.92, wave * centerFactor));
      });
      setTtsLevels(next);
    }, 65);
  }, [stopCadenceAnimation]);

  const stopSpeaking = useCallback(() => {
    cancelledRef.current = true;
    if (pauseTimeoutRef.current) {
      clearTimeout(pauseTimeoutRef.current);
      pauseTimeoutRef.current = null;
    }
    if (sharedAudioRef.current) {
      sharedAudioRef.current.onended = null;
      sharedAudioRef.current.onerror = null;
      sharedAudioRef.current.pause();
    }
    if (currentObjectUrlRef.current) {
      URL.revokeObjectURL(currentObjectUrlRef.current);
      currentObjectUrlRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    stopCadenceAnimation();
    setIsSpeaking(false);
  }, [stopCadenceAnimation]);

  const pickBestBrowserVoice = useCallback(
    (targetAccent: AccentTarget, hasHindi: boolean): SpeechSynthesisVoice | null => {
      if (voices.length === 0) return null;

      // If browser fallback has Hindi/Devanagari words, prefer a hi-IN voice (which speaks BOTH Hindi & English clearly!)
      if (hasHindi) {
        const hindiVoices = voices.filter((v) =>
          v.lang.toLowerCase().startsWith("hi")
        );
        if (hindiVoices.length > 0) {
          const sortedHi = [...hindiVoices].sort((a, b) => {
            const rank = (v: SpeechSynthesisVoice) =>
              (v.name.toLowerCase().includes("natural") ? 50 : 0) +
              (v.name.toLowerCase().includes("google") ? 35 : 0) +
              (v.name.toLowerCase().includes("swara") ? 30 : 0);
            return rank(b) - rank(a);
          });
          return sortedHi[0];
        }
      }

      if (preferredVoiceURI) {
        const exact = voices.find((v) => v.voiceURI === preferredVoiceURI);
        if (exact) return exact;
      }

      const englishVoices = voices.filter((v) =>
        v.lang.toLowerCase().startsWith("en")
      );
      const baseVoices = englishVoices.length > 0 ? englishVoices : voices;

      const targetLang = ACCENT_PROFILES[targetAccent]?.langCode || "en-US";
      const langPrefix = targetLang.toLowerCase();

      const matchingLang = baseVoices.filter((v) =>
        v.lang.toLowerCase().startsWith(langPrefix)
      );
      const pool = matchingLang.length > 0 ? matchingLang : baseVoices;

      const ranked = [...pool].sort((a, b) => {
        const score = (v: SpeechSynthesisVoice) => {
          const n = v.name.toLowerCase();
          let s = 0;
          if (n.includes("natural")) s += 50;
          if (n.includes("online")) s += 30;
          if (n.includes("neural")) s += 30;
          if (n.includes("google")) s += 25;
          if (
            n.includes("neerja") ||
            n.includes("prabhat") ||
            n.includes("aria") ||
            n.includes("jenny") ||
            n.includes("sonia") ||
            n.includes("samantha") ||
            n.includes("daniel")
          ) {
            s += 20;
          }
          return s;
        };
        return score(b) - score(a);
      });

      return ranked[0] || null;
    },
    [preferredVoiceURI, voices]
  );

  const speak = useCallback(
    async (
      text: string,
      options?: {
        ttsText?: string;
        accentOverride?: AccentTarget;
        rate?: number;
        preferBrowserImmediate?: boolean;
        onEnd?: () => void;
      }
    ) => {
      const cleanDisplay = text.replace(/[*_#`]/g, "").trim();
      const cleanTts = (options?.ttsText || text).replace(/[*_#`]/g, "").trim();
      if (!cleanDisplay && !cleanTts) return;

      stopSpeaking();
      cancelledRef.current = false;

      const targetAccent = options?.accentOverride || accent;
      const containsHindi = HINGLISH_OR_DEVANAGARI_REGEX.test(cleanTts);

      const isMobile =
        typeof navigator !== "undefined" &&
        /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");

      const fireOnEndSafely = () => {
        if (!options?.onEnd) return;
        if (isMobile) {
          setTimeout(() => {
            if (!cancelledRef.current) {
              options.onEnd?.();
            }
          }, 350);
        } else {
          options.onEnd();
        }
      };

      // Always use Server Neural TTS (Gemini 3.8 Flash Bilingual TTS) for AI coach turns and any Hindi/Hinglish speech!
      if (!options?.preferBrowserImmediate || containsHindi) {
        try {
          const res = await fetch("/api/speech/synthesize", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: cleanDisplay,
              ttsText: cleanTts,
              accent: targetAccent,
            }),
          });

          const contentType = res.headers.get("Content-Type") || "";
          if (res.ok && contentType.includes("audio/") && !cancelledRef.current) {
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            currentObjectUrlRef.current = url;

            const audio = sharedAudioRef.current || new Audio();
            sharedAudioRef.current = audio;
            audio.src = url;
            audio.volume = 1.0;

            setIsSpeaking(true);
            startCadenceAnimation();

            audio.onended = () => {
              if (currentObjectUrlRef.current === url) {
                URL.revokeObjectURL(url);
                currentObjectUrlRef.current = null;
              }
              stopCadenceAnimation();
              setIsSpeaking(false);
              fireOnEndSafely();
            };

            audio.onerror = () => {
              if (currentObjectUrlRef.current === url) {
                URL.revokeObjectURL(url);
                currentObjectUrlRef.current = null;
              }
              stopCadenceAnimation();
              setIsSpeaking(false);
            };

            try {
              await audio.play();
              return;
            } catch {
              // If mobile autoplay blocked audio element, fall through cleanly to Browser SpeechSynthesis
              if (currentObjectUrlRef.current === url) {
                URL.revokeObjectURL(url);
                currentObjectUrlRef.current = null;
              }
            }
          }
        } catch {
          // Gracefully fall through to Browser SpeechSynthesis
        }
      }

      if (
        cancelledRef.current ||
        typeof window === "undefined" ||
        !("speechSynthesis" in window)
      ) {
        fireOnEndSafely();
        return;
      }

      try {
        window.speechSynthesis.resume();
      } catch {
        // ignore
      }

      const hasDevanagari = /[\u0900-\u097F]/.test(cleanTts);
      const chosenVoice = pickBestBrowserVoice(
        targetAccent,
        hasDevanagari || containsHindi
      );
      // Use Devanagari-prepared text only if we found a Hindi-capable browser voice; otherwise use Roman display text
      const fallbackTextToSpeak =
        chosenVoice && chosenVoice.lang.toLowerCase().startsWith("hi")
          ? cleanTts
          : cleanDisplay;

      const sentences = splitIntoNaturalSentences(fallbackTextToSpeak);
      const baseRate = options?.rate ?? 0.85;

      setIsSpeaking(true);
      startCadenceAnimation();

      const speakSentenceAt = (idx: number) => {
        if (cancelledRef.current || idx >= sentences.length) {
          stopCadenceAnimation();
          setIsSpeaking(false);
          if (!cancelledRef.current) {
            fireOnEndSafely();
          }
          return;
        }

        const sentence = sentences[idx];
        const utterance = new SpeechSynthesisUtterance(sentence);
        if (chosenVoice) {
          utterance.voice = chosenVoice;
          utterance.lang = chosenVoice.lang;
        } else {
          utterance.lang = ACCENT_PROFILES[targetAccent]?.langCode || "en-US";
        }

        utterance.rate = isCorrectedModelSentence(sentence)
          ? Math.max(0.76, baseRate - 0.05)
          : baseRate;
        utterance.pitch = 1.0;

        utterance.onend = () => {
          if (cancelledRef.current) {
            stopCadenceAnimation();
            setIsSpeaking(false);
            return;
          }
          if (idx + 1 < sentences.length) {
            pauseTimeoutRef.current = setTimeout(() => {
              speakSentenceAt(idx + 1);
            }, 380);
          } else {
            stopCadenceAnimation();
            setIsSpeaking(false);
            fireOnEndSafely();
          }
        };

        utterance.onerror = () => {
          stopCadenceAnimation();
          setIsSpeaking(false);
        };

        window.speechSynthesis.speak(utterance);
      };

      speakSentenceAt(0);
    },
    [
      accent,
      pickBestBrowserVoice,
      startCadenceAnimation,
      stopCadenceAnimation,
      stopSpeaking,
    ]
  );

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, [stopSpeaking]);

  return {
    isSpeaking,
    voices,
    ttsLevels,
    speak,
    stopSpeaking,
  };
}
