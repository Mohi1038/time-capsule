import crypto from "node:crypto";
import { getSigningSecret } from "@/lib/auth/session";

export function signMediaUrl(
  mediaId: string,
  userId: string,
  ttlSeconds = 3600
): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const data = `v2:${mediaId}:${userId}:${exp}`;
  const sig = crypto
    .createHmac("sha512", getSigningSecret())
    .update(data)
    .digest("base64url");
  return `/api/media/${encodeURIComponent(mediaId)}?uid=${encodeURIComponent(
    userId
  )}&exp=${exp}&sig=${encodeURIComponent(sig)}`;
}

export function verifyMediaSignature(
  mediaId: string,
  userId: string,
  expStr: string | null,
  sig: string | null
): boolean {
  if (!mediaId || !userId || !expStr || !sig) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Math.floor(Date.now() / 1000) > exp) {
    return false;
  }

  let actual: Buffer;
  try {
    actual = Buffer.from(sig, "base64url");
  } catch {
    return false;
  }

  const expectedV2 = crypto
    .createHmac("sha512", getSigningSecret())
    .update(`v2:${mediaId}:${userId}:${exp}`)
    .digest();
  if (actual.length === expectedV2.length) {
    return crypto.timingSafeEqual(actual, expectedV2);
  }

  // Legacy SHA-256 signature support during transition
  const expectedLegacy = crypto
    .createHmac("sha256", getSigningSecret())
    .update(`${mediaId}:${userId}:${exp}`)
    .digest();
  if (actual.length !== expectedLegacy.length) return false;
  return crypto.timingSafeEqual(actual, expectedLegacy);
}
