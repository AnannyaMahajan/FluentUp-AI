import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import {
  GrammarCorrection,
  PronunciationAttempt,
  SentenceUpgradeItem,
  SessionMessage,
  SessionMode,
  SessionReport,
  SpeakingSession,
  User,
  UserProfile,
  VocabularyItem,
} from "@/types";
import {
  SENTENCE_UPGRADES_BANK,
  VOCABULARY_BANK,
} from "@/lib/curriculum-data";

// Use Node 24's built-in node:sqlite via process.getBuiltinModule so Next.js bundler doesn't intercept it
type SQLiteStatement = {
  run: (...params: unknown[]) => { changes: number; lastInsertRowid: number | bigint };
  get: (...params: unknown[]) => Record<string, unknown> | undefined;
  all: (...params: unknown[]) => Array<Record<string, unknown>>;
};

type SQLiteDatabase = {
  exec: (sql: string) => void;
  prepare: (sql: string) => SQLiteStatement;
};

declare global {
  // eslint-disable-next-line no-var
  var __fluentupDb: SQLiteDatabase | undefined;
}

function openDatabase(): SQLiteDatabase {
  if (global.__fluentupDb) {
    return global.__fluentupDb;
  }

  let dataDir = process.env.VERCEL
    ? path.join(os.tmpdir(), "fluentup-data")
    : path.join(process.cwd(), "data");
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
  } catch {
    dataDir = path.join(os.tmpdir(), "fluentup-data");
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
  }

  const dbPath = path.join(dataDir, "fluentup.sqlite");
  const sqliteModule = (
    process as unknown as {
      getBuiltinModule: (id: string) => { DatabaseSync: new (p: string) => SQLiteDatabase };
    }
  ).getBuiltinModule("node:sqlite");

  const db = new sqliteModule.DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      app_name TEXT NOT NULL DEFAULT 'FluentUp AI',
      english_level TEXT NOT NULL DEFAULT 'Intermediate',
      primary_goal TEXT NOT NULL DEFAULT 'Speak naturally & confidently every day',
      daily_goal_minutes INTEGER NOT NULL DEFAULT 15,
      target_accent TEXT NOT NULL DEFAULT 'Neutral / International English',
      favorite_topics_json TEXT NOT NULL DEFAULT '["Technology & AI","Everyday Life","Career & Interviews"]',
      correction_mode TEXT NOT NULL DEFAULT 'instant',
      preferred_voice_uri TEXT NOT NULL DEFAULT '',
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      current_streak INTEGER NOT NULL DEFAULT 0,
      longest_streak INTEGER NOT NULL DEFAULT 0,
      last_practice_date TEXT
    );

    CREATE TABLE IF NOT EXISTS runtime_settings (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      preferred_provider TEXT NOT NULL DEFAULT 'auto',
      gemini_api_key TEXT NOT NULL DEFAULT '',
      openai_api_key TEXT NOT NULL DEFAULT '',
      groq_api_key TEXT NOT NULL DEFAULT '',
      anthropic_api_key TEXT NOT NULL DEFAULT '',
      elevenlabs_api_key TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mode TEXT NOT NULL,
      scenario_id TEXT,
      topic TEXT NOT NULL,
      difficulty_level TEXT NOT NULL,
      started_at TEXT NOT NULL,
      ended_at TEXT,
      duration_seconds INTEGER NOT NULL DEFAULT 0,
      turn_count INTEGER NOT NULL DEFAULT 0,
      voice_turn_count INTEGER NOT NULL DEFAULT 0,
      total_words_spoken INTEGER NOT NULL DEFAULT 0,
      avg_stt_confidence REAL,
      avg_clarity_score REAL,
      avg_wpm REAL,
      filler_count INTEGER NOT NULL DEFAULT 0,
      pause_count INTEGER NOT NULL DEFAULT 0,
      grammar_accuracy REAL,
      status TEXT NOT NULL DEFAULT 'active',
      report_json TEXT
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      input_mode TEXT,
      corrections_json TEXT,
      vocab_json TEXT,
      pronunciation_json TEXT,
      follow_up_prompt TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mistakes (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      session_id TEXT REFERENCES sessions(id) ON DELETE SET NULL,
      category TEXT NOT NULL,
      user_said TEXT NOT NULL,
      corrected TEXT NOT NULL,
      explanation TEXT NOT NULL,
      natural_alternative TEXT NOT NULL,
      extra_example TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS daily_vocabulary (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      assigned_date TEXT NOT NULL,
      word TEXT NOT NULL,
      phonetic TEXT NOT NULL,
      part_of_speech TEXT NOT NULL,
      meaning TEXT NOT NULL,
      example_sentence TEXT NOT NULL,
      everyday_usage TEXT NOT NULL,
      synonyms_json TEXT NOT NULL,
      speaking_challenge TEXT NOT NULL,
      category TEXT NOT NULL,
      practiced INTEGER NOT NULL DEFAULT 0,
      practice_transcript TEXT,
      clarity_score REAL,
      UNIQUE(user_id, word)
    );

    CREATE TABLE IF NOT EXISTS daily_upgrades (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      assigned_date TEXT NOT NULL,
      basic_sentence TEXT NOT NULL,
      natural_sentence TEXT NOT NULL,
      alternative_sentence TEXT NOT NULL,
      context_tag TEXT NOT NULL,
      why_it_works TEXT NOT NULL,
      practiced INTEGER NOT NULL DEFAULT 0,
      best_accuracy REAL,
      last_transcript TEXT,
      UNIQUE(user_id, basic_sentence)
    );

    CREATE TABLE IF NOT EXISTS pronunciation_attempts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      drill_id TEXT NOT NULL,
      target_text TEXT NOT NULL,
      spoken_transcript TEXT NOT NULL,
      accent_target TEXT NOT NULL,
      attempt_number INTEGER NOT NULL,
      clarity_score REAL NOT NULL,
      target_match_score REAL NOT NULL,
      stt_confidence REAL,
      wpm REAL,
      pause_count INTEGER NOT NULL DEFAULT 0,
      filler_words_json TEXT NOT NULL DEFAULT '[]',
      word_comparison_json TEXT NOT NULL DEFAULT '[]',
      difficult_sounds_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );
  `);

  global.__fluentupDb = db;
  return db;
}

export function getDb(): SQLiteDatabase {
  return openDatabase();
}

export function todayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function yesterdayDateString(fromDate: string): string {
  const [y, m, d] = fromDate.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
    dt.getDate()
  ).padStart(2, "0")}`;
}

