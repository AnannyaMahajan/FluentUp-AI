import crypto from "node:crypto";
import { cookies } from "next/headers";
import {
  ensureServerlessUserRestored,
  findUserById,
  getUserProfile,
} from "@/lib/db";
import { User, UserProfile } from "@/types";

const SESSION_COOKIE_NAME = "fluentup_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

function getAuthSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    "fluentup-dev-secret-change-in-production-2026"
  );
}

export function hashPassword(password: string, salt?: string): {
  salt: string;
  hash: string;
} {
  const usedSalt = salt || crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, usedSalt, 64).toString("hex");
  return { salt: usedSalt, hash: derived };
}

export function verifyPassword(
  password: string,
  expectedHash: string,
  salt: string
): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

interface SessionPayload {
  uid: string;
  exp: number;
  user?: User;
  profile?: Partial<UserProfile>;
}

export function createSessionToken(userId: string): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const user = findUserById(userId) || undefined;
  const fullProfile = getUserProfile(userId);
  const profile: Partial<UserProfile> | undefined = fullProfile
    ? {
        appName: fullProfile.appName,
        englishLevel: fullProfile.englishLevel,
        primaryGoal: fullProfile.primaryGoal,
        dailyGoalMinutes: fullProfile.dailyGoalMinutes,
        targetAccent: fullProfile.targetAccent,
        favoriteTopics: fullProfile.favoriteTopics,
        correctionMode: fullProfile.correctionMode,
        onboardingCompleted: fullProfile.onboardingCompleted,
      }
    : undefined;

  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp, user, profile } satisfies SessionPayload)
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expectedSig = crypto
      .createHmac("sha256", getAuthSecret())
      .update(payload)
      .digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!decoded.uid || !decoded.exp) return null;
    if (decoded.exp < Math.floor(Date.now() / 1000)) return null;
    return decoded;
  } catch {
    return null;
  }
}

export async function setAuthCookie(userId: string): Promise<void> {
  const token = createSessionToken(userId);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearAuthCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getAuthenticatedUser(): Promise<{
  user: User;
  profile: UserProfile;
} | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const sessionData = verifySessionToken(token);
  if (!sessionData) return null;

  let user = findUserById(sessionData.uid);
  if (!user && sessionData.user) {
    ensureServerlessUserRestored(sessionData.user, sessionData.profile);
    user = findUserById(sessionData.uid);
  }
  if (!user) return null;

  const profile = getUserProfile(sessionData.uid);
  if (!profile) return null;

  return { user, profile };
}
