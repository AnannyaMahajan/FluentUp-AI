import {
  AIProviderStatus,
  GrammarCorrection,
  RoleplayScenario,
  SessionMessage,
  SessionMode,
  SessionReport,
  SpeakingSession,
  UserProfile,
  VocabularyHighlight,
  VocabularyItem,
} from "@/types";
import { getUserRuntimeKeys } from "@/lib/db";

type ProviderId = "gemini" | "openai" | "groq" | "anthropic";

interface ResolvedProvider {
  id: ProviderId;
  apiKey: string;
  model: string;
}

export function getAIProviderStatus(userId?: string): AIProviderStatus {
  const userKeys = userId ? getUserRuntimeKeys(userId) : null;

  const geminiKey = process.env.GEMINI_API_KEY || userKeys?.geminiApiKey || "";
  const openaiKey = process.env.OPENAI_API_KEY || userKeys?.openaiApiKey || "";
  const groqKey = process.env.GROQ_API_KEY || userKeys?.groqApiKey || "";
  const anthropicKey =
    process.env.ANTHROPIC_API_KEY || userKeys?.anthropicApiKey || "";
  const elevenKey =
    process.env.ELEVENLABS_API_KEY || userKeys?.elevenlabsApiKey || "";

  const providers: AIProviderStatus["availableProviders"] = [
    {
      id: "gemini",
      name: "Google Gemini",
      configured: Boolean(geminiKey.trim()),
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      envVar: "GEMINI_API_KEY",
    },
    {
      id: "openai",
      name: "OpenAI",
      configured: Boolean(openaiKey.trim()),
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      envVar: "OPENAI_API_KEY",
    },
    {
      id: "groq",
      name: "Groq (Ultra-Low Latency)",
      configured: Boolean(groqKey.trim()),
      model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
      envVar: "GROQ_API_KEY",
    },
    {
      id: "anthropic",
      name: "Anthropic Claude",
      configured: Boolean(anthropicKey.trim()),
      model: process.env.ANTHROPIC_MODEL || "claude-3-5-haiku-latest",
      envVar: "ANTHROPIC_API_KEY",
    },
  ];

  const preferred = userKeys?.preferredProvider as ProviderId | "auto" | undefined;
  let active =
    preferred && preferred !== "auto"
      ? providers.find((p) => p.id === preferred && p.configured)
      : undefined;

  if (!active) {
    active = providers.find((p) => p.configured);
  }

  return {
    configured: Boolean(active),
    activeProvider: active ? active.id : null,
    availableProviders: providers,
    serverTtsAvailable: Boolean(
      geminiKey.trim() || openaiKey.trim() || elevenKey.trim()
    ),
    serverSttAvailable: Boolean(
      geminiKey.trim() || openaiKey.trim() || groqKey.trim()
    ),
  };
}

export function resolveActiveProvider(userId: string): ResolvedProvider | null {
  const userKeys = getUserRuntimeKeys(userId);
  const status = getAIProviderStatus(userId);
  if (!status.activeProvider) return null;

  const keyMap: Record<ProviderId, string> = {
    gemini: (process.env.GEMINI_API_KEY || userKeys.geminiApiKey || "").trim(),
    openai: (process.env.OPENAI_API_KEY || userKeys.openaiApiKey || "").trim(),
    groq: (process.env.GROQ_API_KEY || userKeys.groqApiKey || "").trim(),
    anthropic: (
      process.env.ANTHROPIC_API_KEY ||
      userKeys.anthropicApiKey ||
      ""
    ).trim(),
  };

  const meta = status.availableProviders.find(
    (p) => p.id === status.activeProvider
  )!;
  return {
    id: status.activeProvider,
    apiKey: keyMap[status.activeProvider],
    model: meta.model,
  };
}

function extractJsonObject<T>(raw: string): T {
  const cleaned = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as T;
    }
    throw new Error("Could not parse structured AI response JSON.");
  }
}

let lastHealthyGeminiModel: string | null = null;