// ============================================================================
// Users & Profiles
// ============================================================================

export function createUserAccount(
  email: string,
  name: string,
  passwordHash: string,
  salt: string
): User {
  const db = getDb();
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const normalizedEmail = email.trim().toLowerCase();

  db.prepare(
    `INSERT INTO users (id, email, name, password_hash, salt, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id, normalizedEmail, name.trim(), passwordHash, salt, createdAt);

  db.prepare(
    `INSERT INTO profiles (user_id) VALUES (?)`
  ).run(id);

  db.prepare(
    `INSERT INTO runtime_settings (user_id) VALUES (?)`
  ).run(id);

  return { id, email: normalizedEmail, name: name.trim(), createdAt };
}

export function findUserByEmail(email: string): {
  user: User;
  passwordHash: string;
  salt: string;
} | null {
  const db = getDb();
  const row = db
    .prepare(`SELECT * FROM users WHERE email = ?`)
    .get(email.trim().toLowerCase());
  if (!row) return null;
  return {
    user: {
      id: String(row.id),
      email: String(row.email),
      name: String(row.name),
      createdAt: String(row.created_at),
    },
    passwordHash: String(row.password_hash),
    salt: String(row.salt),
  };
}

export function findUserById(userId: string): User | null {
  const db = getDb();
  const row = db.prepare(`SELECT * FROM users WHERE id = ?`).get(userId);
  if (!row) return null;
  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    createdAt: String(row.created_at),
  };
}

export function ensureServerlessUserRestored(
  user: User,
  profileSnapshot?: Partial<UserProfile>
): void {
  const db = getDb();
  const existing = db.prepare(`SELECT id FROM users WHERE id = ?`).get(user.id);
  if (existing) return;

  db.prepare(
    `INSERT OR IGNORE INTO users (id, email, name, password_hash, salt, created_at)
     VALUES (?, ?, ?, 'serverless-restored', 'restored', ?)`
  ).run(user.id, user.email, user.name, user.createdAt || new Date().toISOString());

  db.prepare(
    `INSERT OR IGNORE INTO profiles (
      user_id, app_name, english_level, primary_goal, daily_goal_minutes,
      target_accent, favorite_topics_json, correction_mode, onboarding_completed
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    user.id,
    profileSnapshot?.appName || "FluentUp AI",
    profileSnapshot?.englishLevel || "Intermediate",
    profileSnapshot?.primaryGoal || "Speak naturally & confidently every day",
    profileSnapshot?.dailyGoalMinutes || 15,
    profileSnapshot?.targetAccent || "Neutral / International English",
    JSON.stringify(
      profileSnapshot?.favoriteTopics || [
        "Everyday Life",
        "Technology & AI",
        "Career & Interviews",
      ]
    ),
    profileSnapshot?.correctionMode || "instant",
    profileSnapshot?.onboardingCompleted ? 1 : 0
  );

  db.prepare(`INSERT OR IGNORE INTO runtime_settings (user_id) VALUES (?)`).run(
    user.id
  );
}

export function getUserProfile(userId: string): UserProfile | null {
  const db = getDb();
  const row = db.prepare(`SELECT * FROM profiles WHERE user_id = ?`).get(userId);
  if (!row) return null;
  return {
    userId: String(row.user_id),
    appName: String(row.app_name || "FluentUp AI"),
    englishLevel: row.english_level as UserProfile["englishLevel"],
    primaryGoal: String(row.primary_goal),
    dailyGoalMinutes: Number(row.daily_goal_minutes),
    targetAccent: row.target_accent as UserProfile["targetAccent"],
    favoriteTopics: JSON.parse(String(row.favorite_topics_json || "[]")),
    correctionMode: row.correction_mode as UserProfile["correctionMode"],
    preferredVoiceURI: String(row.preferred_voice_uri || ""),
    onboardingCompleted: Boolean(row.onboarding_completed),
    currentStreak: Number(row.current_streak || 0),
    longestStreak: Number(row.longest_streak || 0),
    lastPracticeDate: row.last_practice_date ? String(row.last_practice_date) : null,
  };
}

export function updateUserProfile(
  userId: string,
  updates: Partial<Omit<UserProfile, "userId">> & { name?: string }
): UserProfile | null {
  const db = getDb();
  const current = getUserProfile(userId);
  if (!current) return null;

  if (updates.name && updates.name.trim()) {
    db.prepare(`UPDATE users SET name = ? WHERE id = ?`).run(updates.name.trim(), userId);
  }

  const next: UserProfile = {
    userId,
    appName: updates.appName !== undefined ? updates.appName : current.appName,
    englishLevel:
      updates.englishLevel !== undefined
        ? updates.englishLevel
        : current.englishLevel,
    primaryGoal:
      updates.primaryGoal !== undefined
        ? updates.primaryGoal
        : current.primaryGoal,
    dailyGoalMinutes:
      updates.dailyGoalMinutes !== undefined
        ? updates.dailyGoalMinutes
        : current.dailyGoalMinutes,
    targetAccent:
      updates.targetAccent !== undefined
        ? updates.targetAccent
        : current.targetAccent,
    favoriteTopics:
      updates.favoriteTopics !== undefined
        ? updates.favoriteTopics
        : current.favoriteTopics,
    correctionMode:
      updates.correctionMode !== undefined
        ? updates.correctionMode
        : current.correctionMode,
    preferredVoiceURI:
      updates.preferredVoiceURI !== undefined
        ? updates.preferredVoiceURI
        : current.preferredVoiceURI,
    onboardingCompleted:
      updates.onboardingCompleted !== undefined
        ? updates.onboardingCompleted
        : current.onboardingCompleted,
    currentStreak: current.currentStreak,
    longestStreak: current.longestStreak,
    lastPracticeDate: current.lastPracticeDate,
  };

  db.prepare(
    `UPDATE profiles SET
      app_name = ?,
      english_level = ?,
      primary_goal = ?,
      daily_goal_minutes = ?,
      target_accent = ?,
      favorite_topics_json = ?,
      correction_mode = ?,
      preferred_voice_uri = ?,
      onboarding_completed = ?
     WHERE user_id = ?`
  ).run(
    next.appName,
    next.englishLevel,
    next.primaryGoal,
    next.dailyGoalMinutes,
    next.targetAccent,
    JSON.stringify(next.favoriteTopics),
    next.correctionMode,
    next.preferredVoiceURI,
    next.onboardingCompleted ? 1 : 0,
    userId
  );

  return getUserProfile(userId);
}

export function recordPracticeActivityForStreak(userId: string): void {
  const db = getDb();
  const profile = getUserProfile(userId);
  if (!profile) return;

  const today = todayDateString();
  if (profile.lastPracticeDate === today) {
    return;
  }

  let newStreak = 1;
  if (profile.lastPracticeDate === yesterdayDateString(today)) {
    newStreak = profile.currentStreak + 1;
  }
  const newLongest = Math.max(profile.longestStreak, newStreak);

  db.prepare(
    `UPDATE profiles SET current_streak = ?, longest_streak = ?, last_practice_date = ? WHERE user_id = ?`
  ).run(newStreak, newLongest, today, userId);
}

export interface UserRuntimeKeys {
  preferredProvider: string;
  geminiApiKey: string;
  openaiApiKey: string;
  groqApiKey: string;
  anthropicApiKey: string;
  elevenlabsApiKey: string;
}

export function getUserRuntimeKeys(userId: string): UserRuntimeKeys {
  const db = getDb();
  let row = db
    .prepare(`SELECT * FROM runtime_settings WHERE user_id = ?`)
    .get(userId);
  if (!row) {
    db.prepare(`INSERT INTO runtime_settings (user_id) VALUES (?)`).run(userId);
    row = db.prepare(`SELECT * FROM runtime_settings WHERE user_id = ?`).get(userId);
  }
  return {
    preferredProvider: String(row?.preferred_provider || "auto"),
    geminiApiKey: String(row?.gemini_api_key || ""),
    openaiApiKey: String(row?.openai_api_key || ""),
    groqApiKey: String(row?.groq_api_key || ""),
    anthropicApiKey: String(row?.anthropic_api_key || ""),
    elevenlabsApiKey: String(row?.elevenlabs_api_key || ""),
  };
}

export function updateUserRuntimeKeys(
  userId: string,
  updates: Partial<UserRuntimeKeys>
): void {
  const db = getDb();
  const current = getUserRuntimeKeys(userId);
  const next = { ...current, ...updates };
  db.prepare(
    `UPDATE runtime_settings SET
      preferred_provider = ?,
      gemini_api_key = ?,
      openai_api_key = ?,
      groq_api_key = ?,
      anthropic_api_key = ?,
      elevenlabs_api_key = ?
     WHERE user_id = ?`
  ).run(
    next.preferredProvider,
    next.geminiApiKey,
    next.openaiApiKey,
    next.groqApiKey,
    next.anthropicApiKey,
    next.elevenlabsApiKey,
    userId
  );
}

// ============================================================================
// Daily Vocabulary & Sentence Upgrades
// ============================================================================

export function getOrGenerateDailyVocabulary(userId: string): VocabularyItem[] {
  const db = getDb();
  const today = todayDateString();

  const existingToday = db
    .prepare(
      `SELECT * FROM daily_vocabulary WHERE user_id = ? AND assigned_date = ? ORDER BY rowid ASC`
    )
    .all(userId, today);

  if (existingToday.length >= 5) {
    return existingToday.map(mapVocabRow);
  }

  // Find words not yet assigned to this user
  const allAssignedWords = new Set(
    db
      .prepare(`SELECT word FROM daily_vocabulary WHERE user_id = ?`)
      .all(userId)
      .map((r) => String(r.word).toLowerCase())
  );

  const available = VOCABULARY_BANK.filter(
    (item) => !allAssignedWords.has(item.word.toLowerCase())
  );

  const pool = available.length >= 6 ? available : VOCABULARY_BANK;
  const toAssign = pool.slice(0, 6);

  const insertStmt = db.prepare(
    `INSERT OR IGNORE INTO daily_vocabulary (
      id, user_id, assigned_date, word, phonetic, part_of_speech, meaning,
      example_sentence, everyday_usage, synonyms_json, speaking_challenge, category
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const item of toAssign) {
    insertStmt.run(
      crypto.randomUUID(),
      userId,
      today,
      item.word,
      item.phonetic,
      item.partOfSpeech,
      item.meaning,
      item.exampleSentence,
      item.everydayUsage,
      JSON.stringify(item.synonyms),
      item.speakingChallenge,
      item.category
    );
  }

  const rows = db
    .prepare(
      `SELECT * FROM daily_vocabulary WHERE user_id = ? AND assigned_date = ? ORDER BY rowid ASC`
    )
    .all(userId, today);

  if (rows.length > 0) {
    return rows.map(mapVocabRow);
  }

  // Fallback if all words in bank were already assigned earlier
  return db
    .prepare(`SELECT * FROM daily_vocabulary WHERE user_id = ? ORDER BY rowid DESC LIMIT 6`)
    .all(userId)
    .map(mapVocabRow);
}

export function getAllUserVocabulary(userId: string): VocabularyItem[] {
  const db = getDb();
  return db
    .prepare(`SELECT * FROM daily_vocabulary WHERE user_id = ? ORDER BY assigned_date DESC, rowid ASC`)
    .all(userId)
    .map(mapVocabRow);
}

export function addCustomVocabularyItems(
  userId: string,
  items: Array<{
    word: string;
    phonetic: string;
    partOfSpeech: string;
    meaning: string;
    exampleSentence: string;
    everydayUsage: string;
    synonyms: string[];
    speakingChallenge: string;
    category: string;
  }>
): VocabularyItem[] {
  const db = getDb();
  const today = todayDateString();
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO daily_vocabulary (
      id, user_id, assigned_date, word, phonetic, part_of_speech, meaning,
      example_sentence, everyday_usage, synonyms_json, speaking_challenge, category
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const item of items) {
    stmt.run(
      crypto.randomUUID(),
      userId,
      today,
      item.word,
      item.phonetic,
      item.partOfSpeech,
      item.meaning,
      item.exampleSentence,
      item.everydayUsage,
      JSON.stringify(item.synonyms),
      item.speakingChallenge,
      item.category
    );
  }
  return getOrGenerateDailyVocabulary(userId);
}

export function markVocabularyPracticed(
  userId: string,
  vocabId: string,
  transcript: string,
  clarityScore: number | null,
  targetWord?: string
): VocabularyItem | null {
  const db = getDb();
  getOrGenerateDailyVocabulary(userId);

  let row = db
    .prepare(`SELECT * FROM daily_vocabulary WHERE id = ? AND user_id = ?`)
    .get(vocabId, userId);

  if (!row && targetWord) {
    row = db
      .prepare(
        `SELECT * FROM daily_vocabulary WHERE LOWER(word) = LOWER(?) AND user_id = ?`
      )
      .get(targetWord, userId);
  }

  const resolvedId = row ? String(row.id) : vocabId;

  db.prepare(
    `UPDATE daily_vocabulary
     SET practiced = 1, practice_transcript = ?, clarity_score = ?
     WHERE id = ? AND user_id = ?`
  ).run(transcript, clarityScore, resolvedId, userId);

  recordPracticeActivityForStreak(userId);

  const updated = db
    .prepare(`SELECT * FROM daily_vocabulary WHERE id = ? AND user_id = ?`)
    .get(resolvedId, userId);
  return updated ? mapVocabRow(updated) : null;
}

function mapVocabRow(row: Record<string, unknown>): VocabularyItem {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    assignedDate: String(row.assigned_date),
    word: String(row.word),
    phonetic: String(row.phonetic),
    partOfSpeech: String(row.part_of_speech),
    meaning: String(row.meaning),
    exampleSentence: String(row.example_sentence),
    everydayUsage: String(row.everyday_usage),
    synonyms: JSON.parse(String(row.synonyms_json || "[]")),
    speakingChallenge: String(row.speaking_challenge),
    category: String(row.category),
    practiced: Boolean(row.practiced),
    practiceTranscript: row.practice_transcript ? String(row.practice_transcript) : null,
    clarityScore: row.clarity_score !== null && row.clarity_score !== undefined ? Number(row.clarity_score) : null,
  };
}

export function getOrGenerateDailyUpgrades(userId: string): SentenceUpgradeItem[] {
  const db = getDb();
  const today = todayDateString();

  const existingToday = db
    .prepare(
      `SELECT * FROM daily_upgrades WHERE user_id = ? AND assigned_date = ? ORDER BY rowid ASC`
    )
    .all(userId, today);

  if (existingToday.length >= 5) {
    return existingToday.map(mapUpgradeRow);
  }

  const assignedSet = new Set(
    db
      .prepare(`SELECT basic_sentence FROM daily_upgrades WHERE user_id = ?`)
      .all(userId)
      .map((r) => String(r.basic_sentence).toLowerCase())
  );

  const available = SENTENCE_UPGRADES_BANK.filter(
    (u) => !assignedSet.has(u.basicSentence.toLowerCase())
  );
  const pool = available.length >= 5 ? available : SENTENCE_UPGRADES_BANK;
  const selected = pool.slice(0, 5);

  const stmt = db.prepare(
    `INSERT OR IGNORE INTO daily_upgrades (
      id, user_id, assigned_date, basic_sentence, natural_sentence,
      alternative_sentence, context_tag, why_it_works
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const item of selected) {
    stmt.run(
      crypto.randomUUID(),
      userId,
      today,
      item.basicSentence,
      item.naturalSentence,
      item.alternativeSentence,
      item.contextTag,
      item.whyItWorks
    );
  }

  const rows = db
    .prepare(
      `SELECT * FROM daily_upgrades WHERE user_id = ? AND assigned_date = ? ORDER BY rowid ASC`
    )
    .all(userId, today);

  if (rows.length > 0) {
    return rows.map(mapUpgradeRow);
  }

  return db
    .prepare(`SELECT * FROM daily_upgrades WHERE user_id = ? ORDER BY rowid DESC LIMIT 5`)
    .all(userId)
    .map(mapUpgradeRow);
}

export function markUpgradePracticed(
  userId: string,
  upgradeId: string,
  transcript: string,
  accuracy: number,
  targetSentence?: string
): SentenceUpgradeItem | null {
  const db = getDb();
  getOrGenerateDailyUpgrades(userId);

  let existing = db
    .prepare(`SELECT * FROM daily_upgrades WHERE id = ? AND user_id = ?`)
    .get(upgradeId, userId);
  if (!existing && targetSentence) {
    existing = db
      .prepare(
        `SELECT * FROM daily_upgrades WHERE LOWER(natural_sentence) = LOWER(?) AND user_id = ?`
      )
      .get(targetSentence, userId);
  }
  if (!existing) return null;

  const resolvedId = String(existing.id);
  const prevBest =
    existing.best_accuracy !== null && existing.best_accuracy !== undefined
      ? Number(existing.best_accuracy)
      : 0;
  const nextBest = Math.max(prevBest, accuracy);

  db.prepare(
    `UPDATE daily_upgrades
     SET practiced = 1, best_accuracy = ?, last_transcript = ?
     WHERE id = ? AND user_id = ?`
  ).run(nextBest, transcript, resolvedId, userId);

  recordPracticeActivityForStreak(userId);

  const updated = db
    .prepare(`SELECT * FROM daily_upgrades WHERE id = ? AND user_id = ?`)
    .get(resolvedId, userId);
  return updated ? mapUpgradeRow(updated) : null;
}

function mapUpgradeRow(row: Record<string, unknown>): SentenceUpgradeItem {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    assignedDate: String(row.assigned_date),
    basicSentence: String(row.basic_sentence),
    naturalSentence: String(row.natural_sentence),
    alternativeSentence: String(row.alternative_sentence),
    contextTag: String(row.context_tag),
    whyItWorks: String(row.why_it_works),
    practiced: Boolean(row.practiced),
    bestAccuracy:
      row.best_accuracy !== null && row.best_accuracy !== undefined
        ? Number(row.best_accuracy)
        : null,
    lastTranscript: row.last_transcript ? String(row.last_transcript) : null,
  };
}

// ============================================================================
// Speaking Sessions & Messages
// ============================================================================

export function createSpeakingSession(params: {
  userId: string;
  mode: SessionMode;
  scenarioId?: string | null;
  topic: string;
  difficultyLevel: UserProfile["englishLevel"];
  initialAssistantGreeting: string;
}): { session: SpeakingSession; messages: SessionMessage[] } {
  const db = getDb();
  const sessionId = crypto.randomUUID();
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO sessions (
      id, user_id, mode, scenario_id, topic, difficulty_level, started_at, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'active')`
  ).run(
    sessionId,
    params.userId,
    params.mode,
    params.scenarioId || null,
    params.topic,
    params.difficultyLevel,
    now
  );

  const greetingMsgId = crypto.randomUUID();
  db.prepare(
    `INSERT INTO messages (id, session_id, role, content, created_at)
     VALUES (?, ?, 'assistant', ?, ?)`
  ).run(greetingMsgId, sessionId, params.initialAssistantGreeting, now);

  const session = getSessionById(sessionId, params.userId)!;
  const messages = getSessionMessages(sessionId);
  return { session, messages };
}

export function getSessionById(sessionId: string, userId: string): SpeakingSession | null {
  const db = getDb();
  const row = db
    .prepare(`SELECT * FROM sessions WHERE id = ? AND user_id = ?`)
    .get(sessionId, userId);
  return row ? mapSessionRow(row) : null;
}

export function ensureServerlessSessionHydrated(params: {
  sessionId: string;
  userId: string;
  mode?: SessionMode;
  scenarioId?: string | null;
  topic?: string;
  difficultyLevel: UserProfile["englishLevel"];
  clientHistory?: Array<{ role: "user" | "assistant"; content: string }>;
}): SpeakingSession {
  const existing = getSessionById(params.sessionId, params.userId);
  if (existing) return existing;

  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT OR IGNORE INTO sessions (
      id, user_id, mode, scenario_id, topic, difficulty_level, started_at, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'active')`
  ).run(
    params.sessionId,
    params.userId,
    params.mode || "daily_meeting",
    params.scenarioId || null,
    params.topic || "Everyday Conversation",
    params.difficultyLevel,
    now
  );

  if (Array.isArray(params.clientHistory) && params.clientHistory.length > 0) {
    const stmt = db.prepare(
      `INSERT INTO messages (id, session_id, role, content, created_at)
       VALUES (?, ?, ?, ?, ?)`
    );
    params.clientHistory.forEach((m, idx) => {
      if (m && (m.role === "user" || m.role === "assistant") && m.content) {
        const ts = new Date(Date.now() - (params.clientHistory!.length - idx) * 1000).toISOString();
        stmt.run(crypto.randomUUID(), params.sessionId, m.role, String(m.content), ts);
      }
    });
  }

  return getSessionById(params.sessionId, params.userId)!;
}

