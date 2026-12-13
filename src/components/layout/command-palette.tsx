"use client";

import React, { useEffect, useState } from "react";
import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Compass,
  Feather,
  FolderArchive,
  Palette,
  Search,
  User,
  Users,
} from "lucide-react";
import { useTheme } from "@/components/providers/theme-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { usePets } from "@/components/pets/pet-context";
import type { CapsuleView, ThemePreset } from "@/lib/types";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const THEME_OPTIONS: { id: ThemePreset; label: string; hint: string }[] = [
  { id: "midnight", label: "midnight", hint: "charcoal, olive & muted film" },
  { id: "warm-paper", label: "warm paper", hint: "cream parchment & espresso" },
  { id: "soft-pastel", label: "soft pastel", hint: "alabaster & eucalyptus" },
  { id: "monochrome", label: "monochrome", hint: "black, white & grey" },
  { id: "personal", label: "personal", hint: "your own accent & grain" },
];

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const router = useRouter();
  const { updateTheme } = useTheme();
  const { user, refresh } = useAuth();
  const { triggerReplayTour } = usePets();
  const [capsules, setCapsules] = useState<CapsuleView[]>([]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open || !user) return;
    fetch("/api/capsules")
      .then((r) => (r.ok ? r.json() : { capsules: [] }))
      .then((d: { capsules?: CapsuleView[] }) => {
        setCapsules(d.capsules ?? []);
      })
      .catch(() => {});
  }, [open, user]);

  if (!open) return null;

  const go = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };

  const switchTheme = async (preset: ThemePreset) => {
    updateTheme({ preset });
    if (user && !user.isDemoAccount) {
      await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: { ...user.theme, preset } }),
      });
      await refresh();
    }
    onOpenChange(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] px-4 bg-[var(--tc-backdrop)] backdrop-blur-sm tc-lower"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="w-full max-w-lg rounded-xl bg-[var(--tc-elevated)] border border-[var(--tc-hairline-strong)] shadow-[var(--tc-shadow)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <Command label="command palette" className="w-full">
          <div className="flex items-center gap-3 px-4 py-3 hairline-b">
            <Search className="w-4 h-4 text-[var(--tc-muted)] shrink-0" />
            <Command.Input
              autoFocus
              placeholder="jump to a page, capsule, or theme..."
              className="w-full bg-transparent text-sm text-[var(--tc-ink)] placeholder:text-[var(--tc-muted)] focus:outline-none tc-lower"
            />
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="text-xs text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer"
            >
              esc
            </button>
          </div>

          <Command.List className="max-h-[340px] overflow-y-auto p-2 space-y-2">
            <Command.Empty className="py-8 text-center text-sm text-[var(--tc-muted)]">
              nothing here for that.
            </Command.Empty>

            <Command.Group
              heading="go to"
              className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-[var(--tc-muted)]"
            >
              <Command.Item
                onSelect={() => go("/")}
                className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm aria-selected:bg-[var(--tc-surface)] cursor-pointer"
              >
                <Compass className="w-4 h-4 text-[var(--tc-muted)]" />
                <span>home</span>
              </Command.Item>
              <Command.Item
                onSelect={() => go("/compose")}
                className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm aria-selected:bg-[var(--tc-surface)] cursor-pointer"
              >
                <Feather className="w-4 h-4 text-[var(--tc-accent)]" />
                <span>write a story</span>
              </Command.Item>
              <Command.Item
                onSelect={() => go("/calendar")}
                className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm aria-selected:bg-[var(--tc-surface)] cursor-pointer"
              >
                <Calendar className="w-4 h-4 text-[var(--tc-accent)]" />
                <span>calendar</span>
              </Command.Item>
              <Command.Item
                onSelect={() => go("/capsules")}
                className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm aria-selected:bg-[var(--tc-surface)] cursor-pointer"
              >
                <FolderArchive className="w-4 h-4 text-[var(--tc-muted)]" />
                <span>capsules</span>
              </Command.Item>
              <Command.Item
                onSelect={() => go("/together")}
                className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm aria-selected:bg-[var(--tc-surface)] cursor-pointer"
              >
                <Users className="w-4 h-4 text-[var(--tc-muted)]" />
                <span>together</span>
              </Command.Item>
              {!user?.isDemoAccount && (
                <>
                  <Command.Item
                    onSelect={() => go("/profile")}
                    className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm aria-selected:bg-[var(--tc-surface)] cursor-pointer"
                  >
                    <User className="w-4 h-4 text-[var(--tc-muted)]" />
                    <span>you &amp; settings</span>
                  </Command.Item>
                  <Command.Item
                    onSelect={() => {
                      onOpenChange(false);
                      triggerReplayTour();
                      router.push("/");
                    }}
                    className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm aria-selected:bg-[var(--tc-surface)] cursor-pointer"
                  >
                    <Compass className="w-4 h-4 text-[var(--tc-accent)]" />
                    <span>replay pet guide</span>
                  </Command.Item>
                </>
              )}
            </Command.Group>

            {capsules.length > 0 && (
              <Command.Group
                heading="capsules"
                className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-[var(--tc-muted)]"
              >
                {capsules.slice(0, 8).map((v) => (
                  <Command.Item
                    key={v.capsule.id}
                    value={`${v.capsule.title} ${v.capsule.category}`}
                    onSelect={() =>
                      go(
                        v.capsule.status === "draft"
                          ? `/compose/${v.capsule.id}`
                          : `/capsules/${v.capsule.id}`
                      )
                    }
                    className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-sm aria-selected:bg-[var(--tc-surface)] cursor-pointer"
                  >
                    <span className="truncate font-serif text-base">
                      {v.capsule.title}
                    </span>
                    <span className="text-xs text-[var(--tc-muted)] shrink-0">
                      {v.capsule.status === "sealed" && v.isUnlockable
                        ? "ready"
                        : v.capsule.status}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            <Command.Group
              heading="theme"
              className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-[var(--tc-muted)]"
            >
              {THEME_OPTIONS.map((t) => (
                <Command.Item
                  key={t.id}
                  onSelect={() => switchTheme(t.id)}
                  className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-sm aria-selected:bg-[var(--tc-surface)] cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Palette className="w-3.5 h-3.5 text-[var(--tc-accent)]" />
                    <span>{t.label}</span>
                  </span>
                  <span className="text-xs text-[var(--tc-muted)]">{t.hint}</span>
                </Command.Item>
              ))}
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