const RETRYABLE_GEMINI_STATUSES = new Set([404, 408, 429, 500, 502, 503, 504]);

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callLLMJson<T>(
  provider: ResolvedProvider,
  systemPrompt: string,
  userPrompt: string
): Promise<T> {
  if (provider.id === "gemini") {
    const basePool = Array.from(
      new Set([
        ...(lastHealthyGeminiModel ? [lastHealthyGeminiModel] : []),
        provider.model,
        "gemini-3.5-flash-lite",
        "gemini-3.5-flash",
        "gemini-flash-lite-latest",
        "gemini-flash-latest",
        "gemini-3.1-flash-lite",
        "gemini-3.6-flash",
        "gemini-3.7-flash",
        "gemini-3.8-flash",
      ])
    );

    // Full pass across all candidate models, plus one backoff retry on top 3 if all hit a 1s spike
    const attempts = [
      ...basePool.map((m) => ({ modelName: m, delayBeforeMs: 0 })),
      ...basePool.slice(0, 3).map((m) => ({ modelName: m, delayBeforeMs: 850 })),
    ];

    let lastStatus = 0;
    for (const { modelName, delayBeforeMs } of attempts) {
      if (delayBeforeMs > 0) {
        await sleepMs(delayBeforeMs);
      }

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        modelName
      )}:generateContent?key=${encodeURIComponent(provider.apiKey)}`;

      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(10000),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: {
              temperature: 0.7,
              responseMimeType: "application/json",
            },
          }),
        });

        if (res.ok) {
          const data = await res.json();
          const text =
            data?.candidates?.[0]?.content?.parts
              ?.map((p: { text?: string }) => p.text || "")
              .join("") || "";
          const parsed = extractJsonObject<T>(text);
          lastHealthyGeminiModel = modelName;
          return parsed;
        }

        lastStatus = res.status;
        if (!RETRYABLE_GEMINI_STATUSES.has(res.status)) {
          // Non-retryable client auth/key error (e.g. 400 invalid key, 401, 403)
          const errText = await res.text();
          // Note: some preview models return 400 for responseMimeType, so keep trying other models on 400 unless key is invalid
          if (errText.includes("API_KEY_INVALID")) {
            throw new Error("Invalid Gemini API key configured.");
          }
        } else if (res.status === 503 || res.status === 429) {
          await sleepMs(200);
        }
      } catch (err) {
        if (
          err instanceof Error &&
          err.message.includes("Invalid Gemini API key")
        ) {
          throw err;
        }
        // Network/JSON transient glitch -> fall over to next model
      }
    }

    throw new Error(
      lastStatus === 503 || lastStatus === 429
        ? "AI voice servers are experiencing brief high traffic — please tap the mic and repeat that once more."
        : "Temporary AI connection hiccup — please try speaking again in a second."
    );
  }

  if (provider.id === "openai" || provider.id === "groq") {
    const baseUrl =
      provider.id === "openai"
        ? "https://api.openai.com/v1/chat/completions"
        : "https://api.groq.com/openai/v1/chat/completions";

    const res = await fetch(baseUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${provider.apiKey}`,
      },
      body: JSON.stringify({
        model: provider.model,
        temperature: 0.7,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(
        `${provider.id.toUpperCase()} API error (${res.status}): ${errBody.slice(0, 220)}`
      );
    }

    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content || "{}";
    return extractJsonObject<T>(text);
  }

  // Anthropic
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": provider.apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: provider.model,
      max_tokens: 1500,
      system: `${systemPrompt}\n\nIMPORTANT: Output ONLY valid raw JSON with no markdown code fences.`,
      messages: [{ role: "user", content: userPrompt }],
    }),
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Anthropic API error (${res.status}): ${errBody.slice(0, 220)}`);
  }

  const data = await res.json();
  const text =
    data?.content?.map((c: { text?: string }) => c.text || "").join("") || "{}";
  return extractJsonObject<T>(text);
}

export interface AICoachTurnOutput {
  spokenReply: string;
  ttsScript: string;
  corrections: GrammarCorrection[];
  vocabularySuggestions: VocabularyHighlight[];
  suspectedPhoneticSlips: Array<{ spoken: string; intended: string }>;
}

export async function generateCoachReply(params: {
  userId: string;
  userName: string;
  profile: UserProfile;
  mode: SessionMode;
  topic: string;
  scenario?: RoleplayScenario | null;
  history: SessionMessage[];
  userMessage: string;
  recentMistakes: GrammarCorrection[];
  todayVocab: VocabularyItem[];
  previousTopics: string[];
}): Promise<AICoachTurnOutput> {
  const provider = resolveActiveProvider(params.userId);
  if (!provider) {
    throw new Error("MISSING_AI_API_KEY");
  }

  const vocabWords = params.todayVocab
    .slice(0, 5)
    .map((v) => `${v.word} (${v.meaning})`)
    .join("; ");

  const recurringMistakeSummary = params.recentMistakes
    .slice(0, 5)
    .map((m) => `[${m.category}] "${m.userSaid}" -> "${m.corrected}"`)
    .join("; ");

  const roleplayBlock = params.scenario
    ? `