export function listUserSessions(userId: string, limit = 50): SpeakingSession[] {
  const db = getDb();
  return db
    .prepare(
      `SELECT * FROM sessions WHERE user_id = ? ORDER BY started_at DESC LIMIT ?`
    )
    .all(userId, limit)
    .map(mapSessionRow);
}

export function getSessionMessages(sessionId: string): SessionMessage[] {
  const db = getDb();
  const rows = db
    .prepare(`SELECT * FROM messages WHERE session_id = ? ORDER BY created_at ASC, rowid ASC`)
    .all(sessionId);
  return rows.map((row) => ({
    id: String(row.id),
    sessionId: String(row.session_id),
    role: row.role as "user" | "assistant",
    content: String(row.content),
    createdAt: String(row.created_at),
    inputMode: row.input_mode ? (row.input_mode as "voice" | "text") : undefined,
    corrections: row.corrections_json ? JSON.parse(String(row.corrections_json)) : undefined,
    vocabularySuggestions: row.vocab_json ? JSON.parse(String(row.vocab_json)) : undefined,
    pronunciation: row.pronunciation_json
      ? JSON.parse(String(row.pronunciation_json))
      : undefined,
    followUpPrompt: row.follow_up_prompt ? String(row.follow_up_prompt) : undefined,
    ttsScript: row.follow_up_prompt ? String(row.follow_up_prompt) : undefined,
  }));
}

