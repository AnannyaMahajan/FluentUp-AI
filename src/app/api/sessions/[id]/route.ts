import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import {
  appendSessionTurn,
  completeSessionWithReport,
  ensureServerlessSessionHydrated,
  getOrGenerateDailyVocabulary,
  getRecentMistakes,
  getSessionById,
  getSessionMessages,
  listUserSessions,
} from "@/lib/db";
import { ROLEPLAY_SCENARIOS } from "@/lib/curriculum-data";
import { generateCoachReply, generateSessionReport } from "@/lib/ai-provider";
import { analyzeSpokenTurn } from "@/lib/pronunciation-analyzer";
import { VoiceTelemetryPayload } from "@/types";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const session = getSessionById(id, auth.user.id);
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }
  const messages = getSessionMessages(id);
  return NextResponse.json({ session, messages });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const session =
    getSessionById(id, auth.user.id) ||
    ensureServerlessSessionHydrated({
      sessionId: id,
      userId: auth.user.id,
      mode: (body.mode as "daily_meeting" | "free_talk" | "roleplay") || "daily_meeting",
      scenarioId: body.scenarioId ? String(body.scenarioId) : null,
      topic: body.topic ? String(body.topic) : "Everyday Conversation",
      difficultyLevel: auth.profile.englishLevel,
      clientHistory: Array.isArray(body.clientHistory)
        ? (body.clientHistory as Array<{ role: "user" | "assistant"; content: string }>)
        : undefined,
    });

  try {
    const action = String(body.action || "turn");

    const scenario = session.scenarioId
      ? ROLEPLAY_SCENARIOS.find((s) => s.id === session.scenarioId) || null
      : null;

    if (action === "end") {
      const durationSeconds = Number(
        body.durationSeconds || session.durationSeconds || 0
      );
      const messages = getSessionMessages(id);
      const report = await generateSessionReport({
        userId: auth.user.id,
        userName: auth.user.name,
        profile: auth.profile,
        session: { ...session, durationSeconds },
        messages,
        scenario,
      });

      const completed = completeSessionWithReport(
        id,
        auth.user.id,
        durationSeconds,
        report
      );
      return NextResponse.json({ session: completed, report });
    }

    // Conversational Turn
    const userMessage = String(body.content || "").trim();
    if (!userMessage) {
      return NextResponse.json(
        { error: "Empty message cannot be processed." },
        { status: 400 }
      );
    }

    const inputMode: "voice" | "text" =
      body.inputMode === "voice" ? "voice" : "text";
    const telemetry = (body.telemetry as VoiceTelemetryPayload | undefined) || null;
    const elapsedSeconds = Number(body.elapsedSeconds || session.durationSeconds || 1);

    const history = getSessionMessages(id);
    const recentMistakes = getRecentMistakes(auth.user.id, 10);
    const todayVocab = getOrGenerateDailyVocabulary(auth.user.id);
    const previousSessions = listUserSessions(auth.user.id, 6);
    const previousTopics = previousSessions
      .filter((s) => s.id !== id)
      .map((s) => s.topic);

    let aiOutput;
    try {
      aiOutput = await generateCoachReply({
        userId: auth.user.id,
        userName: auth.user.name,
        profile: auth.profile,
        mode: session.mode,
        topic: session.topic,
        scenario,
        history,
        userMessage,
        recentMistakes,
        todayVocab,
        previousTopics,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === "MISSING_AI_API_KEY") {
        return NextResponse.json(
          {
            error:
              "No AI language model API key is configured yet. Add GEMINI_API_KEY, OPENAI_API_KEY, GROQ_API_KEY, or ANTHROPIC_API_KEY in .env.local or Settings -> AI Provider.",
            code: "MISSING_AI_API_KEY",
          },
          { status: 428 }
        );
      }
      return NextResponse.json(
        { error: msg, code: "AI_PROVIDER_ERROR" },
        { status: 502 }
      );
    }

    const pronunciation = analyzeSpokenTurn({
      transcript: userMessage,
      telemetry:
        inputMode === "voice"
          ? telemetry || {
              usedMicrophone: true,
              sttConfidence: null,
              durationSeconds: 3,
              pauseCount: 0,
              longPausesSeconds: [],
              rmsStability: null,
              voicedRatio: null,
            }
          : null,
      accent: auth.profile.targetAccent,
      aiSuspectedSlips: aiOutput.suspectedPhoneticSlips,
    });

    const saved = appendSessionTurn({
      sessionId: id,
      userId: auth.user.id,
      userContent: userMessage,
      inputMode,
      userCorrections: aiOutput.corrections,
      userPronunciation: pronunciation,
      assistantContent: aiOutput.spokenReply,
      assistantTtsScript: aiOutput.ttsScript,
      vocabSuggestions: aiOutput.vocabularySuggestions,
      elapsedSeconds,
    });

    return NextResponse.json(saved);
  } catch (err) {
    console.error("Session turn error:", err);
    return NextResponse.json(
      { error: "Failed to process conversation turn." },
      { status: 500 }
    );
  }
}
