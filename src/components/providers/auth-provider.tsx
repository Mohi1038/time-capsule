"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { UserProfile } from "@/lib/types";
import type { InitialAuthState } from "@/lib/auth/server-auth";
import { useTheme } from "./theme-provider";

interface AuthContextValue {
  user: UserProfile | null;
  unreadCount: number;
  hasDemoItems: boolean;
  loading: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
  enterDemo: () => Promise<UserProfile | null>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  unreadCount: 0,
  hasDemoItems: false,
  loading: false,
  refresh: async () => {},
  logout: async () => {},
  enterDemo: async () => null,
});

export function AuthProvider({
  children,
  initialAuth,
}: {
  children: React.ReactNode;
  initialAuth?: InitialAuthState;
}) {
  const [user, setUser] = useState<UserProfile | null>(
    initialAuth?.user ?? null
  );
  const [unreadCount, setUnreadCount] = useState(
    initialAuth?.unreadCount ?? 0
  );
  const [hasDemoItems, setHasDemoItems] = useState(
    initialAuth?.hasDemoItems ?? false
  );
  const [loading, setLoading] = useState(!initialAuth);
  const { setTheme } = useTheme();

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        setUser(null);
        setUnreadCount(0);
        setHasDemoItems(false);
        return;
      }
      const data = (await res.json()) as {
        user: UserProfile | null;
        unreadCount?: number;
        hasDemoItems?: boolean;
      };
      setUser(data.user ?? null);
      setUnreadCount(data.unreadCount ?? 0);
      setHasDemoItems(Boolean(data.hasDemoItems));
      if (data.user?.theme) {
        setTheme(data.user.theme);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [setTheme]);

  useEffect(() => {
    const id = setTimeout(() => {
      void refresh();
    }, 0);
    return () => clearTimeout(id);
  }, [refresh]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setUnreadCount(0);
    setHasDemoItems(false);
  }, []);

  const enterDemo = useCallback(async () => {
    const res = await fetch("/api/auth/demo", { method: "POST" });
    if (!res.ok) return null;
    const data = (await res.json()) as { user: UserProfile };
    await refresh();
    return data.user;
  }, [refresh]);

  return (
    <AuthContext.Provider
      value={{
        user,
        unreadCount,
        hasDemoItems,
        loading,
        refresh,
        logout,
        enterDemo,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