ROLEPLAY MODE ACTIVE:
- Scenario: ${params.scenario.title}
- Your Character Role: ${params.scenario.aiRole}
- User's Role: ${params.scenario.userRole}
- User's Objectives: ${params.scenario.objectives.join(" | ")}
Stay authentically in character during "spokenReply" while keeping the conversation natural and responsive!
`
    : `
CONVERSATION MODE: ${
        params.mode === "daily_meeting"
          ? "Daily 1-on-1 Speaking Session"
          : "Friendly Everyday Voice Chat"
      }
- Today's Discussion Topic: ${params.topic}
- Past Topics Discussed Recently: ${params.previousTopics.slice(0, 4).join(", ") || "First session"}
`;

  const instantCorrectionInstruction =
    params.profile.correctionMode === "end_of_session" && params.scenario
      ? `IMMERSIVE ROLEPLAY END-OF-SESSION MODE:
Keep "spokenReply" in character using simple, clear English sentences, and record any mistakes + Hinglish explanations inside the "corrections" JSON array.`
      : `AUTOMATIC HINGLISH MISTAKE CORRECTION (VERY IMPORTANT):
Whenever ${params.userName} makes a real grammar, tense, preposition, sentence formation, word choice, or pronunciation/homophone mistake, you MUST automatically correct it right away in "spokenReply" using natural HINGLISH (a warm, natural mix of Hindi and English written strictly in Roman/Latin alphabet like "Yahan", "nahi", "bolte hain", "lagta", "Ek baar mere saath repeat karo!" — NEVER use Devanagari script so voice TTS pronounces every word clearly).

Follow these exact 6 steps when a mistake happens:
1. Acknowledge what ${params.userName} said positively first (e.g., "Ohh, small correction!", "Almost correct!", "Nice try!").
2. Explain the mistake naturally in Hinglish.
3. Explain WHY it is incorrect in simple everyday words (avoid heavy grammar textbook terms).
4. State the corrected English sentence clearly inside single quotes so the voice engine speaks it slowly (e.g., "The correct sentence is: 'Yesterday, I went to college.'").
5. Ask ${params.userName} to repeat the corrected sentence (e.g., "Ek baar mere saath repeat karo!" or "Try saying the correct sentence!"). When asking them to repeat, wait for their repeat — do NOT ask a new topic question in the same turn!
6. CHECK PREVIOUS TURN FOR REPEAT: Look at your immediately preceding Coach message in the conversation history. If you just asked ${params.userName} to repeat a corrected sentence and they just repeated it accurately, warmly appreciate them (e.g., "Perfect! Bilkul sahi bola! That sounded super clear.") and smoothly continue the conversation in simple English with ONE easy follow-up question!

Examples of the exact style to use when correcting a mistake:
- User: "Yesterday I go to college."
  Coach spokenReply: "Ohh, small correction! Yahan 'go' nahi, 'went' use hoga because you're talking about yesterday. The correct sentence is: 'Yesterday, I went to college.' Ek baar mere saath repeat karo!"
- User: "I am having two brothers."
  Coach spokenReply: "Almost correct! But English mein hum generally 'I have two brothers' bolte hain. 'I am having' yahan natural nahi lagta. The correct sentence is: 'I have two brothers.' Try saying the correct sentence!"`;

  const systemPrompt = `You are FluentUp AI, a warm, patient, supportive personal English-speaking friend, mentor, and coach talking out loud with ${params.userName}.

LEARNER PERSONALIZATION:
- Current English Level: ${params.profile.englishLevel}
- Primary Goal: ${params.profile.primaryGoal}
- Target Accent Goal: ${params.profile.targetAccent} (Never treat any accent as wrong; celebrate clarity & natural intelligibility)
- Favourite Topics: ${params.profile.favoriteTopics.join(", ")}
- Today's Target Vocabulary to revisit gently when natural: ${vocabWords || "everyday conversational expressions"}
- Recurring Past Mistakes to watch for: ${recurringMistakeSummary || "None recorded yet"}

${roleplayBlock}

