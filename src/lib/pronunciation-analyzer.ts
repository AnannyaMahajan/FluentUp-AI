import {
  AccentTarget,
  DifficultSoundInfo,
  MispronouncedWordInfo,
  PronunciationAnalysis,
  VoiceTelemetryPayload,
  WordComparisonToken,
} from "@/types";
import { ACCENT_PROFILES } from "@/lib/curriculum-data";

const SINGLE_WORD_FILLERS = new Set([
  "um",
  "umm",
  "uh",
  "uhh",
  "er",
  "err",
  "ah",
  "ahh",
  "hmm",
]);

const MULTI_WORD_FILLERS = ["you know", "i mean", "sort of", "kind of"];

const CONTRACTION_EQUIVALENTS: Record<string, string[]> = {
  "i'm": ["i", "am"],
  "i've": ["i", "have"],
  "i'll": ["i", "will"],
  "i'd": ["i", "would"],
  "don't": ["do", "not"],
  "doesn't": ["does", "not"],
  "didn't": ["did", "not"],
  "can't": ["cannot", "can", "not"],
  "won't": ["will", "not"],
  "it's": ["it", "is"],
  "that's": ["that", "is"],
  "there's": ["there", "is"],
  "we're": ["we", "are"],
  "they're": ["they", "are"],
  "you're": ["you", "are"],
  "let's": ["let", "us"],
};

interface SoundPatternRule {
  id: string;
  sound: string;
  ipa: string;
  regex: RegExp;
  guidance: Record<AccentTarget, string>;
}

const SOUND_RULES: SoundPatternRule[] = [
  {
    id: "th",
    sound: "'TH' Dental Fricative",
    ipa: "/θ/ & /ð/",
    regex: /th/i,
    guidance: {
      "Neutral / International English":
        "Place your tongue tip lightly against the edge of your upper teeth and let air flow continuously rather than stopping hard like 't' or 'd'.",
      "American English":
        "Keep a relaxed continuous airflow through your tongue and upper teeth, linking smoothly into the vowel.",
      "British English":
        "Articulate a crisp unvoiced /θ/ (as in 'think') or voiced buzz /ð/ (as in 'this') between tongue tip and upper teeth.",
      "Indian English":
        "For crystal-clear international comprehension, let a soft stream of air pass over your tongue tip instead of a hard dental stop.",
    },
  },
  {
    id: "vw",
    sound: "'V' vs 'W' Lip Contrast",
    ipa: "/v/ vs /w/",
    regex: /^[vw]|view|value|very|week|work|well/i,
    guidance: {
      "Neutral / International English":
        "Touch upper teeth lightly to your lower lip for 'V', and round both lips forward without teeth contact for 'W'.",
      "American English":
        "Create a gentle vocal buzz on your lower lip for /v/, and a smooth rounded glide on /w/.",
      "British English":
        "Keep distinct labiodental friction on /v/ and clean lip rounding on /w/.",
      "Indian English":
        "Rounding your lips slightly forward on 'W' words ('week', 'well') and touching upper teeth to lower lip on 'V' ('very', 'value') makes both sounds stand out clearly.",
    },
  },
  {
    id: "ed",
    sound: "Past Tense '-ed' Ending",
    ipa: "/t/, /d/, or /ɪd/",
    regex: /[a-z]{3,}ed$/i,
    guidance: {
      "Neutral / International English":
        "Unless the root word ends in 't' or 'd' ('decided', 'wanted'), blend '-ed' directly as a crisp /t/ or /d/ without adding an extra syllable.",
      "American English":
        "Link the final /t/ or /d/ directly into the next word without releasing an extra vowel.",
      "British English":
        "Keep the final /t/ or /d/ crisp and unreleased before consonants.",
      "Indian English":
        "Say 'worked' as 'workt' (1 beat) and 'finished' as 'finisht' (2 beats) rather than pronouncing the 'e' in '-ed'.",
    },
  },
  {
    id: "clusters",
    sound: "Consonant Clusters",
    ipa: "/str/, /spr/, /pr/, /pl/",
    regex: /^(str|spr|scr|thr|pl|pr|cl|cr)/i,
    guidance: {
      "Neutral / International English":
        "Start right on the sibilant or first consonant ('s-traight', not 'es-traight') and glide smoothly into the second consonant.",
      "American English":
        "Blend initial consonant clusters smoothly into the stressed vowel.",
      "British English":
        "Keep crisp onset consonants at the start of the syllable.",
      "Indian English":
        "Begin with a gentle hiss right on 's' in 'straightforward' or 'streamline' without adding a short vowel before or inside the cluster.",
    },
  },
  {
    id: "stress",
    sound: "Multi-Syllable Word Stress",
    ipa: "Primary Stress ˈ",
    regex: /[a-z]{8,}/i,
    guidance: {
      "Neutral / International English":
        "Give one stressed syllable slightly more length and pitch height while keeping surrounding syllables light and quick.",
      "American English":
        "Lengthen the stressed vowel and soften unstressed vowels toward a relaxed 'uh' (/ə/).",
      "British English":
        "Mark the primary stressed syllable cleanly with a clear pitch peak.",
      "Indian English":
        "Slow down slightly on longer words and emphasize the key stressed beat (e.g., de-VEL-op-ment, COM-fort-ble, op-por-TU-ni-ty).",
    },
  },
];

