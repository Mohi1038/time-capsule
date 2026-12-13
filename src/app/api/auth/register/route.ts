import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { hashPassword, setSessionCookie } from "@/lib/auth/session";
import { mutateDb, sanitizeUserProfile } from "@/lib/backend/local-store";
import { createUserPqKeyBundle } from "@/lib/crypto/post-quantum";
import { checkRateLimitAsync, getClientIp } from "@/lib/security/rate-limit";
import {
  DEFAULT_CATEGORIES,
  DEFAULT_NOTIFICATION_PREFS,
  DEFAULT_PETS,
  DEFAULT_THEME_CONFIG,
} from "@/lib/types";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = await checkRateLimitAsync(
    `register:${ip}`,
    10,
    15 * 60 * 1000
  );
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "too many sign-up attempts. please wait a few minutes." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  let body: {
    email?: string;
    password?: string;
    displayName?: string;
    intro?: string;
  };
  try {
    body = (await req.json()) as {
      email?: string;
      password?: string;
      displayName?: string;
      intro?: string;
    };
  } catch {
    return NextResponse.json({ error: "invalid request body." }, { status: 400 });
  }

  try {
    const email = (body.email ?? "").trim().toLowerCase();
    const password = body.password ?? "";
    const displayName =
      (body.displayName ?? "").trim().slice(0, 80) ||
      email.split("@")[0] ||
      "keeper";
    const intro = (body.intro ?? "").trim().slice(0, 280);

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "please enter a valid email address." },
        { status: 400 }
      );
    }
    if (password.length < 8) {
      return NextResponse.json(
        { error: "password must be at least 8 characters." },
        { status: 400 }
      );
    }

    const result = await mutateDb((db) => {
      const existing = db.users.find((u) => u.email === email);
      if (existing) {
        return {
          error: "an account with that email already exists.",
          status: 409 as const,
        };
      }
      const userId = crypto.randomUUID();
      const newUser = {
        id: userId,
        email,
        displayName,
        intro,
        avatarMediaId: null,
        passwordHash: hashPassword(password),
        pqKeys: createUserPqKeyBundle(userId),
        theme: { ...DEFAULT_THEME_CONFIG },
        customCategories: [...DEFAULT_CATEGORIES],
        notificationPrefs: { ...DEFAULT_NOTIFICATION_PREFS },
        pets: [...DEFAULT_PETS],
        petsEnabled: true,
        createdAt: new Date().toISOString(),
      };
      db.users.push(newUser);
      return { user: sanitizeUserProfile(newUser, userId) };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    await setSessionCookie(result.user.id);
    return NextResponse.json({ user: result.user }, { status: 201 });
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "could not create account right now. please try again." },
      { status: 500 }
    );
  }
}
