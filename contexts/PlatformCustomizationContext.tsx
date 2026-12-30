"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

export interface PageContentOverride {
  title?: string;
  description?: string;
  bannerNotice?: string;
}

export interface PlatformCustomizationConfig {
  serviceNameOverride: string | null;
  hiddenMenus: string[];
  hiddenSubmenus: string[];
  hiddenPages: string[];
  renamedMenus: Record<string, string>;
  renamedSubmenus: Record<string, string>;
  pageContentOverrides: Record<string, PageContentOverride>;
  serviceLabels: Record<string, string>;
  permittedPageItems: Record<string, string[]>;
  disabledPermissions: string[];
  reportColumns: Record<string, string[]>;
}

const EMPTY_CONFIG: PlatformCustomizationConfig = {
  serviceNameOverride: null,
  hiddenMenus: [],
  hiddenSubmenus: [],
  hiddenPages: [],
  renamedMenus: {},
  renamedSubmenus: {},
  pageContentOverrides: {},
  serviceLabels: {},
  permittedPageItems: {},
  disabledPermissions: [],
  reportColumns: {},
};

interface PlatformCustomizationContextType {
  customization: PlatformCustomizationConfig;
  loading: boolean;
  refreshCustomization: () => Promise<void>;
  isMenuHidden: (menuTitle: string) => boolean;
  isSubmenuHidden: (href: string) => boolean;
  isPageHidden: (pathname: string) => boolean;
  getMenuLabel: (menuTitle: string) => string;
  getSubmenuLabel: (href: string, fallbackTitle: string) => string;
  getServiceLabel: (codeOrKey: string, fallbackName: string) => string;
  getPageOverride: (pathname: string) => PageContentOverride | null;
  isPageItemPermitted: (pageKey: string, itemKey: string) => boolean;
  isPermissionDisabled: (permission: string) => boolean;
  isReportColumnAllowed: (reportKey: string, columnKey: string) => boolean;
  getPermittedReportColumns: (reportKey: string) => string[] | null;
}

const PlatformCustomizationContext = createContext<PlatformCustomizationContextType>({
  customization: EMPTY_CONFIG,
  loading: false,
  refreshCustomization: async () => {},
  isMenuHidden: () => false,
  isSubmenuHidden: () => false,
  isPageHidden: () => false,
  getMenuLabel: (t) => t,
  getSubmenuLabel: (_h, f) => f,
  getServiceLabel: (_c, f) => f,
  getPageOverride: () => null,
  isPageItemPermitted: () => true,
  isPermissionDisabled: () => false,
  isReportColumnAllowed: () => true,
  getPermittedReportColumns: () => null,
});