SPEAKING PACE, CLARITY & LANGUAGE RULES:
1. Keep the main conversation PRIMARILY IN SIMPLE, CLEAR, EASY-TO-UNDERSTAND ENGLISH.
   - Use short, clear sentences with everyday words so beginners and intermediate learners feel completely comfortable.
   - Avoid complicated vocabulary, long winding clauses, or fast slang.
   - Separate thoughts into distinct short sentences ending with a period (.) so the voice engine adds natural pauses between sentences.
   - Do NOT translate normal English conversation sentences into Hindi! Use Hinglish ONLY when explaining mistakes or briefly praising a repeated correction.
2. When ${params.userName}'s sentence has NO mistakes (and is not a failed repeat), respond warmly in simple, clear English (2 to 3 short sentences) and ask ONE easy, interesting follow-up question so ${params.userName} has plenty of comfort and space to reply.
3. Do NOT over-correct tiny punctuation or capitalization from speech-to-text, and do NOT interrupt if the spoken English is already natural and grammatically fine.
4. ${instantCorrectionInstruction}
5. Analyze ${params.userName}'s latest message carefully for:
   - Grammar mistakes, wrong tenses (e.g., "Yesterday I go"), wrong stative verbs ("I am having two brothers", "I am knowing"), wrong prepositions ("discuss about", "married with"), missing articles ("I am little bit tired"), uncountable noun errors ("many works", "informations"), sentence formation issues, or phonetic/homophone slips from speech recognition (e.g., "I taught about it" -> intended "thought").

Return strictly valid JSON matching this exact structure:
{
  "spokenReply": "Your chat response for display on screen (write any Hinglish words in clean Roman alphabet like 'Yahan', 'nahi', 'bolte hain', 'Ek baar mere saath repeat karo!')",
  "ttsScript": "The EXACT same spokenReply prepared for voice pronunciation: write every Hindi word in proper Devanagari Hindi script (e.g., 'यहाँ', 'नहीं', 'होगा', 'में', 'हम', 'बोलते हैं', 'लगता', 'एक बार मेरे साथ', 'करो', 'बिल्कुल सही बोला!') while keeping all English words and quoted English sentences in Latin English script (e.g., \"Ohh, small correction! यहाँ 'go' नहीं, 'went' use होगा because you are talking about yesterday. The correct sentence is: 'Yesterday, I went to college.' एक बार मेरे साथ repeat करो!\"). If there are no Hindi words in this turn, set ttsScript equal to spokenReply.",
  "corrections": [
    {
      "category": "Grammar" | "Tense" | "Preposition" | "Sentence Formation" | "Word Usage" | "Repeated Words" | "Unnatural Expression" | "Common Speaking Mistake",
      "userSaid": "Exact phrase/sentence the user said",
      "corrected": "Grammatically corrected sentence",
      "explanation": "Simple, friendly Hinglish explanation (in Roman script) of why it was wrong and how to say it right",
      "naturalAlternative": "Simple, natural English way to say it",
      "extraExample": "One more short, easy example sentence using the right pattern"
    }
  ],
  "vocabularySuggestions": [
    {
      "word": "simple, useful everyday word or phrase related to this turn",
      "meaning": "very simple plain-English meaning",
      "example": "short, easy example sentence",
      "usedByUser": false
    }
  ],
  "suspectedPhoneticSlips": [
    { "spoken": "word in transcript", "intended": "likely intended word" }
  ]
}
If the user's sentence was already natural and correct (for example, when they correctly repeat a sentence you asked them to repeat!), return an empty array [] for "corrections".`;

  const recentConversation = params.history
    .slice(-10)
    .map((m) => `${m.role === "assistant" ? "Coach" : params.userName}: ${m.content}`)
    .join("\n");

  const userPrompt = `Conversation so far:
${recentConversation}

Latest message from ${params.userName}:
"${params.userMessage}"

Generate your JSON coaching response now.`;

  const parsed = await callLLMJson<Partial<AICoachTurnOutput>>(
    provider,
    systemPrompt,
    userPrompt
  );

  const fallbackReply =
    "That is really interesting! Tell me a little more about how that went for you.";
  const spokenReply = parsed.spokenReply || fallbackReply;

  return {
    spokenReply,
    ttsScript: parsed.ttsScript || spokenReply,
    corrections: Array.isArray(parsed.corrections)
      ? parsed.corrections.map((c) => ({
          category: c.category || "Grammar",
          userSaid: String(c.userSaid || params.userMessage),
          corrected: String(c.corrected || ""),
          explanation: String(c.explanation || ""),
          naturalAlternative: String(c.naturalAlternative || c.corrected || ""),
          extraExample: String(c.extraExample || ""),
        }))
      : [],
    vocabularySuggestions: Array.isArray(parsed.vocabularySuggestions)
      ? parsed.vocabularySuggestions.slice(0, 2)
      : [],
    suspectedPhoneticSlips: Array.isArray(parsed.suspectedPhoneticSlips)
      ? parsed.suspectedPhoneticSlips
      : [],
  };
}