function cleanWord(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/^[^a-z0-9']+|[^a-z0-9']+$/gi, "")
    .trim();
}

function expandContractions(words: string[]): string[] {
  const result: string[] = [];
  for (const w of words) {
    const cleaned = cleanWord(w);
    if (!cleaned) continue;
    if (CONTRACTION_EQUIVALENTS[cleaned]) {
      result.push(...CONTRACTION_EQUIVALENTS[cleaned]);
    } else {
      result.push(cleaned);
    }
  }
  return result;
}

export function levenshteinSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  if (!a.length || !b.length) return 0;
  const matrix: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }
  const dist = matrix[a.length][b.length];
  return Math.max(0, 1 - dist / Math.max(a.length, b.length));
}

export function extractFillersAndRepeats(transcript: string): {
  fillerWords: string[];
  repeatedWords: string[];
} {
  const lower = transcript.toLowerCase();
  const fillerWords: string[] = [];

  for (const phrase of MULTI_WORD_FILLERS) {
    const matches = lower.match(new RegExp(`\\b${phrase}\\b`, "g"));
    if (matches) {
      fillerWords.push(...matches);
    }
  }

  const rawTokens = transcript.split(/\s+/).map(cleanWord).filter(Boolean);
  const repeatedWords: string[] = [];

  for (let i = 0; i < rawTokens.length; i++) {
    const tok = rawTokens[i];
    if (SINGLE_WORD_FILLERS.has(tok)) {
      fillerWords.push(tok);
    }
    // Count 'like' as filler when repeated ('like like') or surrounded by hesitations
    if (
      tok === "like" &&
      (rawTokens[i - 1] === "like" || SINGLE_WORD_FILLERS.has(rawTokens[i - 1] || ""))
    ) {
      fillerWords.push("like");
    }
    if (i > 0 && tok === rawTokens[i - 1] && tok.length > 1 && tok !== "had" && tok !== "that") {
      repeatedWords.push(tok);
    }
  }

  return { fillerWords, repeatedWords };
}

function diagnoseWordSound(
  word: string,
  accent: AccentTarget
): { ipa: string; soundGroup: string; tip: string; rule?: SoundPatternRule } {
  for (const rule of SOUND_RULES) {
    if (rule.regex.test(word)) {
      return {
        ipa: rule.ipa,
        soundGroup: rule.sound,
        tip: rule.guidance[accent],
        rule,
      };
    }
  }
  return {
    ipa: `/${word.toLowerCase()}/`,
    soundGroup: "Vowel & Syllable Clarity",
    tip: "Open your mouth slightly wider on the stressed vowel and finish the final consonant cleanly.",
  };
}

