import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { getUserRuntimeKeys } from "@/lib/db";

const GEMINI_STT_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.5-flash",
  "gemini-flash-lite-latest",
  "gemini-flash-latest",
];

function normalizeAudioMimeType(rawType: string, fileName: string): string {
  const base = (rawType || "").split(";")[0].trim().toLowerCase();
  if (base === "audio/mp4" || base === "audio/m4a" || base === "video/mp4") {
    return "audio/mp4";
  }
  if (base === "audio/aac") return "audio/aac";
  if (base === "audio/ogg") return "audio/ogg";
  if (base === "audio/wav" || base === "audio/wave") return "audio/wav";
  if (base === "audio/mpeg" || base === "audio/mp3") return "audio/mp3";
  if (fileName.endsWith(".mp4") || fileName.endsWith(".m4a")) {
    return "audio/mp4";
  }
  return "audio/webm";
}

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
    const geminiKey = (
      process.env.GEMINI_API_KEY ||
      userKeys.geminiApiKey ||
      ""
    ).trim();
    const groqKey = (process.env.GROQ_API_KEY || userKeys.groqApiKey || "").trim();
    const openaiKey = (
      process.env.OPENAI_API_KEY ||
      userKeys.openaiApiKey ||
      ""
    ).trim();

    if (!geminiKey && !groqKey && !openaiKey) {
      return NextResponse.json(
        {
          error:
            "Speech recognition unavailable — configure GEMINI_API_KEY, GROQ_API_KEY, or OPENAI_API_KEY.",
        },
        { status: 428 }
      );
    }

    // Option 1: Groq Whisper Large v3 Turbo (if configured)
    if (groqKey) {
      const upstreamForm = new FormData();
      upstreamForm.append("file", audioFile, audioFile.name || "speech.webm");
      upstreamForm.append("language", "en");
      upstreamForm.append("response_format", "verbose_json");
      upstreamForm.append("model", "whisper-large-v3-turbo");

      const res = await fetch(
        "https://api.groq.com/openai/v1/audio/transcriptions",
        {
          method: "POST",
          headers: { Authorization: `Bearer ${groqKey}` },
          body: upstreamForm,
        }
      );
      if (res.ok) {
        const data = await res.json();
        return NextResponse.json({
          transcript: String(data.text || "").trim(),
          durationSeconds: Number(data.duration || 0),
          confidence: 0.9,
        });
      }
    }

    // Option 2: Google Gemini Multimodal Audio Transcription (works out-of-the-box with GEMINI_API_KEY!)
    if (geminiKey) {
      const arrayBuf = await audioFile.arrayBuffer();
      const base64Audio = Buffer.from(arrayBuf).toString("base64");
      const mimeType = normalizeAudioMimeType(
        audioFile.type,
        audioFile.name || "speech.webm"
      );

      for (const modelName of GEMINI_STT_MODELS) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          modelName
        )}:generateContent?key=${encodeURIComponent(geminiKey)}`;

        try {
          const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(12000),
            body: JSON.stringify({
              contents: [
                {
                  role: "user",
                  parts: [
                    {
                      inlineData: {
                        mimeType,
                        data: base64Audio,
                      },
                    },
                    {
                      text: 'Transcribe the exact spoken words from this audio verbatim (do NOT auto-correct grammar mistakes so our English coach can see exactly what the learner said). If there is only silence or background noise with no speech, return an empty string. Return strictly JSON: {"transcript": "..."}',
                    },
                  ],
                },
              ],
              generationConfig: {
                temperature: 0.1,
                responseMimeType: "application/json",
              },
            }),
          });

          if (res.ok) {
            const data = await res.json();
            const rawText =
              data?.candidates?.[0]?.content?.parts
                ?.map((p: { text?: string }) => p.text || "")
                .join("") || "{}";
            const cleaned = rawText
              .replace(/^```json\s*/i, "")
              .replace(/```\s*$/i, "")
              .trim();
            const parsed = JSON.parse(cleaned) as { transcript?: string };
            const rawTranscript = String(parsed.transcript || "").trim();
            const safeTranscript = /^[\d:\s.,-]+$/.test(rawTranscript)
              ? ""
              : rawTranscript;
            return NextResponse.json({
              transcript: safeTranscript,
              durationSeconds: 0,
              confidence: 0.9,
            });
          }
        } catch {
          // try next Gemini model
        }
      }
    }

    // Option 3: OpenAI Whisper
    if (openaiKey) {
      const upstreamForm = new FormData();
      upstreamForm.append("file", audioFile, audioFile.name || "speech.webm");
      upstreamForm.append("language", "en");
      upstreamForm.append("response_format", "verbose_json");
      upstreamForm.append("model", "whisper-1");

      const res = await fetch(
        "https://api.openai.com/v1/audio/transcriptions",
        {
          method: "POST",
          headers: { Authorization: `Bearer ${openaiKey}` },
          body: upstreamForm,
        }
      );
      if (res.ok) {
        const data = await res.json();
        return NextResponse.json({
          transcript: String(data.text || "").trim(),
          durationSeconds: Number(data.duration || 0),
          confidence: 0.9,
        });
      }
    }

    return NextResponse.json(
      { error: "Could not transcribe audio right now. Please try speaking again." },
      { status: 502 }
    );
  } catch (err) {
    console.error("Transcribe error:", err);
    return NextResponse.json(
      { error: "Speech transcription failed." },
      { status: 500 }
    );
  }
}