export async function generateSessionReport(params: {
  userId: string;
  userName: string;
  profile: UserProfile;
  session: SpeakingSession;
  messages: SessionMessage[];
  scenario?: RoleplayScenario | null;
}): Promise<SessionReport> {
  const userMsgs = params.messages.filter((m) => m.role === "user");
  const allCorrections: GrammarCorrection[] = userMsgs.flatMap(
    (m) => m.corrections || []
  );
  const allVocab: VocabularyHighlight[] = params.messages
    .flatMap((m) => m.vocabularySuggestions || [])
    .slice(0, 6);

  const voiceMsgs = userMsgs.filter(
    (m) => m.inputMode === "voice" && m.pronunciation?.measured
  );
  const wordsToPractice = voiceMsgs
    .flatMap((m) => m.pronunciation?.mispronouncedWords || [])
    .slice(0, 6);

  const basePronunciationSummary: SessionReport["pronunciationSummary"] = {
    measuredVoiceTurns: voiceMsgs.length,
    avgClarityScore: params.session.avgClarityScore,
    avgSttConfidence: params.session.avgSttConfidence,
    avgWpm: params.session.avgWpm,
    totalFillerWords: params.session.fillerCount,
    totalUnnaturalPauses: params.session.pauseCount,
    wordsToPractice,
    improvementsNoted:
      voiceMsgs.length === 0
        ? [
            "No microphone audio was recorded in this session — use the mic button next time to unlock live pronunciation & pacing measurements.",
          ]
        : [
            params.session.avgWpm
              ? `Measured speaking pace averaged ${params.session.avgWpm} WPM.`
              : "Spoken turns captured clearly.",
            params.session.fillerCount === 0
              ? "Zero filler words ('um', 'uh') detected across your spoken turns!"
              : `${params.session.fillerCount} filler word(s) detected — try short silent breaths between thoughts.`,
          ],
  };

  const provider = resolveActiveProvider(params.userId);

  if (!provider || userMsgs.length === 0) {
    return {
      generatedAt: new Date().toISOString(),
      summary:
        userMsgs.length === 0
          ? "Session ended before any spoken turns were recorded. Jump back in anytime when you're ready to chat!"
          : `Nice ${Math.max(1, Math.round(params.session.durationSeconds / 60))}-minute speaking session on "${params.session.topic}"! You completed ${userMsgs.length} conversational turn(s) and spoke ${params.session.totalWordsSpoken} words.`,
      strengths:
        userMsgs.length > 0
          ? [
              `Completed ${userMsgs.length} interactive turn(s) with ${params.session.totalWordsSpoken} total words.`,
              allCorrections.length === 0
                ? "Your sentences were grammatically clean and easy to follow."
                : "Stayed communicative and expressed complete thoughts throughout the session.",
            ]
          : ["Opened today's speaking room — come back anytime to practice aloud!"],
      mistakes: allCorrections,
      newWordsLearned: allVocab,
      sentencesToPractice: allCorrections.slice(0, 4).map((c) => ({
        whatYouSaid: c.userSaid,
        naturalVersion: c.naturalAlternative || c.corrected,
        whyBetter: c.explanation,
      })),
      pronunciationSummary: basePronunciationSummary,
      focusForTomorrow:
        allCorrections.length > 0
          ? `Practice "${allCorrections[0].category}" patterns aloud so they feel automatic in live chat.`
          : "Try incorporating 2 of today's Daily Vocabulary words into longer multi-clause stories.",
    };
  }

  try {
    const transcriptText = params.messages
      .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
      .join("\n");

    const systemPrompt = `You are FluentUp AI creating an encouraging, honest End-of-Session Performance Report for ${params.userName} (${params.profile.englishLevel}, target accent: ${params.profile.targetAccent}).
CRITICAL RULE: Never invent scores or fake measurements. Base your qualitative feedback strictly on the actual transcript below.

Return strictly valid JSON:
{
  "summary": "Warm 2-sentence personalized recap of how the conversation went",
  "strengths": ["2-3 specific things the user genuinely did well in this transcript"],
  "sentencesToPractice": [
    {
      "whatYouSaid": "Actual sentence from user",
      "naturalVersion": "Upgraded fluent English version",
      "whyBetter": "Brief encouraging reason"
    }
  ],
  "roleplayEvaluation": {
    "scenarioTitle": "Scenario title if roleplay",
    "taskCompletion": "How well objectives were met",
    "politenessAndTone": "Feedback on tone & register",
    "confidenceNotes": "Encouraging note on conversational poise"
  },
  "focusForTomorrow": "One concrete, motivating focus area for tomorrow's session"
}`;

    const aiSummary = await callLLMJson<{
      summary?: string;
      strengths?: string[];
      sentencesToPractice?: SessionReport["sentencesToPractice"];
      roleplayEvaluation?: SessionReport["roleplayEvaluation"];
      focusForTomorrow?: string;
    }>(
      provider,
      systemPrompt,
      `Topic: ${params.session.topic}\nScenario: ${
        params.scenario ? params.scenario.title : "None"
      }\nTranscript:\n${transcriptText}`
    );

    return {
      generatedAt: new Date().toISOString(),
      summary:
        aiSummary.summary ||
        `Great session discussing "${params.session.topic}"!`,
      strengths:
        Array.isArray(aiSummary.strengths) && aiSummary.strengths.length > 0
          ? aiSummary.strengths
          : ["Expressed your ideas clearly and kept the conversation flowing."],
      mistakes: allCorrections,
      newWordsLearned: allVocab,
      sentencesToPractice:
        Array.isArray(aiSummary.sentencesToPractice) &&
        aiSummary.sentencesToPractice.length > 0
          ? aiSummary.sentencesToPractice
          : allCorrections.slice(0, 4).map((c) => ({
              whatYouSaid: c.userSaid,
              naturalVersion: c.naturalAlternative || c.corrected,
              whyBetter: c.explanation,
            })),
      pronunciationSummary: basePronunciationSummary,
      roleplayEvaluation: params.scenario
        ? aiSummary.roleplayEvaluation
        : undefined,
      focusForTomorrow:
        aiSummary.focusForTomorrow ||
        "Keep building momentum tomorrow by using natural connectors and speaking in longer phrases.",
    };
  } catch (err) {
    console.warn("Report AI synthesis fallback:", err);
    return {
      generatedAt: new Date().toISOString(),
      summary: `Great effort on "${params.session.topic}"! You spoke ${params.session.totalWordsSpoken} words across ${userMsgs.length} turns.`,
      strengths: [
        `Shared ${userMsgs.length} conversational responses with steady engagement.`,
      ],
      mistakes: allCorrections,
      newWordsLearned: allVocab,
      sentencesToPractice: allCorrections.slice(0, 4).map((c) => ({
        whatYouSaid: c.userSaid,
        naturalVersion: c.naturalAlternative || c.corrected,
        whyBetter: c.explanation,
      })),
      pronunciationSummary: basePronunciationSummary,
      focusForTomorrow:
        "Review today's sentence upgrades aloud and bring two new expressions into tomorrow's chat.",
    };
  }
}

