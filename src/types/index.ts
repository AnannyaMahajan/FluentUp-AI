export type EnglishLevel =
  | "Beginner"
  | "Elementary"
  | "Intermediate"
  | "Upper Intermediate"
  | "Advanced";

export type AccentTarget =
  | "Neutral / International English"
  | "American English"
  | "British English"
  | "Indian English";

export type CorrectionMode = "instant" | "end_of_session";

export type SessionMode = "daily_meeting" | "free_talk" | "roleplay";

export interface User {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

export interface UserProfile {
  userId: string;
  appName: string;
  englishLevel: EnglishLevel;
  primaryGoal: string;
  dailyGoalMinutes: number;
  targetAccent: AccentTarget;
  favoriteTopics: string[];
  correctionMode: CorrectionMode;
  preferredVoiceURI: string;
  onboardingCompleted: boolean;
  currentStreak: number;
  longestStreak: number;
  lastPracticeDate: string | null;
}

export type MistakeCategory =
  | "Grammar"
  | "Tense"
  | "Preposition"
  | "Sentence Formation"
  | "Word Usage"
  | "Repeated Words"
  | "Unnatural Expression"
  | "Common Speaking Mistake";

export interface GrammarCorrection {
  id?: string;
  category: MistakeCategory;
  userSaid: string;
  corrected: string;
  explanation: string;
  naturalAlternative: string;
  extraExample: string;
}

export interface MispronouncedWordInfo {
  word: string;
  spokenAs?: string;
  ipa: string;
  soundGroup: string;
  tip: string;
}

export interface DifficultSoundInfo {
  sound: string;
  ipa: string;
  words: string[];
  guidance: string;
}

export interface WordComparisonToken {
  targetWord: string;
  spokenWord: string | null;
  status: "matched" | "close" | "mispronounced" | "missing";
  similarity: number;
  ipa?: string;
  tip?: string;
}

export interface PronunciationAnalysis {
  measured: boolean;
  sttConfidence: number | null;
  clarityScore: number | null;
  targetMatchScore?: number | null;
  wpm: number | null;
  durationSeconds: number | null;
  pauseCount: number;
  longPausesSeconds: number[];
  fillerWords: string[];
  repeatedWords: string[];
  mispronouncedWords: MispronouncedWordInfo[];
  difficultSounds: DifficultSoundInfo[];
  wordComparison?: WordComparisonToken[];
  accentNote: string;
  encouragement: string;
}

export interface VoiceTelemetryPayload {
  usedMicrophone: boolean;
  sttConfidence: number | null;
  durationSeconds: number;
  pauseCount: number;
  longPausesSeconds: number[];
  rmsStability: number | null;
  voicedRatio: number | null;
}

export interface VocabularyHighlight {
  word: string;
  meaning: string;
  example: string;
  usedByUser?: boolean;
}

export interface SessionMessage {
  id: string;
  sessionId: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  inputMode?: "voice" | "text";
  corrections?: GrammarCorrection[];
  vocabularySuggestions?: VocabularyHighlight[];
  pronunciation?: PronunciationAnalysis | null;
  followUpPrompt?: string;
  ttsScript?: string;
}

export interface SessionReport {
  generatedAt: string;
  summary: string;
  strengths: string[];
  mistakes: GrammarCorrection[];
  newWordsLearned: VocabularyHighlight[];
  sentencesToPractice: Array<{
    whatYouSaid: string;
    naturalVersion: string;
    whyBetter: string;
  }>;
  pronunciationSummary: {
    measuredVoiceTurns: number;
    avgClarityScore: number | null;
    avgSttConfidence: number | null;
    avgWpm: number | null;
    totalFillerWords: number;
    totalUnnaturalPauses: number;
    wordsToPractice: MispronouncedWordInfo[];
    improvementsNoted: string[];
  };
  roleplayEvaluation?: {
    scenarioTitle: string;
    taskCompletion: string;
    politenessAndTone: string;
    confidenceNotes: string;
  };
  focusForTomorrow: string;
}

export interface SpeakingSession {
  id: string;
  userId: string;
  mode: SessionMode;
  scenarioId: string | null;
  topic: string;
  difficultyLevel: EnglishLevel;
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number;
  turnCount: number;
  voiceTurnCount: number;
  totalWordsSpoken: number;
  avgSttConfidence: number | null;
  avgClarityScore: number | null;
  avgWpm: number | null;
  fillerCount: number;
  pauseCount: number;
  grammarAccuracy: number | null;
  status: "active" | "completed";
  report: SessionReport | null;
}

export interface VocabularyItem {
  id: string;
  userId: string;
  assignedDate: string;
  word: string;
  phonetic: string;
  partOfSpeech: string;
  meaning: string;
  exampleSentence: string;
  everydayUsage: string;
  synonyms: string[];
  speakingChallenge: string;
  category: string;
  practiced: boolean;
  practiceTranscript: string | null;
  clarityScore: number | null;
}

export interface SentenceUpgradeItem {
  id: string;
  userId: string;
  assignedDate: string;
  basicSentence: string;
  naturalSentence: string;
  alternativeSentence: string;
  contextTag: string;
  whyItWorks: string;
  practiced: boolean;
  bestAccuracy: number | null;
  lastTranscript: string | null;
}

export interface PronunciationAttempt {
  id: string;
  userId: string;
  drillId: string;
  targetText: string;
  spokenTranscript: string;
  accentTarget: AccentTarget;
  attemptNumber: number;
  clarityScore: number;
  targetMatchScore: number;
  sttConfidence: number | null;
  wpm: number | null;
  pauseCount: number;
  fillerWords: string[];
  wordComparison: WordComparisonToken[];
  difficultSounds: DifficultSoundInfo[];
  createdAt: string;
}

export interface RoleplayScenario {
  id: string;
  title: string;
  category: string;
  aiRole: string;
  userRole: string;
  difficulty: EnglishLevel;
  description: string;
  openingLine: string;
  objectives: string[];
  usefulPhrases: string[];
  iconName: string;
  accentColor: string;
}

export interface DailyTopic {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  starterQuestion: string;
  situations: string[];
  suggestedVocab: string[];
}

export interface AIProviderStatus {
  configured: boolean;
  activeProvider: "gemini" | "openai" | "groq" | "anthropic" | null;
  availableProviders: Array<{
    id: "gemini" | "openai" | "groq" | "anthropic";
    name: string;
    configured: boolean;
    model: string;
    envVar: string;
  }>;
  serverTtsAvailable: boolean;
  serverSttAvailable: boolean;
}
