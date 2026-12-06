import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { getUserRuntimeKeys } from "@/lib/db";

export async function POST(req: Request) {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const audioFile = formData.get("audio") as File | null;
    if (!audioFile) {
      return NextResponse.json({ error: "Missing audio file" }, { status: 400 });
    }

    const userKeys = getUserRuntimeKeys(auth.user.id);
    const groqKey = (process.env.GROQ_API_KEY || userKeys.groqApiKey || "").trim();
    const openaiKey = (
      process.env.OPENAI_API_KEY ||
      userKeys.openaiApiKey ||
      ""
    ).trim();

    if (!groqKey && !openaiKey) {
      return NextResponse.json(
        {
          error:
            "Browser SpeechRecognition unavailable and no Whisper STT key (GROQ_API_KEY or OPENAI_API_KEY) is configured.",
        },
        { status: 428 }
      );
    }

    const upstreamForm = new FormData();
    upstreamForm.append("file", audioFile, audioFile.name || "speech.webm");
    upstreamForm.append("language", "en");
    upstreamForm.append("response_format", "verbose_json");

    if (groqKey) {
      upstreamForm.append("model", "whisper-large-v3-turbo");
      const res = await fetch(
        "https://api.groq.com/openai/v1/audio/transcriptions",
        {
          method: "POST",
          headers: { Authorization: `Bearer ${groqKey}` },
          body: upstreamForm,
        }
      );
      if (!res.ok) {
        const txt = await res.text();
        return NextResponse.json(
          { error: `Groq Whisper STT error: ${txt.slice(0, 180)}` },
          { status: 502 }
        );
      }
      const data = await res.json();
      return NextResponse.json({
        transcript: String(data.text || "").trim(),
        durationSeconds: Number(data.duration || 0),
        confidence: 0.9,
      });
    }

    upstreamForm.append("model", "whisper-1");
    const res = await fetch(
      "https://api.openai.com/v1/audio/transcriptions",
      {
        method: "POST",
        headers: { Authorization: `Bearer ${openaiKey}` },
        body: upstreamForm,
      }
    );
    if (!res.ok) {
      const txt = await res.text();
      return NextResponse.json(
        { error: `OpenAI Whisper STT error: ${txt.slice(0, 180)}` },
        { status: 502 }
      );
    }
    const data = await res.json();
    return NextResponse.json({
      transcript: String(data.text || "").trim(),
      durationSeconds: Number(data.duration || 0),
      confidence: 0.9,
    });
  } catch (err) {
    console.error("Transcribe error:", err);
    return NextResponse.json(
      { error: "Speech transcription failed." },
      { status: 500 }
    );
  }
}