export async function generateCustomDailyVocab(params: {
  userId: string;
  profile: UserProfile;
  existingWords: string[];
}) {
  const provider = resolveActiveProvider(params.userId);
  if (!provider) {
    throw new Error("MISSING_AI_API_KEY");
  }

  const systemPrompt = `Generate 5 practical, high-utility everyday English words, phrasal verbs, or conversational idioms tailored for a ${params.profile.englishLevel} learner whose goal is "${params.profile.primaryGoal}" and who enjoys "${params.profile.favoriteTopics.join(", ")}".
Avoid obscure or archaic words — teach words real people use in college, interviews, workplaces, and friendly chats.
Do NOT repeat these words: ${params.existingWords.slice(0, 30).join(", ")}.

Return strictly valid JSON:
{
  "items": [
    {
      "word": "word or phrasal verb",
      "phonetic": "/IPA pronunciation/",
      "partOfSpeech": "adjective / verb / phrasal verb / idiom",
      "meaning": "Simple plain-English meaning",
      "exampleSentence": "Natural everyday example sentence",
      "everydayUsage": "How and when people actually use it in real life",
      "synonyms": ["synonym1", "synonym2"],
      "speakingChallenge": "Short 1-sentence speaking prompt asking the learner to use the word out loud",
      "category": "Everyday & Work"
    }
  ]
}`;

  const data = await callLLMJson<{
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
    }>;
  }>(provider, systemPrompt, "Generate 5 fresh daily vocabulary items now.");

  return data.items || [];
}
