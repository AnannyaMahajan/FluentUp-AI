import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { getUserRuntimeKeys } from "@/lib/db";
import { AccentTarget } from "@/types";

export async function POST(req: Request) {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const text = String(body.text || "").trim();
    const accent =
      (body.accent as AccentTarget) || auth.profile.targetAccent;

    if (!text) {
      return NextResponse.json({ error: "Missing text" }, { status: 400 });
    }

    const userKeys = getUserRuntimeKeys(auth.user.id);
    const elevenKey = (
      process.env.ELEVENLABS_API_KEY ||
      userKeys.elevenlabsApiKey ||
      ""
    ).trim();
    const openaiKey = (
      process.env.OPENAI_API_KEY ||
      userKeys.openaiApiKey ||
      ""
    ).trim();

    if (elevenKey) {
      const voiceId =
        process.env.ELEVENLABS_VOICE_ID || "21m00Tcm4TlvDq8ikWAM";
      const res = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(
          voiceId
        )}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "xi-api-key": elevenKey,
          },
          body: JSON.stringify({
            text,
            model_id: "eleven_turbo_v2_5",
            voice_settings: { stability: 0.48, similarity_boost: 0.78 },
          }),
        }
      );

      if (res.ok) {
        const audioBuffer = await res.arrayBuffer();
        return new NextResponse(audioBuffer, {
          status: 200,
          headers: { "Content-Type": "audio/mpeg" },
        });
      }
    }

    if (openaiKey) {
      const voiceMap: Record<AccentTarget, string> = {
        "Neutral / International English": "nova",
        "American English": "alloy",
        "British English": "fable",
        "Indian English": "shimmer",
      };
      const res = await fetch("https://api.openai.com/v1/audio/speech", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: "tts-1",
          voice: voiceMap[accent] || "nova",
          input: text,
          speed: 0.85,
        }),
      });

      if (res.ok) {
        const audioBuffer = await res.arrayBuffer();
        return new NextResponse(audioBuffer, {
          status: 200,
          headers: { "Content-Type": "audio/mpeg" },
        });
      }
    }

    return NextResponse.json({ fallback: "browser" }, { status: 200 });
  } catch (err) {
    console.error("TTS synthesis error:", err);
    return NextResponse.json({ fallback: "browser" }, { status: 200 });
  }
}