export function appendSessionTurn(params: {
  sessionId: string;
  userId: string;
  userContent: string;
  inputMode: "voice" | "text";
  userCorrections: GrammarCorrection[];
  userPronunciation: SessionMessage["pronunciation"];
  assistantContent: string;
  assistantTtsScript?: string;
  vocabSuggestions: SessionMessage["vocabularySuggestions"];
  elapsedSeconds: number;
}): { userMsg: SessionMessage; assistantMsg: SessionMessage; session: SpeakingSession } {
  const db = getDb();
  const nowUser = new Date().toISOString();
  const nowAssistant = new Date(Date.now() + 5).toISOString();

  const userMsgId = crypto.randomUUID();
  db.prepare(
    `INSERT INTO messages (
      id, session_id, role, content, input_mode, corrections_json, pronunciation_json, created_at
    ) VALUES (?, ?, 'user', ?, ?, ?, ?, ?)`
  ).run(
    userMsgId,
    params.sessionId,
    params.userContent,
    params.inputMode,
    JSON.stringify(params.userCorrections || []),
    params.userPronunciation ? JSON.stringify(params.userPronunciation) : null,
    nowUser
  );

  // Store individual grammar mistakes for long-term tracking
  const insertMistake = db.prepare(
    `INSERT INTO mistakes (
      id, user_id, session_id, category, user_said, corrected,
      explanation, natural_alternative, extra_example, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const c of params.userCorrections || []) {
    insertMistake.run(
      crypto.randomUUID(),
      params.userId,
      params.sessionId,
      c.category,
      c.userSaid,
      c.corrected,
      c.explanation,
      c.naturalAlternative,
      c.extraExample,
      nowUser
    );
  }

  const assistantMsgId = crypto.randomUUID();
  db.prepare(
    `INSERT INTO messages (
      id, session_id, role, content, vocab_json, follow_up_prompt, created_at
    ) VALUES (?, ?, 'assistant', ?, ?, ?, ?)`
  ).run(
    assistantMsgId,
    params.sessionId,
    params.assistantContent,
    params.vocabSuggestions ? JSON.stringify(params.vocabSuggestions) : null,
    params.assistantTtsScript || null,
    nowAssistant
  );

  // Recompute truthful aggregate session metrics from actual user messages
  const allMessages = getSessionMessages(params.sessionId);
  const userMsgs = allMessages.filter((m) => m.role === "user");
  const voiceMsgs = userMsgs.filter(
    (m) => m.inputMode === "voice" && m.pronunciation?.measured
  );

  const totalWords = userMsgs.reduce(
    (sum, m) => sum + m.content.trim().split(/\s+/).filter(Boolean).length,
    0
  );

  const sttValues = voiceMsgs
    .map((m) => m.pronunciation?.sttConfidence)
    .filter((v): v is number => typeof v === "number");
  const avgStt =
    sttValues.length > 0
      ? Math.round(sttValues.reduce((a, b) => a + b, 0) / sttValues.length)
      : null;

  const clarityValues = voiceMsgs
    .map((m) => m.pronunciation?.clarityScore)
    .filter((v): v is number => typeof v === "number");
  const avgClarity =
    clarityValues.length > 0
      ? Math.round(clarityValues.reduce((a, b) => a + b, 0) / clarityValues.length)
      : null;

  const wpmValues = voiceMsgs
    .map((m) => m.pronunciation?.wpm)
    .filter((v): v is number => typeof v === "number" && v > 0);
  const avgWpm =
    wpmValues.length > 0
      ? Math.round(wpmValues.reduce((a, b) => a + b, 0) / wpmValues.length)
      : null;

  const fillerCount = userMsgs.reduce(
    (sum, m) => sum + (m.pronunciation?.fillerWords?.length || 0),
    0
  );
  const pauseCount = voiceMsgs.reduce(
    (sum, m) => sum + (m.pronunciation?.pauseCount || 0),
    0
  );

  // Grammar accuracy based on actual sentence count vs mistake count
  const totalSentences = Math.max(
    userMsgs.length,
    userMsgs.reduce(
      (sum, m) => sum + m.content.split(/[.!?]+/).filter((s) => s.trim().length > 2).length,
      0
    )
  );
  const totalMistakes = userMsgs.reduce(
    (sum, m) => sum + (m.corrections?.length || 0),
    0
  );
  const grammarAccuracy =
    userMsgs.length > 0
      ? Math.max(
          40,
          Math.min(100, Math.round(((totalSentences - Math.min(totalSentences * 0.6, totalMistakes * 0.65)) / totalSentences) * 100))
        )
      : null;

  db.prepare(
    `UPDATE sessions SET
      duration_seconds = MAX(duration_seconds, ?),
      turn_count = ?,
      voice_turn_count = ?,
      total_words_spoken = ?,
      avg_stt_confidence = ?,
      avg_clarity_score = ?,
      avg_wpm = ?,
      filler_count = ?,
      pause_count = ?,
      grammar_accuracy = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    Math.max(1, Math.round(params.elapsedSeconds)),
    userMsgs.length,
    voiceMsgs.length,
    totalWords,
    avgStt,
    avgClarity,
    avgWpm,
    fillerCount,
    pauseCount,
    grammarAccuracy,
    params.sessionId,
    params.userId
  );

  recordPracticeActivityForStreak(params.userId);

  const updatedMessages = getSessionMessages(params.sessionId);
  const userMsg = updatedMessages.find((m) => m.id === userMsgId)!;
  const assistantMsg = updatedMessages.find((m) => m.id === assistantMsgId)!;
  const session = getSessionById(params.sessionId, params.userId)!;

  return { userMsg, assistantMsg, session };
}

