import { NextResponse } from "next/server";
import { getAuthenticatedUser, setAuthCookie } from "@/lib/auth";
import { findUserById, updateUserProfile } from "@/lib/db";

export async function PATCH(req: Request) {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const updatedProfile = updateUserProfile(auth.user.id, {
      name: body.name,
      appName: body.appName,
      englishLevel: body.englishLevel,
      primaryGoal: body.primaryGoal,
      dailyGoalMinutes:
        typeof body.dailyGoalMinutes === "number"
          ? body.dailyGoalMinutes
          : undefined,
      targetAccent: body.targetAccent,
      favoriteTopics: Array.isArray(body.favoriteTopics)
        ? body.favoriteTopics
        : undefined,
      correctionMode: body.correctionMode,
      preferredVoiceURI: body.preferredVoiceURI,
      onboardingCompleted:
        typeof body.onboardingCompleted === "boolean"
          ? body.onboardingCompleted
          : undefined,
    });

    const updatedUser = findUserById(auth.user.id);
    await setAuthCookie(auth.user.id);
    return NextResponse.json({ user: updatedUser, profile: updatedProfile });
  } catch (err) {
    console.error("Profile update error:", err);
    return NextResponse.json(
      { error: "Failed to update profile." },
      { status: 500 }
    );
  }
}