export function PlatformCustomizationProvider({ children }: { children: React.ReactNode }) {
  const { user, isPlatformSuperAdmin } = useAuth();
  const [customization, setCustomization] = useState<PlatformCustomizationConfig>(EMPTY_CONFIG);
  const [loading, setLoading] = useState(false);

  const refreshCustomization = useCallback(async () => {
    if (!user) {
      setCustomization(EMPTY_CONFIG);
      window.dispatchEvent(new CustomEvent("platform-disabled-permissions", { detail: [] }));
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{ success: boolean; data: PlatformCustomizationConfig }>(
        "/platform-customization/active",
        { suppressToast: true }
      );
      if (res?.data) {
        const merged = { ...EMPTY_CONFIG, ...res.data };
        setCustomization(merged);
        window.dispatchEvent(
          new CustomEvent("platform-disabled-permissions", {
            detail: Array.isArray(merged.disabledPermissions) ? merged.disabledPermissions : [],
          })
        );
      }
    } catch {
      // Keep safe defaults if endpoint fails
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refreshCustomization();
  }, [refreshCustomization]);

  useEffect(() => {
    const handler = () => {
      refreshCustomization();
    };
    window.addEventListener("platform-customization-updated", handler);
    return () => window.removeEventListener("platform-customization-updated", handler);
  }, [refreshCustomization]);

  const isMenuHidden = useCallback(
    (menuTitle: string) => {
      if (isPlatformSuperAdmin) return false;
      return customization.hiddenMenus.includes(menuTitle);
    },
    [customization.hiddenMenus, isPlatformSuperAdmin]
  );

  const isSubmenuHidden = useCallback(
    (href: string) => {
      if (isPlatformSuperAdmin) return false;
      return customization.hiddenSubmenus.includes(href) || customization.hiddenPages.includes(href);
    },
    [customization.hiddenSubmenus, customization.hiddenPages, isPlatformSuperAdmin]
  );

  const isPageHidden = useCallback(
    (pathname: string) => {
      if (isPlatformSuperAdmin || !pathname) return false;
      if (pathname.startsWith("/support/software-forum")) return false;
      return customization.hiddenPages.some(
        (blocked) => pathname === blocked || pathname.startsWith(`${blocked}/`)
      );
    },
    [customization.hiddenPages, isPlatformSuperAdmin]
  );

  const getMenuLabel = useCallback(
    (menuTitle: string) => {
      const custom = customization.renamedMenus?.[menuTitle];
      return custom && custom.trim() ? custom.trim() : menuTitle;
    },
    [customization.renamedMenus]
  );

  const getSubmenuLabel = useCallback(
    (href: string, fallbackTitle: string) => {
      const custom = customization.renamedSubmenus?.[href];
      return custom && custom.trim() ? custom.trim() : fallbackTitle;
    },
    [customization.renamedSubmenus]
  );

  const getServiceLabel = useCallback(
    (codeOrKey: string, fallbackName: string) => {
      if (!codeOrKey) return fallbackName;
      const map = customization.serviceLabels || {};
      const match = map[codeOrKey] || map[codeOrKey.toUpperCase()] || map[codeOrKey.toLowerCase()];
      return match && match.trim() ? match.trim() : fallbackName;
    },
    [customization.serviceLabels]
  );

  const getPageOverride = useCallback(
    (pathname: string): PageContentOverride | null => {
      if (!pathname) return null;
      return customization.pageContentOverrides?.[pathname] || null;
    },
    [customization.pageContentOverrides]
  );

  const isPageItemPermitted = useCallback(
    (pageKey: string, itemKey: string) => {
      if (isPlatformSuperAdmin) return true;
      const list = customization.permittedPageItems?.[pageKey];
      if (!Array.isArray(list) || list.length === 0) return true;
      return list.includes(itemKey);
    },
    [customization.permittedPageItems, isPlatformSuperAdmin]
  );

  const isPermissionDisabled = useCallback(
    (permission: string) => {
      if (isPlatformSuperAdmin || !permission) return false;
      const lower = permission.toLowerCase();
      return (customization.disabledPermissions || []).some((p) => String(p).toLowerCase() === lower);
    },
    [customization.disabledPermissions, isPlatformSuperAdmin]
  );

  const getPermittedReportColumns = useCallback(
    (reportKey: string): string[] | null => {
      if (isPlatformSuperAdmin || !reportKey) return null;
      const cols = customization.reportColumns?.[reportKey];
      return Array.isArray(cols) && cols.length > 0 ? cols : null;
    },
    [customization.reportColumns, isPlatformSuperAdmin]
  );

  const isReportColumnAllowed = useCallback(
    (reportKey: string, columnKey: string) => {
      if (isPlatformSuperAdmin || !reportKey || !columnKey) return true;
      const cols = customization.reportColumns?.[reportKey];
      if (!Array.isArray(cols) || cols.length === 0) return true;
      return cols.includes(columnKey);
    },
    [customization.reportColumns, isPlatformSuperAdmin]
  );

  return (
    <PlatformCustomizationContext.Provider
      value={{
        customization,
        loading,
        refreshCustomization,
        isMenuHidden,
        isSubmenuHidden,
        isPageHidden,
        getMenuLabel,
        getSubmenuLabel,
        getServiceLabel,
        getPageOverride,
        isPageItemPermitted,
        isPermissionDisabled,
        isReportColumnAllowed,
        getPermittedReportColumns,
      }}
    >
      {children}
    </PlatformCustomizationContext.Provider>
  );
}

export function usePlatformCustomization() {
  return useContext(PlatformCustomizationContext);
}