export function completeSessionWithReport(
  sessionId: string,
  userId: string,
  durationSeconds: number,
  report: SessionReport
): SpeakingSession | null {
  const db = getDb();
  const endedAt = new Date().toISOString();

  db.prepare(
    `UPDATE sessions SET
      ended_at = ?,
      duration_seconds = MAX(duration_seconds, ?),
      status = 'completed',
      report_json = ?
     WHERE id = ? AND user_id = ?`
  ).run(endedAt, Math.round(durationSeconds), JSON.stringify(report), sessionId, userId);

  const session = getSessionById(sessionId, userId);
  if (session && session.turnCount > 0) {
    recordPracticeActivityForStreak(userId);
  }
  return session;
}

function mapSessionRow(row: Record<string, unknown>): SpeakingSession {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    mode: row.mode as SessionMode,
    scenarioId: row.scenario_id ? String(row.scenario_id) : null,
    topic: String(row.topic),
    difficultyLevel: row.difficulty_level as UserProfile["englishLevel"],
    startedAt: String(row.started_at),
    endedAt: row.ended_at ? String(row.ended_at) : null,
    durationSeconds: Number(row.duration_seconds || 0),
    turnCount: Number(row.turn_count || 0),
    voiceTurnCount: Number(row.voice_turn_count || 0),
    totalWordsSpoken: Number(row.total_words_spoken || 0),
    avgSttConfidence:
      row.avg_stt_confidence !== null && row.avg_stt_confidence !== undefined
        ? Number(row.avg_stt_confidence)
        : null,
    avgClarityScore:
      row.avg_clarity_score !== null && row.avg_clarity_score !== undefined
        ? Number(row.avg_clarity_score)
        : null,
    avgWpm:
      row.avg_wpm !== null && row.avg_wpm !== undefined ? Number(row.avg_wpm) : null,
    fillerCount: Number(row.filler_count || 0),
    pauseCount: Number(row.pause_count || 0),
    grammarAccuracy:
      row.grammar_accuracy !== null && row.grammar_accuracy !== undefined
        ? Number(row.grammar_accuracy)
        : null,
    status: row.status as "active" | "completed",
    report: row.report_json ? JSON.parse(String(row.report_json)) : null,
  };
}

