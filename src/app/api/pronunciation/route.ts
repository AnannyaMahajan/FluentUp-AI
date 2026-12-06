import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import {
  getPronunciationAttempts,
  getRecentMistakes,
  savePronunciationAttempt,
} from "@/lib/db";
import { ACCENT_PROFILES, PRONUNCIATION_DRILLS } from "@/lib/curriculum-data";
import { analyzeSpokenTurn } from "@/lib/pronunciation-analyzer";
import { AccentTarget, VoiceTelemetryPayload } from "@/types";

export async function GET(req: Request) {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const drillId = searchParams.get("drillId") || undefined;

  const attempts = getPronunciationAttempts(auth.user.id, drillId);
  const recentMistakes = getRecentMistakes(auth.user.id, 6);

  // Build personalized drills from user's own past corrected sentences too!
  const personalDrills = recentMistakes.slice(0, 3).map((m, i) => ({
    id: `personal-${i}-${m.corrected.slice(0, 12).replace(/\W+/g, "")}`,
    title: `From Your Chat: ${m.category}`,
    focusSound: "Natural Sentence Flow",
    ipa: "Personal Practice",
    category: "Everyday Fluency" as const,
    sentence: m.naturalAlternative || m.corrected,
    soundTips: {
      "Neutral / International English": m.explanation,
      "American English": m.explanation,
      "British English": m.explanation,
      "Indian English": m.explanation,
    },
  }));

  return NextResponse.json({
    drills: [...personalDrills, ...PRONUNCIATION_DRILLS],
    accentProfiles: ACCENT_PROFILES,
    attempts,
  });
}

export async function POST(req: Request) {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const drillId = String(body.drillId || "custom");
    const targetText = String(body.targetText || "").trim();
    const spokenTranscript = String(body.spokenTranscript || "").trim();
    const accentTarget =
      (body.accentTarget as AccentTarget) || auth.profile.targetAccent;
    const telemetry = (body.telemetry as VoiceTelemetryPayload | undefined) || null;

    if (!targetText || !spokenTranscript) {
      return NextResponse.json(
        { error: "Both target sentence and spoken audio transcript are required." },
        { status: 400 }
      );
    }

    const analysis = analyzeSpokenTurn({
      transcript: spokenTranscript,
      targetText,
      accent: accentTarget,
      telemetry: telemetry || {
        usedMicrophone: true,
        sttConfidence: null,
        durationSeconds: 3.5,
        pauseCount: 0,
        longPausesSeconds: [],
        rmsStability: null,
        voicedRatio: null,
      },
    });

    const savedAttempt = savePronunciationAttempt({
      userId: auth.user.id,
      drillId,
      targetText,
      spokenTranscript,
      accentTarget,
      clarityScore: analysis.clarityScore ?? 0,
      targetMatchScore: analysis.targetMatchScore ?? 0,
      sttConfidence: analysis.sttConfidence,
      wpm: analysis.wpm,
      pauseCount: analysis.pauseCount,
      fillerWords: analysis.fillerWords,
      wordComparison: analysis.wordComparison || [],
      difficultSounds: analysis.difficultSounds,
    });

    const allDrillAttempts = getPronunciationAttempts(auth.user.id, drillId);

    return NextResponse.json({
      attempt: savedAttempt,
      analysis,
      historyForDrill: allDrillAttempts,
    });
  } catch (err) {
    console.error("Pronunciation POST error:", err);
    return NextResponse.json(
      { error: "Failed to analyze pronunciation attempt." },
      { status: 500 }
    );
  }
}