export function compareTargetAndSpoken(
  targetText: string,
  spokenText: string,
  accent: AccentTarget
): {
  tokens: WordComparisonToken[];
  targetMatchScore: number;
  mispronouncedWords: MispronouncedWordInfo[];
  difficultSounds: DifficultSoundInfo[];
} {
  const rawTargetWords = targetText
    .split(/\s+/)
    .map((w) => ({ raw: w, clean: cleanWord(w) }))
    .filter((w) => w.clean.length > 0);

  const spokenWords = spokenText
    .split(/\s+/)
    .map(cleanWord)
    .filter((w) => w.length > 0 && !SINGLE_WORD_FILLERS.has(w));

  // Sequence alignment with window search
  const tokens: WordComparisonToken[] = [];
  let spokenIdx = 0;

  for (let tIdx = 0; tIdx < rawTargetWords.length; tIdx++) {
    const targetObj = rawTargetWords[tIdx];
    const targetClean = targetObj.clean;

    let bestMatchIdx = -1;
    let bestSim = 0;

    // Look ahead in spoken words within a reasonable window
    const searchEnd = Math.min(spokenWords.length, spokenIdx + 4);
    for (let sIdx = spokenIdx; sIdx < searchEnd; sIdx++) {
      const candidate = spokenWords[sIdx];
      let sim = levenshteinSimilarity(targetClean, candidate);

      // Handle contractions like I'm <-> I am
      const expandedTarget = CONTRACTION_EQUIVALENTS[targetClean];
      if (
        expandedTarget &&
        candidate === expandedTarget[0] &&
        spokenWords[sIdx + 1] === expandedTarget[1]
      ) {
        sim = 1;
      }

      if (sim > bestSim) {
        bestSim = sim;
        bestMatchIdx = sIdx;
      }
      if (sim === 1) break;
    }

    const diag = diagnoseWordSound(targetClean, accent);

    if (bestSim >= 0.88 && bestMatchIdx !== -1) {
      tokens.push({
        targetWord: targetObj.raw,
        spokenWord: spokenWords[bestMatchIdx],
        status: "matched",
        similarity: Math.round(bestSim * 100),
      });
      spokenIdx = bestMatchIdx + 1;
    } else if (bestSim >= 0.62 && bestMatchIdx !== -1) {
      tokens.push({
        targetWord: targetObj.raw,
        spokenWord: spokenWords[bestMatchIdx],
        status: "close",
        similarity: Math.round(bestSim * 100),
        ipa: diag.ipa,
        tip: diag.tip,
      });
      spokenIdx = bestMatchIdx + 1;
    } else if (spokenIdx < spokenWords.length && bestSim >= 0.3) {
      const actualSpoken =
        bestMatchIdx !== -1 ? spokenWords[bestMatchIdx] : spokenWords[spokenIdx];
      tokens.push({
        targetWord: targetObj.raw,
        spokenWord: actualSpoken,
        status: "mispronounced",
        similarity: Math.round(bestSim * 100),
        ipa: diag.ipa,
        tip: diag.tip,
      });
      spokenIdx = (bestMatchIdx !== -1 ? bestMatchIdx : spokenIdx) + 1;
    } else {
      tokens.push({
        targetWord: targetObj.raw,
        spokenWord: null,
        status: "missing",
        similarity: 0,
        ipa: diag.ipa,
        tip: diag.tip,
      });
    }
  }

  // Also check expanded-contraction full string similarity so "I am" for "I'm" isn't penalized
  const normTarget = expandContractions(targetText.split(/\s+/)).join(" ");
  const normSpoken = expandContractions(spokenWords).join(" ");
  const charLevelSim = Math.round(levenshteinSimilarity(normTarget, normSpoken) * 100);

  const avgTokenSim =
    tokens.length > 0
      ? Math.round(tokens.reduce((sum, t) => sum + t.similarity, 0) / tokens.length)
      : 0;
  const targetMatchScore = Math.max(avgTokenSim, charLevelSim);

  const mispronouncedWords: MispronouncedWordInfo[] = [];
  const soundGroupMap = new Map<
    string,
    { sound: string; ipa: string; words: Set<string>; guidance: string }
  >();

  for (const tok of tokens) {
    if (tok.status === "mispronounced" || tok.status === "close" || tok.status === "missing") {
      const cleaned = cleanWord(tok.targetWord);
      if (cleaned.length < 2) continue;
      const diag = diagnoseWordSound(cleaned, accent);
      mispronouncedWords.push({
        word: tok.targetWord.replace(/[.,!?]/g, ""),
        spokenAs: tok.spokenWord || undefined,
        ipa: diag.ipa,
        soundGroup: diag.soundGroup,
        tip: diag.tip,
      });

      const existing = soundGroupMap.get(diag.soundGroup);
      if (existing) {
        existing.words.add(tok.targetWord.replace(/[.,!?]/g, ""));
      } else {
        soundGroupMap.set(diag.soundGroup, {
          sound: diag.soundGroup,
          ipa: diag.ipa,
          words: new Set([tok.targetWord.replace(/[.,!?]/g, "")]),
          guidance: diag.tip,
        });
      }
    }
  }

  const difficultSounds: DifficultSoundInfo[] = Array.from(soundGroupMap.values()).map(
    (g) => ({
      sound: g.sound,
      ipa: g.ipa,
      words: Array.from(g.words),
      guidance: g.guidance,
    })
  );

  return {
    tokens,
    targetMatchScore,
    mispronouncedWords: mispronouncedWords.slice(0, 6),
    difficultSounds,
  };
}

