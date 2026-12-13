import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRelativeUnlock(unlockIso: string, nowMs = Date.now()): string {
  const target = Date.parse(unlockIso);
  if (Number.isNaN(target)) return "";
  const diff = target - nowMs;
  const abs = Math.abs(diff);

  const minutes = Math.floor(abs / 60_000);
  const hours = Math.floor(abs / 3_600_000);
  const days = Math.floor(abs / 86_400_000);
  const months = Math.floor(days / 30);
  const years = Math.floor(days / 365);

  if (diff <= 0) {
    if (hours < 1) return "ready now";
    if (days < 1) return `ready since ${hours}h ago`;
    if (days === 1) return "unlocked yesterday";
    if (days < 30) return `${days} days ago`;
    if (months < 12) return `${months} ${months === 1 ? "month" : "months"} ago`;
    return `${years} ${years === 1 ? "year" : "years"} ago`;
  }

  if (minutes < 60) return `in ${Math.max(1, minutes)} min`;
  if (hours < 24) return `in ${hours} ${hours === 1 ? "hour" : "hours"}`;
  if (days < 30) {
    const remHours = hours % 24;
    return remHours > 0 ? `${days}d · ${remHours}h` : `in ${days} ${days === 1 ? "day" : "days"}`;
  }
  if (months < 12) {
    const remDays = days % 30;
    return remDays > 0 ? `${months}mo · ${remDays}d` : `in ${months} ${months === 1 ? "month" : "months"}`;
  }
  const remMonths = months % 12;
  return remMonths > 0 ? `${years}y · ${remMonths}mo` : `in ${years} ${years === 1 ? "year" : "years"}`;
}

export function toLocalDateKey(date: Date | string): string {
  if (typeof date === "string") {
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
    const parsed = new Date(date);
    if (!Number.isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      const m = String(parsed.getMonth() + 1).padStart(2, "0");
      const d = String(parsed.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
  }
  const dObj = date instanceof Date ? date : new Date();
  const y = dObj.getFullYear();
  const m = String(dObj.getMonth() + 1).padStart(2, "0");
  const d = String(dObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatLongDate(dateOrIso: string | Date): string {
  const d =
    typeof dateOrIso === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateOrIso)
      ? new Date(`${dateOrIso}T12:00:00`)
      : new Date(dateOrIso);
  if (Number.isNaN(d.getTime())) return String(dateOrIso);
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  })
    .format(d)
    .toLowerCase();
}

export function formatShortDate(dateOrIso: string | Date): string {
  const d =
    typeof dateOrIso === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateOrIso)
      ? new Date(`${dateOrIso}T12:00:00`)
      : new Date(dateOrIso);
  if (Number.isNaN(d.getTime())) return String(dateOrIso);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
    .format(d)
    .toLowerCase();
}

export function formatDurationSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}
