import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { getUserRuntimeKeys } from "@/lib/db";
import { AccentTarget } from "@/types";

const GEMINI_TTS_MODELS = [
  "gemini-3.8-flash-lite-tts",
  "gemini-3.8-flash-tts",
];

const UNAMBIGUOUS_HINGLISH_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bek\s+baar\b/gi, "एक बार"],
  [/\bmere\s+saath\b/gi, "मेरे साथ"],
  [/\bmere\s+sath\b/gi, "मेरे साथ"],
  [/\bbolte\s+hain\b/gi, "बोलते हैं"],
  [/\bkarte\s+hain\b/gi, "करते हैं"],
  [/\bhota\s+hai\b/gi, "होता है"],
  [/\bhoti\s+hai\b/gi, "होती है"],
  [/\bmein\s+hum\b/gi, "में हम"],
  [/\bEnglish\s+mein\b/gi, "English में"],
  [/\bsentence\s+mein\b/gi, "sentence में"],
  [/\bpast\s+mein\b/gi, "past में"],
  [/\bbilkul\s+sahi\b/gi, "बिल्कुल सही"],
  [/\bbahut\s+badiya\b/gi, "बहुत बढ़िया"],
  [/\bbahut\s+badhiya\b/gi, "बहुत बढ़िया"],
  [/\byahan\b/gi, "यहाँ"],
  [/\byahaan\b/gi, "यहाँ"],
  [/\bnahi\b/gi, "नहीं"],
  [/\bnahin\b/gi, "नहीं"],
  [/\bhoga\b/gi, "होगा"],
  [/\bhogi\b/gi, "होगी"],
  [/\blagta\b/gi, "लगता"],
  [/\blagti\b/gi, "लगती"],
  [/\bkaro\b/gi, "करो"],
  [/\bkyunki\b/gi, "क्योंकि"],
  [/\bisliye\b/gi, "इसलिए"],
  [/\bbilkul\b/gi, "बिल्कुल"],
  [/\bsahi\b/gi, "सही"],
  [/\bbola\b/gi, "बोला"],
  [/\bshabash\b/gi, "शाबाश"],
  [/\bgalat\b/gi, "गलत"],
  [/\bthoda\b/gi, "थोड़ा"],
  [/\bdekho\b/gi, "देखो"],
];

function prepareBilingualTtsText(raw: string): {
  text: string;
  hasHindi: boolean;
} {
  let processed = raw;
  // If no Devanagari present yet, normalize common Roman Hinglish words into Devanagari so TTS pronounces authentic Hindi phonemes
  if (!/[\u0900-\u097F]/.test(processed)) {
    for (const [pattern, replacement] of UNAMBIGUOUS_HINGLISH_REPLACEMENTS) {
      processed = processed.replace(pattern, replacement);
    }
  }
  const hasHindi = /[\u0900-\u097F]/.test(processed);
  return { text: processed, hasHindi };
}

export async function POST(req: Request) {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const rawInput = String(body.ttsText || body.text || "").trim();
    const accent =
      (body.accent as AccentTarget) || auth.profile.targetAccent;

    if (!rawInput) {
      return NextResponse.json({ error: "Missing text" }, { status: 400 });
    }

    const userKeys = getUserRuntimeKeys(auth.user.id);
    const geminiKey = (
      process.env.GEMINI_API_KEY ||
      userKeys.geminiApiKey ||
      ""
    ).trim();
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

    const { text: preparedText, hasHindi } = prepareBilingualTtsText(rawInput);

    // 1. Primary: Google Gemini Native Multilingual Neural TTS (10/10 native Hindi + slow clear English!)
    if (geminiKey) {
      const voiceByAccent: Record<AccentTarget, string> = {
        "Neutral / International English": "Kore",
        "Indian English": "Kore",
        "American English": hasHindi ? "Kore" : "Leda",
        "British English": hasHindi ? "Kore" : "Zephyr",
      };
      const chosenVoice = voiceByAccent[accent] || "Kore";

      const styleInstruction =
        hasHindi || accent === "Indian English"
          ? `Speak in a clear, warm, friendly Indian bilingual voice at a slow, comfortable pace with natural pauses between sentences (pronounce Hindi words with crystal-clear native Hindi diction, and pronounce English words slowly and clearly): ${preparedText}`
          : `Speak in a warm, friendly voice at a slow, clear, easy-to-understand pace with natural pauses between sentences: ${preparedText}`;

      for (const modelName of GEMINI_TTS_MODELS) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          modelName
        )}:generateContent?key=${encodeURIComponent(geminiKey)}`;

        try {
          const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(12000),
            body: JSON.stringify({
              contents: [{ parts: [{ text: styleInstruction }] }],
              generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: {
                      voiceName: chosenVoice,
                    },
                  },
                },
              },
            }),
          });

          if (res.ok) {
            const data = await res.json();
            const inlineData =
              data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
            if (inlineData?.data) {
              const audioBuffer = Buffer.from(inlineData.data, "base64");
              return new NextResponse(audioBuffer, {
                status: 200,
                headers: {
                  "Content-Type": inlineData.mimeType || "audio/wav",
                  "Cache-Control": "no-store",
                },
              });
            }
          }
        } catch {
          // Try backup Gemini TTS model
        }
      }
    }

    // 2. Optional ElevenLabs Multilingual v2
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
            text: preparedText,
            model_id: "eleven_multilingual_v2",
            voice_settings: { stability: 0.52, similarity_boost: 0.78 },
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

    // 3. Optional OpenAI TTS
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
          input: preparedText,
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

    return NextResponse.json(
      { fallback: "browser", preparedText, hasHindi },
      { status: 200 }
    );
  } catch (err) {
    console.error("TTS synthesis error:", err);
    return NextResponse.json({ fallback: "browser" }, { status: 200 });
  }
}
