"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AccentTarget } from "@/types";
import { ACCENT_PROFILES } from "@/lib/curriculum-data";

const HINGLISH_WORD_REGEX =
  /\b(yahan|nahi|hoga|mein|hum|bolte|hain|lagta|ek|baar|mere|saath|karo|kyunki|matlab|dekho|bilkul|bahut|badiya|shabash|sahi|bola|kaho|aap|tum|thoda|jagah|galat|isliye)\b/i;

function splitIntoNaturalSentences(text: string): string[] {
  // Split at sentence endings while preserving punctuation so SpeechSynthesis uses natural intonation
  const rawParts = text
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[.!?])\s+/);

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
    /bolte hain/i.test(sentence) ||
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

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const animIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pauseTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelledRef = useRef<boolean>(false);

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
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    stopCadenceAnimation();
    setIsSpeaking(false);
  }, [stopCadenceAnimation]);

  const pickBestBrowserVoice = useCallback(
    (targetAccent: AccentTarget, hasHinglish: boolean): SpeechSynthesisVoice | null => {
      if (voices.length === 0) return null;

      if (preferredVoiceURI) {
        const exact = voices.find((v) => v.voiceURI === preferredVoiceURI);
        if (exact) return exact;
      }

      const englishVoices = voices.filter((v) =>
        v.lang.toLowerCase().startsWith("en")
      );
      const baseVoices = englishVoices.length > 0 ? englishVoices : voices;

      // If text contains Romanized Hinglish and user chose Neutral or Indian English,
      // prefer an en-IN neural voice if available so both English and Hinglish words sound super natural!
      if (
        hasHinglish &&
        (targetAccent === "Neutral / International English" ||
          targetAccent === "Indian English")
      ) {
        const indianEnglish = baseVoices.filter((v) =>
          v.lang.toLowerCase().startsWith("en-in")
        );
        if (indianEnglish.length > 0) {
          const sortedIn = [...indianEnglish].sort((a, b) => {
            const rank = (v: SpeechSynthesisVoice) =>
              (v.name.toLowerCase().includes("natural") ? 50 : 0) +
              (v.name.toLowerCase().includes("online") ? 30 : 0) +
              (v.name.toLowerCase().includes("google") ? 20 : 0);
            return rank(b) - rank(a);
          });
          return sortedIn[0];
        }
      }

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
        accentOverride?: AccentTarget;
        rate?: number;
        preferBrowserImmediate?: boolean;
        onEnd?: () => void;
      }
    ) => {
      const cleanText = text.replace(/[*_#`]/g, "").trim();
      if (!cleanText) return;

      stopSpeaking();
      cancelledRef.current = false;

      const targetAccent = options?.accentOverride || accent;
      const containsHinglish = HINGLISH_WORD_REGEX.test(cleanText);

      const isMobile =
        typeof navigator !== "undefined" &&
        /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");

      const fireOnEndSafely = () => {
        if (!options?.onEnd) return;
        // On smartphones, wait 350ms after loudspeaker TTS stops so the OS releases audio routing cleanly back to microphone input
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

      // Try server neural TTS first unless fast local preview or Hinglish coaching
      // (browser sequenced sentences give crisp inter-sentence pauses & natural en-IN Hinglish pronunciation)
      if (!options?.preferBrowserImmediate && !containsHinglish) {
        try {
          const res = await fetch("/api/speech/synthesize", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: cleanText, accent: targetAccent }),
          });

          const contentType = res.headers.get("Content-Type") || "";
          if (res.ok && contentType.includes("audio/") && !cancelledRef.current) {
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const audio = new Audio(url);
            audioRef.current = audio;
            setIsSpeaking(true);
            startCadenceAnimation();

            audio.onended = () => {
              URL.revokeObjectURL(url);
              stopCadenceAnimation();
              setIsSpeaking(false);
              fireOnEndSafely();
            };
            audio.onerror = () => {
              URL.revokeObjectURL(url);
              stopCadenceAnimation();
              setIsSpeaking(false);
            };
            await audio.play();
            return;
          }
        } catch {
          // Gracefully fall through to browser SpeechSynthesis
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

      const chosenVoice = pickBestBrowserVoice(targetAccent, containsHinglish);
      const sentences = splitIntoNaturalSentences(cleanText);
      // Slow, clear, comfortable conversational default rate (0.85) — natural & easy to follow, never robotic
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

        // Speak corrected model sentences slightly slower so every syllable lands clearly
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
            // Natural breathing pause between sentences (380ms)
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
    [accent, pickBestBrowserVoice, startCadenceAnimation, stopCadenceAnimation, stopSpeaking]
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
