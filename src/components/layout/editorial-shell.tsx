"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as Popover from "@radix-ui/react-popover";
import { Bell, Calendar, Compass, Feather, FolderArchive, User } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { BrandLogo } from "@/components/ui/brand-logo";
import { PetMenuPopover } from "@/components/pets/pet-menu-popover";
import { CommandPalette } from "./command-palette";
import type { NotificationItem } from "@/lib/types";
import { cn, formatShortDate } from "@/lib/utils";

const TOP_LINKS = [
  { href: "/compose", label: "write" },
  { href: "/calendar", label: "calendar" },
  { href: "/capsules", label: "capsules" },
  { href: "/together", label: "together" },
];

export function EditorialShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, unreadCount, refresh } = useAuth();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    if (!notifOpen || !user) return;
    fetch("/api/notifications")
      .then((r) => (r.ok ? r.json() : { notifications: [] }))
      .then((d: { notifications?: NotificationItem[] }) => {
        setNotifications(d.notifications ?? []);
      })
      .catch(() => {});
  }, [notifOpen, user]);

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() }))
    );
    await refresh();
  };

  const markOneRead = async (id: string) => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    await refresh();
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--tc-canvas)] text-[var(--tc-ink)] pb-20 md:pb-0">
      {/* Quiet Medium-style single-row header */}
      <header className="sticky top-0 z-30 h-14 bg-[color-mix(in_srgb,var(--tc-canvas)_94%,transparent)] backdrop-blur-sm hairline-b tc-lower">
        <div className="w-full h-full px-6 sm:px-10 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 font-serif text-xl tracking-tight text-[var(--tc-ink)] hover:opacity-80 transition-opacity"
          >
            <BrandLogo className="w-[18px] h-[18px]" />
            <span>time capsule</span>
          </Link>

          <div className="flex items-center gap-6">
            <nav aria-label="primary" className="hidden md:flex items-center gap-6">
              {TOP_LINKS.map((item) => {
                const active = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "text-sm transition-colors",
                      active
                        ? "text-[var(--tc-ink)]"
                        : "text-[var(--tc-muted)] hover:text-[var(--tc-ink)]"
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            {user ? (
              <div className="flex items-center gap-3.5">
                <PetMenuPopover />
                <Popover.Root open={notifOpen} onOpenChange={setNotifOpen}>
                  <Popover.Trigger asChild>
                    <button
                      type="button"
                      aria-label="notifications"
                      className="relative p-1.5 text-[var(--tc-muted)] hover:text-[var(--tc-ink)] transition-colors cursor-pointer"
                    >
                      <Bell className="w-4 h-4" />
                      {unreadCount > 0 && (
                        <span
                          aria-label={`${unreadCount} unread`}
                          className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[var(--tc-accent)]"
                        />
                      )}
                    </button>
                  </Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Content
                      align="end"
                      sideOffset={8}
                      className="z-50 w-80 rounded-xl bg-[var(--tc-elevated)] border border-[var(--tc-hairline-strong)] shadow-[var(--tc-shadow)] p-4 tc-lower"
                    >
                      <div className="flex items-center justify-between pb-2.5 hairline-b">
                        <span className="text-sm font-medium">reminders</span>
                        {notifications.some((n) => !n.readAt) && (
                          <button
                            type="button"
                            onClick={markAllRead}
                            className="text-xs text-[var(--tc-muted)] hover:text-[var(--tc-ink)] cursor-pointer"
                          >
                            mark all read
                          </button>
                        )}
                      </div>
                      <div className="max-h-72 overflow-y-auto divide-y divide-[var(--tc-hairline)]">
                        {notifications.length === 0 ? (
                          <p className="py-6 text-sm text-[var(--tc-muted)] text-center">
                            nothing right now.
                          </p>
                        ) : (
                          notifications.map((n) => (
                            <Link
                              key={n.id}
                              href={n.href}
                              onClick={() => {
                                void markOneRead(n.id);
                                setNotifOpen(false);
                              }}
                              className="block py-3 hover:opacity-80 transition-opacity"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-sm text-[var(--tc-ink)]">
                                  {n.title}
                                </p>
                                {!n.readAt && (
                                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[var(--tc-accent)] shrink-0" />
                                )}
                              </div>
                              <p className="text-xs text-[var(--tc-muted)] mt-0.5">
                                {n.body}
                              </p>
                              <p className="text-[11px] text-[var(--tc-slate)] mt-1">
                                {formatShortDate(n.createdAt)}
                              </p>
                            </Link>
                          ))
                        )}
                      </div>
                    </Popover.Content>
                  </Popover.Portal>
                </Popover.Root>

                <Link
                  href="/profile"
                  aria-label="you and settings"
                  className={cn(
                    "w-7 h-7 rounded-full overflow-hidden flex items-center justify-center border transition-colors",
                    pathname.startsWith("/profile")
                      ? "border-[var(--tc-ink)]"
                      : "border-[var(--tc-hairline-strong)] hover:border-[var(--tc-ink)]"
                  )}
                >
                  {user.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={user.avatarUrl}
                      alt={user.displayName}
                      className="w-full h-full object-cover editorial-photo"
                    />
                  ) : (
                    <span className="text-xs text-[var(--tc-ink)]">
                      {user.displayName.slice(0, 1).toLowerCase()}
                    </span>
                  )}
                </Link>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <PetMenuPopover />
                <Link
                  href="/auth"
                  className="text-sm px-4 py-1 rounded-full bg-[var(--tc-seal)] text-[var(--tc-seal-ink)] hover:opacity-90 transition-opacity"
                >
                  enter
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      {/* Mobile bottom bar */}
      {user && (
        <nav
          aria-label="mobile navigation"
          className="md:hidden fixed bottom-3 inset-x-4 z-30 rounded-full bg-[color-mix(in_srgb,var(--tc-elevated)_94%,transparent)] backdrop-blur-md border border-[var(--tc-hairline-strong)] shadow-[var(--tc-shadow)] px-3 py-1.5 flex items-center justify-around tc-lower"
        >
          <MobileNavItem
            href="/"
            label="home"
            active={pathname === "/"}
            icon={<Compass className="w-4 h-4" />}
          />
          <MobileNavItem
            href="/calendar"
            label="calendar"
            active={pathname.startsWith("/calendar")}
            icon={<Calendar className="w-4 h-4" />}
          />
          <MobileNavItem
            href="/compose"
            label="write"
            active={pathname.startsWith("/compose")}
            icon={<Feather className="w-4 h-4" />}
          />
          <MobileNavItem
            href="/capsules"
            label="capsules"
            active={pathname.startsWith("/capsules")}
            icon={<FolderArchive className="w-4 h-4" />}
          />
          <MobileNavItem
            href="/profile"
            label="you"
            active={pathname.startsWith("/profile")}
            icon={<User className="w-4 h-4" />}
          />
        </nav>
      )}

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  );
}

function MobileNavItem({
  href,
  label,
  active,
  icon,
}: {
  href: string;
  label: string;
  active: boolean;
  icon: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex flex-col items-center justify-center gap-0.5 px-2.5 py-1 text-[11px] transition-colors",
        active ? "text-[var(--tc-ink)]" : "text-[var(--tc-muted)]"
      )}
    >
      {icon}
      <span>{label}</span>
    </Link>
  );
}
