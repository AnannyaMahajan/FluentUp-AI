import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import {
  createSpeakingSession,
  listUserSessions,
  todayDateString,
} from "@/lib/db";
import {
  DAILY_TOPICS,
  getTodayTopic,
  ROLEPLAY_SCENARIOS,
} from "@/lib/curriculum-data";
import { SessionMode } from "@/types";

export async function GET() {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sessions = listUserSessions(auth.user.id, 50);
  const todayTopic = getTodayTopic(
    todayDateString(),
    auth.profile.favoriteTopics
  );

  return NextResponse.json({
    sessions,
    todayTopic,
    allTopics: DAILY_TOPICS,
  });
}

export async function POST(req: Request) {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const mode = (body.mode as SessionMode) || "daily_meeting";
    const scenarioId = body.scenarioId ? String(body.scenarioId) : null;
    const topicId = body.topicId ? String(body.topicId) : null;

    let topicTitle = "Everyday Conversation";
    let greeting = `Hey ${auth.user.name}! It is so nice to talk with you today. How is your day going so far?`;

    if (mode === "roleplay" && scenarioId) {
      const scenario = ROLEPLAY_SCENARIOS.find((s) => s.id === scenarioId);
      if (scenario) {
        topicTitle = `Roleplay: ${scenario.title}`;
        greeting = scenario.openingLine;
      }
    } else if (mode === "daily_meeting") {
      const selectedTopic =
        (topicId && DAILY_TOPICS.find((t) => t.id === topicId)) ||
        getTodayTopic(todayDateString(), auth.profile.favoriteTopics);
      topicTitle = selectedTopic.title;
      greeting = selectedTopic.starterQuestion.replace(
        /^Hey!/,
        `Hey ${auth.user.name}!`
      );
    } else if (body.customTopic && String(body.customTopic).trim()) {
      topicTitle = String(body.customTopic).trim();
      greeting = `Hey ${auth.user.name}! You picked "${topicTitle}" — I'd love to hear what's on your mind about it! Where should we start?`;
    }

    const created = createSpeakingSession({
      userId: auth.user.id,
      mode,
      scenarioId,
      topic: topicTitle,
      difficultyLevel: auth.profile.englishLevel,
      initialAssistantGreeting: greeting,
    });

    return NextResponse.json(created);
  } catch (err) {
    console.error("Create session error:", err);
    return NextResponse.json(
      { error: "Failed to start speaking session." },
      { status: 500 }
    );
  }
}
