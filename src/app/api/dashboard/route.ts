import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import {
  getAllUserVocabulary,
  getOrGenerateDailyUpgrades,
  getOrGenerateDailyVocabulary,
  getPronunciationAttempts,
  getRecentMistakes,
  listUserSessions,
  todayDateString,
} from "@/lib/db";
import { getTodayTopic } from "@/lib/curriculum-data";
import { getAIProviderStatus } from "@/lib/ai-provider";

export async function GET() {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = auth.user.id;
  const sessions = listUserSessions(userId, 100);
  const activeOrCompletedSessions = sessions.filter((s) => s.turnCount > 0);
  const allVocab = getAllUserVocabulary(userId);
  const todayVocab = getOrGenerateDailyVocabulary(userId);
  const todayUpgrades = getOrGenerateDailyUpgrades(userId);
  const mistakes = getRecentMistakes(userId, 60);
  const pronAttempts = getPronunciationAttempts(userId);
  const aiStatus = getAIProviderStatus(userId);

  // Total speaking minutes strictly from real recorded durations
  const sessionSeconds = activeOrCompletedSessions.reduce(
    (sum, s) => sum + s.durationSeconds,
    0
  );
  const drillSeconds = pronAttempts.length * 8;
  const totalSpeakingMinutes = Math.round((sessionSeconds + drillSeconds) / 60);

  const vocabularyLearnedCount = allVocab.filter((v) => v.practiced).length;

  // Grammar accuracy ONLY when sessions with turns exist
  const grammarSessions = activeOrCompletedSessions.filter(
    (s) => typeof s.grammarAccuracy === "number"
  );
  const grammarAccuracy =
    grammarSessions.length > 0
      ? Math.round(
          grammarSessions.reduce((sum, s) => sum + (s.grammarAccuracy || 0), 0) /
            grammarSessions.length
        )
      : null;

  // Pronunciation score ONLY when voice turns or pronunciation lab attempts exist
  const clarityPool: number[] = [
    ...activeOrCompletedSessions
      .filter((s) => s.voiceTurnCount > 0 && typeof s.avgClarityScore === "number")
      .map((s) => s.avgClarityScore as number),
    ...pronAttempts.map((a) => a.clarityScore),
  ];
  const pronunciationScore =
    clarityPool.length > 0
      ? Math.round(clarityPool.reduce((a, b) => a + b, 0) / clarityPool.length)
      : null;

  // Fluency & Confidence strictly derived from real measured WPM, fillers, pauses, and voice turns
  const wpmPool: number[] = [
    ...activeOrCompletedSessions
      .filter((s) => typeof s.avgWpm === "number" && (s.avgWpm as number) > 0)
      .map((s) => s.avgWpm as number),
    ...pronAttempts
      .filter((a) => typeof a.wpm === "number" && (a.wpm as number) > 0)
      .map((a) => a.wpm as number),
  ];

  const avgWpm =
    wpmPool.length > 0
      ? Math.round(wpmPool.reduce((a, b) => a + b, 0) / wpmPool.length)
      : null;

  const totalVoiceTurns =
    activeOrCompletedSessions.reduce((s, x) => s + x.voiceTurnCount, 0) +
    pronAttempts.length;

  const totalFillers =
    activeOrCompletedSessions.reduce((s, x) => s + x.fillerCount, 0) +
    pronAttempts.reduce((s, x) => s + x.fillerWords.length, 0);

  const totalPauses =
    activeOrCompletedSessions.reduce((s, x) => s + x.pauseCount, 0) +
    pronAttempts.reduce((s, x) => s + x.pauseCount, 0);

  let fluencyScore: number | null = null;
  let speakingConfidence: number | null = null;

  if (totalVoiceTurns > 0 && pronunciationScore !== null) {
    const fillerRatePerTurn = totalFillers / totalVoiceTurns;
    const pauseRatePerTurn = totalPauses / totalVoiceTurns;
    const wpmDeviationPenalty =
      avgWpm !== null
        ? avgWpm >= 110 && avgWpm <= 165
          ? 0
          : Math.min(18, Math.round(Math.abs(avgWpm - 135) / 4))
        : 5;

    fluencyScore = Math.max(
      35,
      Math.min(
        100,
        Math.round(
          pronunciationScore * 0.55 +
            45 -
            wpmDeviationPenalty -
            Math.min(20, fillerRatePerTurn * 6) -
            Math.min(18, pauseRatePerTurn * 6)
        )
      )
    );

    speakingConfidence = Math.max(
      40,
      Math.min(
        100,
        Math.round(
          fluencyScore * 0.6 +
            pronunciationScore * 0.4 -
            Math.min(12, pauseRatePerTurn * 4)
        )
      )
    );
  }

  // Build 7-day real historical activity series
  const weeklyActivity = Array.from({ length: 7 }, (_, idx) => {
    const dt = new Date();
    dt.setDate(dt.getDate() - (6 - idx));
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const d = String(dt.getDate()).padStart(2, "0");
    const dateKey = `${y}-${m}-${d}`;
    const dayLabel = dt.toLocaleDateString("en-US", { weekday: "short" });

    const daySessions = activeOrCompletedSessions.filter((s) =>
      s.startedAt.startsWith(dateKey)
    );
    const dayDrills = pronAttempts.filter((a) => a.createdAt.startsWith(dateKey));

    const mins = Number(
      (
        (daySessions.reduce((acc, s) => acc + s.durationSeconds, 0) +
          dayDrills.length * 8) /
        60
      ).toFixed(1)
    );

    const dayGrammarVals = daySessions
      .map((s) => s.grammarAccuracy)
      .filter((v): v is number => typeof v === "number");
    const dayGrammar =
      dayGrammarVals.length > 0
        ? Math.round(
            dayGrammarVals.reduce((a, b) => a + b, 0) / dayGrammarVals.length
          )
        : null;

    const dayPronVals = [
      ...daySessions
        .map((s) => s.avgClarityScore)
        .filter((v): v is number => typeof v === "number"),
      ...dayDrills.map((a) => a.clarityScore),
    ];
    const dayPron =
      dayPronVals.length > 0
        ? Math.round(dayPronVals.reduce((a, b) => a + b, 0) / dayPronVals.length)
        : null;

    return {
      date: dateKey,
      dayLabel,
      minutes: mins,
      turns: daySessions.reduce((acc, s) => acc + s.turnCount, 0) + dayDrills.length,
      grammarAccuracy: dayGrammar,
      pronunciationScore: dayPron,
    };
  });

  // Mistake category breakdown & real improvement areas
  const mistakeCategoryCounts: Record<string, number> = {};
  for (const m of mistakes) {
    mistakeCategoryCounts[m.category] = (mistakeCategoryCounts[m.category] || 0) + 1;
  }

  const soundCounts: Record<string, number> = {};
  for (const att of pronAttempts) {
    for (const s of att.difficultSounds) {
      soundCounts[s.sound] = (soundCounts[s.sound] || 0) + 1;
    }
  }

  const improvementAreas: Array<{
    title: string;
    type: "grammar" | "pronunciation" | "fluency";
    occurrences: number;
    actionHref: string;
    tip: string;
  }> = [];

  for (const [cat, count] of Object.entries(mistakeCategoryCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)) {
    const sample = mistakes.find((m) => m.category === cat);
    improvementAreas.push({
      title: cat,
      type: "grammar",
      occurrences: count,
      actionHref: "/speaking-room",
      tip: sample ? `Example fix: "${sample.corrected}"` : "Practice in live chat.",
    });
  }

  for (const [snd, count] of Object.entries(soundCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)) {
    improvementAreas.push({
      title: snd,
      type: "pronunciation",
      occurrences: count,
      actionHref: "/pronunciation-lab",
      tip: "Target this sound in Pronunciation Lab with repeat attempts.",
    });
  }

  if (totalVoiceTurns > 0 && totalFillers / totalVoiceTurns >= 1.5) {
    improvementAreas.push({
      title: "Filler Word Reduction",
      type: "fluency",
      occurrences: totalFillers,
      actionHref: "/speaking-room",
      tip: "Pause silently for half a second instead of saying 'um' or 'uh'.",
    });
  }

  const todayStr = todayDateString();
  const todayTopic = getTodayTopic(todayStr, auth.profile.favoriteTopics);
  const completedDailyMeetingToday = activeOrCompletedSessions.some(
    (s) => s.mode === "daily_meeting" && s.startedAt.startsWith(todayStr)
  );
  const todayMinutes = Math.round(
    weeklyActivity[weeklyActivity.length - 1]?.minutes || 0
  );

  return NextResponse.json({
    user: auth.user,
    profile: auth.profile,
    aiStatus,
    metrics: {
      dailyStreak: auth.profile.currentStreak,
      longestStreak: auth.profile.longestStreak,
      totalSpeakingMinutes,
      todayMinutes,
      dailyGoalMinutes: auth.profile.dailyGoalMinutes,
      vocabularyLearned: vocabularyLearnedCount,
      grammarAccuracy,
      pronunciationScore,
      speakingConfidence,
      fluencyScore,
      avgWpm,
      totalSessions: activeOrCompletedSessions.length,
      totalVoiceTurns,
      totalFillers,
    },
    todayTopic,
    completedDailyMeetingToday,
    todayVocab,
    todayUpgrades,
    weeklyActivity,
    improvementAreas,
    recentMistakes: mistakes.slice(0, 8),
    recentSessions: sessions.slice(0, 5),
  });
}
