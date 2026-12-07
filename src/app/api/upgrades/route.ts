import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import {
  getOrGenerateDailyUpgrades,
  markUpgradePracticed,
} from "@/lib/db";
import { analyzeSpokenTurn } from "@/lib/pronunciation-analyzer";
import { VoiceTelemetryPayload } from "@/types";

export async function GET() {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const items = getOrGenerateDailyUpgrades(auth.user.id);
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const upgradeId = String(body.upgradeId || "");
    const targetSentence = String(body.targetSentence || "").trim();
    const transcript = String(body.transcript || "").trim();
    const telemetry = (body.telemetry as VoiceTelemetryPayload | undefined) || null;

    if (!upgradeId || !targetSentence || !transcript) {
      return NextResponse.json(
        { error: "Missing spoken sentence or target." },
        { status: 400 }
      );
    }

    const analysis = analyzeSpokenTurn({
      transcript,
      targetText: targetSentence,
      accent: auth.profile.targetAccent,
      telemetry: telemetry || {
        usedMicrophone: true,
        sttConfidence: null,
        durationSeconds: 3,
        pauseCount: 0,
        longPausesSeconds: [],
        rmsStability: null,
        voicedRatio: null,
      },
    });

    const accuracy = analysis.clarityScore ?? analysis.targetMatchScore ?? 0;
    const updated = markUpgradePracticed(
      auth.user.id,
      upgradeId,
      transcript,
      accuracy,
      targetSentence
    );

    return NextResponse.json({
      item: updated,
      analysis,
    });
  } catch (err) {
    console.error("Sentence upgrade POST error:", err);
    return NextResponse.json(
      { error: "Failed to analyze sentence practice." },
      { status: 500 }
    );
  }
}
