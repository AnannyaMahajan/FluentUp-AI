import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { getAIProviderStatus } from "@/lib/ai-provider";
import { getUserRuntimeKeys, updateUserRuntimeKeys } from "@/lib/db";

export async function GET() {
  const auth = await getAuthenticatedUser();
  const status = getAIProviderStatus(auth?.user.id);
  const runtimeKeys = auth ? getUserRuntimeKeys(auth.user.id) : null;

  return NextResponse.json({
    ...status,
    preferredProvider: runtimeKeys?.preferredProvider || "auto",
  });
}

export async function POST(req: Request) {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const updates: Record<string, string> = {};

    if (typeof body.preferredProvider === "string") {
      updates.preferredProvider = body.preferredProvider;
    }
    if (typeof body.geminiApiKey === "string") {
      updates.geminiApiKey = body.geminiApiKey.trim();
    }
    if (typeof body.openaiApiKey === "string") {
      updates.openaiApiKey = body.openaiApiKey.trim();
    }
    if (typeof body.groqApiKey === "string") {
      updates.groqApiKey = body.groqApiKey.trim();
    }
    if (typeof body.anthropicApiKey === "string") {
      updates.anthropicApiKey = body.anthropicApiKey.trim();
    }
    if (typeof body.elevenlabsApiKey === "string") {
      updates.elevenlabsApiKey = body.elevenlabsApiKey.trim();
    }

    updateUserRuntimeKeys(auth.user.id, updates);
    const status = getAIProviderStatus(auth.user.id);
    return NextResponse.json({ ok: true, status });
  } catch (err) {
    console.error("Update AI config error:", err);
    return NextResponse.json(
      { error: "Failed to save AI provider settings." },
      { status: 500 }
    );
  }
}