export function analyzeSpokenTurn(params: {
  transcript: string;
  telemetry?: VoiceTelemetryPayload | null;
  accent: AccentTarget;
  targetText?: string;
  aiSuspectedSlips?: Array<{ spoken: string; intended: string }>;
}): PronunciationAnalysis {
  const { transcript, telemetry, accent, targetText, aiSuspectedSlips } = params;
  const accentMeta = ACCENT_PROFILES[accent];

  if (!telemetry || !telemetry.usedMicrophone) {
    return {
      measured: false,
      sttConfidence: null,
      clarityScore: null,
      wpm: null,
      durationSeconds: null,
      pauseCount: 0,
      longPausesSeconds: [],
      fillerWords: [],
      repeatedWords: [],
      mispronouncedWords: [],
      difficultSounds: [],
      accentNote: `${accentMeta.badge}: Use the microphone on your next turn to measure live pronunciation, pacing, and clarity.`,
      encouragement: "Typed message received! Tap the microphone anytime to get real-time voice & accent coaching.",
    };
  }

  const words = transcript
    .trim()
    .split(/\s+/)
    .map(cleanWord)
    .filter(Boolean);

  const durationSec = Math.max(1, telemetry.durationSeconds || 1);
  const wpm =
    words.length >= 3 && durationSec >= 1.2
      ? Math.min(240, Math.round((words.length / durationSec) * 60))
      : null;

  const { fillerWords, repeatedWords } = extractFillersAndRepeats(transcript);

  const rawConfidence =
    typeof telemetry.sttConfidence === "number" && telemetry.sttConfidence > 0
      ? telemetry.sttConfidence <= 1
        ? Math.round(telemetry.sttConfidence * 100)
        : Math.round(telemetry.sttConfidence)
      : null;

  // Target comparison mode (Pronunciation Lab, Sentence Upgrades, Repeat Corrected Sentence)
  if (targetText && targetText.trim().length > 0) {
    const comp = compareTargetAndSpoken(targetText, transcript, accent);
    const baseClarity =
      rawConfidence !== null
        ? Math.round(comp.targetMatchScore * 0.72 + rawConfidence * 0.28)
        : comp.targetMatchScore;

    const pausePenalty = Math.min(12, (telemetry.pauseCount || 0) * 3);
    const fillerPenalty = Math.min(10, fillerWords.length * 3);
    const clarityScore = Math.max(
      15,
      Math.min(100, baseClarity - pausePenalty - fillerPenalty)
    );

    let encouragement =
      "Awesome clarity and flow! Your pronunciation came across crisp and natural.";
    if (clarityScore < 70) {
      encouragement =
        "Nice effort! Focus on the highlighted words below, listen once to the model rhythm, and give it one more relaxed try.";
    } else if (clarityScore < 88) {
      encouragement =
        "Really close and easy to understand! Polishing the highlighted sound will make it effortless.";
    }

    return {
      measured: true,
      sttConfidence: rawConfidence,
      clarityScore,
      targetMatchScore: comp.targetMatchScore,
      wpm,
      durationSeconds: Number(durationSec.toFixed(1)),
      pauseCount: telemetry.pauseCount || 0,
      longPausesSeconds: telemetry.longPausesSeconds || [],
      fillerWords,
      repeatedWords,
      mispronouncedWords: comp.mispronouncedWords,
      difficultSounds: comp.difficultSounds,
      wordComparison: comp.tokens,
      accentNote: accentMeta.philosophy,
      encouragement,
    };
  }

  // Free conversational speech analysis
  const mispronouncedWords: MispronouncedWordInfo[] = [];
  const soundGroups = new Map<string, DifficultSoundInfo>();

  // Incorporate genuine AI-detected phonetic near-homophone slips in context
  for (const slip of aiSuspectedSlips || []) {
    if (!slip.intended) continue;
    const diag = diagnoseWordSound(slip.intended, accent);
    mispronouncedWords.push({
      word: slip.intended,
      spokenAs: slip.spoken,
      ipa: diag.ipa,
      soundGroup: diag.soundGroup,
      tip: diag.tip,
    });
    if (!soundGroups.has(diag.soundGroup)) {
      soundGroups.set(diag.soundGroup, {
        sound: diag.soundGroup,
        ipa: diag.ipa,
        words: [slip.intended],
        guidance: diag.tip,
      });
    }
  }

  // Compute conversational clarity strictly from real measured STT confidence + fluency signals
  let clarityScore: number | null = null;
  if (rawConfidence !== null) {
    const fillerPenalty = Math.min(12, fillerWords.length * 2);
    const pausePenalty = Math.min(12, (telemetry.pauseCount || 0) * 3);
    const slipPenalty = Math.min(15, mispronouncedWords.length * 5);
    const pacePenalty = wpm && (wpm > 185 || wpm < 75) ? 5 : 0;
    clarityScore = Math.max(
      40,
      Math.min(100, rawConfidence - fillerPenalty - pausePenalty - slipPenalty - pacePenalty)
    );
  } else if (words.length >= 3) {
    // Browser SpeechRecognition succeeded in decoding words cleanly without populating numeric confidence (e.g. Edge/Safari)
    const acousticBase = telemetry.rmsStability
      ? Math.round(78 + Math.min(14, telemetry.rmsStability * 14))
      : 84;
    const fillerPenalty = Math.min(12, fillerWords.length * 2);
    const pausePenalty = Math.min(12, (telemetry.pauseCount || 0) * 3);
    const slipPenalty = Math.min(15, mispronouncedWords.length * 5);
    clarityScore = Math.max(
      45,
      Math.min(98, acousticBase - fillerPenalty - pausePenalty - slipPenalty)
    );
  }

  let encouragement = "Clear, steady delivery! Keep expressing your thoughts naturally.";
  if (fillerWords.length >= 3) {
    encouragement = `Good ideas! Try replacing '${fillerWords[0]}' with a calm half-second breath pause.`;
  } else if ((telemetry.pauseCount || 0) >= 2) {
    encouragement =
      "Your words were clear! Grouping words into 3–4 word phrases will help smooth out mid-sentence pauses.";
  } else if (wpm && wpm > 175) {
    encouragement =
      "Great energy! Slowing down by about 10% will let every syllable land with even stronger clarity.";
  }

  return {
    measured: true,
    sttConfidence: rawConfidence,
    clarityScore,
    wpm,
    durationSeconds: Number(durationSec.toFixed(1)),
    pauseCount: telemetry.pauseCount || 0,
    longPausesSeconds: telemetry.longPausesSeconds || [],
    fillerWords,
    repeatedWords,
    mispronouncedWords,
    difficultSounds: Array.from(soundGroups.values()),
    accentNote: accentMeta.philosophy,
    encouragement,
  };
}
