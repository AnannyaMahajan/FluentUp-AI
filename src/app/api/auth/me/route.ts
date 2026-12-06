import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";

export async function GET() {
  const auth = await getAuthenticatedUser();
  if (!auth) {
    return NextResponse.json({ authenticated: false, user: null, profile: null });
  }
  return NextResponse.json({
    authenticated: true,
    user: auth.user,
    profile: auth.profile,
  });
}
