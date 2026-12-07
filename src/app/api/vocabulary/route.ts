import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import {
  addCustomVocabularyItems,
  getAllUserVocabulary,
  getOrGenerateDailyVocabulary,
  markVocabularyPracticed,
} from "@/lib/db";
import { generateCustomDailyVocab } from "@/lib/ai-provider";
import { analyzeSpokenTurn } from "@/lib/pronunciation-analyzer";
import { VoiceTelemetryPayload } from "@/types";

export async function GET() {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const todayItems = getOrGenerateDailyVocabulary(auth.user.id);
  const allItems = getAllUserVocabulary(auth.user.id);

  return NextResponse.json({
    todayItems,
    allItems,
  });
}

export async function POST(req: Request) {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();

    if (body.action === "generate_more") {
      const allItems = getAllUserVocabulary(auth.user.id);
      const existingWords = allItems.map((i) => i.word);
      try {
        const generated = await generateCustomDailyVocab({
          userId: auth.user.id,
          profile: auth.profile,
          existingWords,
        });
        const todayItems = addCustomVocabularyItems(auth.user.id, generated);
        return NextResponse.json({
          todayItems,
          allItems: getAllUserVocabulary(auth.user.id),
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg === "MISSING_AI_API_KEY") {
          return NextResponse.json(
            {
              error:
                "Configure an AI API key in Settings -> AI Provider to generate custom AI vocabulary beyond your curated daily words.",
              code: "MISSING_AI_API_KEY",
            },
            { status: 428 }
          );
        }
        return NextResponse.json({ error: msg }, { status: 502 });
      }
    }

    // Practice challenge verification
    const vocabId = String(body.vocabId || "");
    const targetWord = String(body.word || "").trim();
    const transcript = String(body.transcript || "").trim();
    const telemetry = (body.telemetry as VoiceTelemetryPayload | undefined) || null;

    if (!vocabId || !transcript) {
      return NextResponse.json(
        { error: "Please speak your sentence using the word first." },
        { status: 400 }
      );
    }

    // Check if the spoken sentence actually used the target word (or close inflected stem)
    const lowerTranscript = transcript.toLowerCase();
    const rootStem = targetWord.toLowerCase().slice(0, Math.max(3, targetWord.length - 2));
    const usedTargetWord =
      lowerTranscript.includes(targetWord.toLowerCase()) ||
      lowerTranscript.includes(rootStem);

    const analysis = analyzeSpokenTurn({
      transcript,
      telemetry: telemetry || {
        usedMicrophone: true,
        sttConfidence: null,
        durationSeconds: 3,
        pauseCount: 0,
        longPausesSeconds: [],
        rmsStability: null,
        voicedRatio: null,
      },
      accent: auth.profile.targetAccent,
    });

    const updated = usedTargetWord
      ? markVocabularyPracticed(
          auth.user.id,
          vocabId,
          transcript,
          analysis.clarityScore,
          targetWord
        )
      : null;

    return NextResponse.json({
      usedTargetWord,
      item: updated,
      analysis,
      feedback: usedTargetWord
        ? `Awesome! You naturally used "${targetWord}" in your own sentence.`
        : `We heard: "${transcript}" — try saying another sentence that includes "${targetWord}"!`,
    });
  } catch (err) {
    console.error("Vocabulary POST error:", err);
    return NextResponse.json(
      { error: "Failed to evaluate vocabulary challenge." },
      { status: 500 }
    );
  }
}
