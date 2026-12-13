import { NextRequest, NextResponse } from "next/server";
import {
  hashPassword,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth/session";
import {
  ensureUserPqKeys,
  mutateDb,
  sanitizeUserProfile,
} from "@/lib/backend/local-store";
import { checkRateLimitAsync, getClientIp } from "@/lib/security/rate-limit";

export async function POST(req: NextRequest) {
  let body: { email?: string; password?: string };
  try {
    body = (await req.json()) as { email?: string; password?: string };
  } catch {
    return NextResponse.json({ error: "invalid request body." }, { status: 400 });
  }

  try {
    const email = (body.email ?? "").trim().toLowerCase();
    const password = body.password ?? "";

    const ip = getClientIp(req);
    const limit = await checkRateLimitAsync(
      `login:${ip}:${email}`,
      15,
      10 * 60 * 1000
    );
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "too many sign-in attempts. please wait a few minutes." },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfterSeconds) },
        }
      );
    }

    if (!email || !password) {
      return NextResponse.json(
        { error: "email and password are required." },
        { status: 400 }
      );
    }

    const result = await mutateDb((db) => {
      const user = db.users.find((u) => u.email === email);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        return { error: "invalid email or password." };
      }
      if (!user.passwordHash.startsWith("scrypt2$")) {
        user.passwordHash = hashPassword(password);
      }
      ensureUserPqKeys(user);
      return { user: sanitizeUserProfile(user, user.id) };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: 401 });
    }

    await setSessionCookie(result.user.id);
    return NextResponse.json({ user: result.user });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "could not sign in right now. please try again." },
      { status: 500 }
    );
  }
}
