import { NextResponse } from "next/server";
import { createUserAccount, findUserByEmail, getUserProfile } from "@/lib/db";
import { hashPassword, setAuthCookie, verifyPassword } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();

    // Quick-start learner account option for instant onboarding & testing
    if (body.quickStart === true) {
      const demoEmail = "learner@fluentup.local";
      let found = findUserByEmail(demoEmail);
      if (!found) {
        const { hash, salt } = hashPassword("fluentup-local-learner");
        const created = createUserAccount(demoEmail, "Alex", hash, salt);
        await setAuthCookie(created.id);
        return NextResponse.json({
          user: created,
          profile: getUserProfile(created.id),
        });
      }
      await setAuthCookie(found.user.id);
      return NextResponse.json({
        user: found.user,
        profile: getUserProfile(found.user.id),
      });
    }

    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !password) {
      return NextResponse.json(
        { error: "Please enter both email and password." },
        { status: 400 }
      );
    }

    const found = findUserByEmail(email);
    if (!found || !verifyPassword(password, found.passwordHash, found.salt)) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    await setAuthCookie(found.user.id);
    const profile = getUserProfile(found.user.id);
    return NextResponse.json({ user: found.user, profile });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Sign in failed. Please try again." },
      { status: 500 }
    );
  }
}