// ============================================================================
// Mistakes & Pronunciation Attempts
// ============================================================================

export function getRecentMistakes(userId: string, limit = 25): Array<GrammarCorrection & { createdAt: string }> {
  const db = getDb();
  return db
    .prepare(`SELECT * FROM mistakes WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`)
    .all(userId, limit)
    .map((r) => ({
      id: String(r.id),
      category: r.category as GrammarCorrection["category"],
      userSaid: String(r.user_said),
      corrected: String(r.corrected),
      explanation: String(r.explanation),
      naturalAlternative: String(r.natural_alternative),
      extraExample: String(r.extra_example),
      createdAt: String(r.created_at),
    }));
}

export function savePronunciationAttempt(
  params: Omit<PronunciationAttempt, "id" | "createdAt" | "attemptNumber">
): PronunciationAttempt {
  const db = getDb();
  const prevRow = db
    .prepare(
      `SELECT COUNT(*) as cnt FROM pronunciation_attempts WHERE user_id = ? AND drill_id = ?`
    )
    .get(params.userId, params.drillId);
  const attemptNumber = Number(prevRow?.cnt || 0) + 1;
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  db.prepare(
    `INSERT INTO pronunciation_attempts (
      id, user_id, drill_id, target_text, spoken_transcript, accent_target,
      attempt_number, clarity_score, target_match_score, stt_confidence, wpm,
      pause_count, filler_words_json, word_comparison_json, difficult_sounds_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    params.userId,
    params.drillId,
    params.targetText,
    params.spokenTranscript,
    params.accentTarget,
    attemptNumber,
    params.clarityScore,
    params.targetMatchScore,
    params.sttConfidence,
    params.wpm,
    params.pauseCount,
    JSON.stringify(params.fillerWords),
    JSON.stringify(params.wordComparison),
    JSON.stringify(params.difficultSounds),
    createdAt
  );

  recordPracticeActivityForStreak(params.userId);

  return {
    ...params,
    id,
    attemptNumber,
    createdAt,
  };
}

export function getPronunciationAttempts(
  userId: string,
  drillId?: string
): PronunciationAttempt[] {
  const db = getDb();
  const rows = drillId
    ? db
        .prepare(
          `SELECT * FROM pronunciation_attempts WHERE user_id = ? AND drill_id = ? ORDER BY attempt_number ASC`
        )
        .all(userId, drillId)
    : db
        .prepare(
          `SELECT * FROM pronunciation_attempts WHERE user_id = ? ORDER BY created_at DESC LIMIT 40`
        )
        .all(userId);

  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    drillId: String(r.drill_id),
    targetText: String(r.target_text),
    spokenTranscript: String(r.spoken_transcript),
    accentTarget: r.accent_target as PronunciationAttempt["accentTarget"],
    attemptNumber: Number(r.attempt_number),
    clarityScore: Number(r.clarity_score),
    targetMatchScore: Number(r.target_match_score),
    sttConfidence:
      r.stt_confidence !== null && r.stt_confidence !== undefined
        ? Number(r.stt_confidence)
        : null,
    wpm: r.wpm !== null && r.wpm !== undefined ? Number(r.wpm) : null,
    pauseCount: Number(r.pause_count || 0),
    fillerWords: JSON.parse(String(r.filler_words_json || "[]")),
    wordComparison: JSON.parse(String(r.word_comparison_json || "[]")),
    difficultSounds: JSON.parse(String(r.difficult_sounds_json || "[]")),
    createdAt: String(r.created_at),
  }));
}
