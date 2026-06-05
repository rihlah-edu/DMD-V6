"use client";

import { createContext, useContext, useMemo, ReactNode, useEffect, useRef } from "react";
import { useSession, signIn, signOut } from "next-auth/react";

interface User {
  id: string;
  name: string;
  email?: string;
  username?: string;
  phone?: string;
  role: string;
  status: string;
  isPremium: boolean;
  madrasaId?: string;
  madrasaName?: string;
  madrasaIsPremium: boolean;
  examinerClassIds?: string[] | null;
  examinerId?: string | null;
  examId?: string | null;
  expiresAt?: string | null;
  subscriptionPlan?: string | null;
  subscriptionEndDate?: string | null;
  forceReauth?: boolean;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  isPremium: boolean;
  isAdmin: boolean;
  isNazim: boolean;
  isUstad: boolean;
  isMumtahin: boolean;
  isParent: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { data: session, status } = useSession();
  const hasForceReauthRef = useRef(false);

  const user = useMemo<User | null>(() => {
    if (!session?.user) return null;
    const u = session.user as any;
    return {
      id: u.id || "",
      name: u.name || "",
      email: u.email || undefined,
      username: u.username || undefined,
      phone: u.phone || undefined,
      role: u.role || "",
      status: u.status || "",
      isPremium: u.isPremium || u.madrasaIsPremium || false,
      madrasaId: u.madrasaId,
      madrasaName: u.madrasaName,
      madrasaIsPremium: u.madrasaIsPremium || false,
      examinerClassIds: u.examinerClassIds || null,
      examinerId: u.examinerId || null,
      examId: u.examId || null,
      expiresAt: u.expiresAt || null,
      subscriptionPlan: u.subscriptionPlan || null,
      subscriptionEndDate: u.subscriptionEndDate || null,
      forceReauth: u.forceReauth || false,
    };
  }, [session]);

  // ── Handle force reauth: auto-logout when subscription grace period expires ──
  useEffect(() => {
    if (user?.forceReauth && !hasForceReauthRef.current) {
      hasForceReauthRef.current = true;
      // Store a flag in localStorage so the login page can show a message
      try {
        localStorage.setItem("dmd-force-reauth-reason", "subscription_changed");
      } catch {
        // localStorage may not be available
      }
      // Force sign out — user must re-login to get updated subscription status
      signOut({ redirect: false }).then(() => {
        window.location.href = "/";
      });
    }
    // Reset the ref when user logs out
    if (!user) {
      hasForceReauthRef.current = false;
    }
  }, [user]);

  const login = async (username: string, password: string) => {
    try {
      const result = await signIn("credentials", {
        username,
        password,
        redirect: false,
      });

      if (result?.error) {
        return { success: false, error: "نام یا پاسورڈ غلط ہے" };
      }
      return { success: true };
    } catch {
      return { success: false, error: "لاگ ان میں مسئلہ ہوا" };
    }
  };

  const logout = async () => {
    await signOut({ redirect: false });
    window.location.href = "/";
  };

  const value: AuthContextType = useMemo(() => ({
    user,
    isLoading: status === "loading",
    isAuthenticated: !!user,
    login,
    logout,
    isPremium: user?.isPremium || user?.madrasaIsPremium || false,
    isAdmin: user?.role === "ADMIN",
    isNazim: user?.role === "NAZIM",
    isUstad: user?.role === "USTAD",
    isMumtahin: user?.role === "MUMTAHIN",
    isParent: user?.role === "PARENT",
  }), [user, status]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
