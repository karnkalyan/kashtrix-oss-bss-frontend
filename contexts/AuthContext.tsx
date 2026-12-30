"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { apiRequest } from "@/lib/api";

export interface UserBranch {
  id: number;
  userId: number;
  branchId: number;
  branch: {
    id: number;
    name: string;
    code: string;
    isActive: boolean;
    parentId?: number | null;
    [key: string]: any;
  };
}

export interface UserRole {
  id: number;
  name: string;
  permissions: { id: number; name: string; menuName: string }[];
}

export interface AuthUser {
  id: number;
  email: string;
  name: string | null;
  roleId: number | null;
  role: UserRole | null;
  status: string;
  ispId: number | null;
  branchId: number | null;
  branch: any | null;
  userBranches: UserBranch[];
  profilePicture: string | null;
  department?: { id: number; name: string } | null;
  [key: string]: any;
}

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  impersonating: boolean;
  defaultReadPermissions: boolean;
  isSystemAdmin: boolean;
  isPlatformSuperAdmin: boolean;
  setUser: (user: AuthUser | null) => void;
  refreshUser: () => Promise<void>;
  hasPermission: (permission: string) => boolean;
  logout: () => Promise<void>;
  switchUser: (targetUserId: number) => Promise<void>;
  revertToAdmin: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [impersonating, setImpersonating] = useState(false);
  const [defaultReadPermissions, setDefaultReadPermissions] = useState(true);
  const [platformDisabledPermissions, setPlatformDisabledPermissions] = useState<string[]>([]);

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<string[]>;
      setPlatformDisabledPermissions(Array.isArray(custom.detail) ? custom.detail : []);
    };
    window.addEventListener("platform-disabled-permissions", handler);
    return () => window.removeEventListener("platform-disabled-permissions", handler);
  }, []);

  const setUser = useCallback((u: AuthUser | null) => {
    setUserState(u);
    if (typeof window !== "undefined") {
      const isRemembered = localStorage.getItem("remember-me") === "true";
      if (u) {
        if (isRemembered) {
          localStorage.setItem("user", JSON.stringify(u));
          sessionStorage.removeItem("user");
        } else {
          sessionStorage.setItem("user", JSON.stringify(u));
          localStorage.removeItem("user");
        }
      } else {
        localStorage.removeItem("user");
        sessionStorage.removeItem("user");
      }
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiRequest<{ user: AuthUser; impersonating?: boolean; defaultReadPermissions?: boolean }>("/auth/me");
      if (data?.user) {
        if (typeof window !== "undefined") {
          const storedBranch = localStorage.getItem("selected-branch-id");
          const roleLower = String(typeof data.user.role === "string" ? data.user.role : data.user.role?.name || "").toLowerCase();
          const isGlobal = roleLower === "administrator" || roleLower === "admin" || roleLower === "isp_admin" || roleLower === "global manager" || roleLower.startsWith("global ");
          if (!isGlobal && storedBranch && storedBranch !== "all") {
            const allowedIds = new Set<string>();
            if (data.user.branchId) allowedIds.add(String(data.user.branchId));
            if (Array.isArray((data.user as any).userBranches)) {
              (data.user as any).userBranches.forEach((ub: any) => {
                if (ub?.branchId) allowedIds.add(String(ub.branchId));
              });
            }
            if (!allowedIds.has(storedBranch)) {
              if (data.user.branchId) {
                localStorage.setItem("selected-branch-id", String(data.user.branchId));
              } else {
                localStorage.removeItem("selected-branch-id");
              }
            }
          }
        }
        setUser(data.user);
        setImpersonating(Boolean(data.impersonating));
        if (Array.isArray((data as any).platformDisabledPermissions)) {
          setPlatformDisabledPermissions((data as any).platformDisabledPermissions);
        } else if (Array.isArray((data.user as any).platformDisabledPermissions)) {
          setPlatformDisabledPermissions((data.user as any).platformDisabledPermissions);
        }
        if (data.defaultReadPermissions !== undefined) {
          setDefaultReadPermissions(Boolean(data.defaultReadPermissions));
        }
      }
    } catch (err) {
      // If /me fails (401), user is not authenticated
      console.warn("Auth refresh failed:", err);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [setUser]);

  const roleNameLower = String(typeof user?.role === "string" ? user.role : user?.role?.name || "").trim().toLowerCase();
  const isPlatformSuperAdmin = Boolean(user?.isPlatformSuperAdmin);
  const isSystemAdmin =
    isPlatformSuperAdmin ||
    roleNameLower === "administrator" ||
    roleNameLower === "admin" ||
    roleNameLower === "super admin" ||
    roleNameLower === "superadmin" ||
    roleNameLower === "isp_admin" ||
    roleNameLower === "isp admin" ||
    roleNameLower === "global admin" ||
    roleNameLower === "global_admin";

  const hasPermission = useCallback(
    (permission: string) => {
      if (!permission) return true;
      const lower = permission.toLowerCase();
      const isNegativeRestrictionFlag =
        lower.includes("_disable_") ||
        lower.startsWith("disable_") ||
        lower.endsWith("_readonly") ||
        lower === "sub_readonly";

      if (isNegativeRestrictionFlag) {
        if (isPlatformSuperAdmin || isSystemAdmin) return false;
        const permList = (user as any)?.effectivePermissions ?? user?.role?.permissions;
        if (!Array.isArray(permList)) return false;
        return permList.some((p: any) => p?.name === permission);
      }

      if (isPlatformSuperAdmin) return true;
      if (platformDisabledPermissions.some((p) => String(p).toLowerCase() === lower)) {
        return false;
      }
      if (isSystemAdmin) return true;
      const permList = (user as any)?.effectivePermissions ?? user?.role?.permissions;
      if (!Array.isArray(permList)) return false;
      return permList.some((p: any) => p?.name === permission);
    },
    [user, isPlatformSuperAdmin, isSystemAdmin, platformDisabledPermissions]
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest("/auth/logout", { method: "POST" });
    } catch (e) {
      console.error("Logout error:", e);
    } finally {
      setUser(null);
      if (typeof window !== "undefined") {
        localStorage.removeItem("selected-branch-id");
        localStorage.removeItem("user");
        sessionStorage.removeItem("user");
        window.location.href = "/login";
      }
    }
  }, [setUser]);

  const switchUser = useCallback(async (targetUserId: number) => {
    const res = await apiRequest<{ user: AuthUser }>("/auth/switch-user", {
      method: "POST",
      body: JSON.stringify({ targetUserId })
    });
    if (res?.user) {
      setUser(res.user);
      setImpersonating(true);
      if (typeof window !== "undefined") {
        if (res.user.branchId) {
          localStorage.setItem("selected-branch-id", String(res.user.branchId));
        } else {
          localStorage.removeItem("selected-branch-id");
        }
        window.location.href = "/dashboard/overview";
      }
    }
  }, [setUser]);

  const revertToAdmin = useCallback(async () => {
    const res = await apiRequest<{ user: AuthUser }>("/auth/switch-user", {
      method: "POST",
      body: JSON.stringify({ revertToAdmin: true })
    });
    if (res?.user) {
      setUser(res.user);
      setImpersonating(false);
      if (typeof window !== "undefined") {
        localStorage.removeItem("selected-branch-id");
        window.location.href = "/dashboard/overview";
      }
    }
  }, [setUser]);

  // On mount: try storage first, then validate via /me
  useEffect(() => {
    const isPublicAuthPage = typeof window !== "undefined" && ["/login", "/forgot-password", "/reset-password"].some(
      path => window.location.pathname === path || window.location.pathname.startsWith(`${path}/`)
    );
    if (typeof window !== "undefined") {
      const isRemembered = localStorage.getItem("remember-me") === "true";
      const stored = isRemembered
        ? localStorage.getItem("user")
        : sessionStorage.getItem("user");
      if (stored) {
        try {
          setUserState(JSON.parse(stored));
        } catch {
          // Invalid JSON, clear it
          localStorage.removeItem("user");
          sessionStorage.removeItem("user");
        }
      }
    }
    if (isPublicAuthPage) setLoading(false);
    else refreshUser();
  }, [refreshUser]);

  return (
    <AuthContext.Provider
      value={{ user, loading, impersonating, defaultReadPermissions, isSystemAdmin, isPlatformSuperAdmin, setUser, refreshUser, hasPermission, logout, switchUser, revertToAdmin }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
