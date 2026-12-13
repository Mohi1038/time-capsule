import { NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth/session";
import { mutateDb, sanitizeUserProfile } from "@/lib/backend/local-store";
import { ensureDemoAccount } from "@/lib/backend/demo-seed";

export async function POST() {
  const user = await mutateDb((db) => {
    const demo = ensureDemoAccount(db);
    return sanitizeUserProfile(demo, demo.id);
  });

  await setSessionCookie(user.id);
  return NextResponse.json({ user });
}
