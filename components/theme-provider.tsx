"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ThemeProviderProps } from "next-themes";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { getDynamicBaseUrl } from "@/lib/api";
import { applyThemeTokens, type ThemeTokens } from "@/lib/theme-runtime";

// Separated into its own component so it can use useTheme()
function ThemeSyncer() {
  const { resolvedTheme } = useTheme();
  const [tenantTokens, setTenantTokens] = useState<ThemeTokens | null>(null);
  const cacheKey = "active-tenant-theme-tokens";

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const base = getDynamicBaseUrl().replace(/\/+$/, "");
        const branch = localStorage.getItem("selected-branch-id");
        const response = await fetch(base + "/themes/active", { credentials: "include", headers: branch ? { "x-selected-branch-id": branch } : undefined });
        if (response.ok) {
          const payload = await response.json();
          if (active && payload?.data?.tokens) {
            setTenantTokens(payload.data.tokens);
            localStorage.setItem(cacheKey, JSON.stringify(payload.data.tokens));
            return;
          }
        }
        // Fallback to public active theme so /login also renders the published global theme
        const pubRes = await fetch(base + "/themes/active/public", { credentials: "include" });
        if (!pubRes.ok) return;
        const pubPayload = await pubRes.json();
        if (active && pubPayload?.data?.tokens) {
          setTenantTokens(pubPayload.data.tokens);
          localStorage.setItem(cacheKey, JSON.stringify(pubPayload.data.tokens));
        }
      } catch {}
    };
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) setTenantTokens(JSON.parse(cached));
    } catch {
      localStorage.removeItem(cacheKey);
    }
    load();
    const changed = (event: Event) => {
      const tokens = (event as CustomEvent).detail?.tokens;
      if (tokens) {
        setTenantTokens(tokens);
        localStorage.setItem(cacheKey, JSON.stringify(tokens));
      }
      else load();
    };
    const storageChanged = (event: StorageEvent) => {
      if (event.key !== cacheKey) return;
      if (!event.newValue) {
        load();
        return;
      }
      try {
        setTenantTokens(JSON.parse(event.newValue));
      } catch {
        load();
      }
    };
    window.addEventListener("tenant-theme-changed", changed);
    window.addEventListener("storage", storageChanged);
    return () => {
      active = false;
      window.removeEventListener("tenant-theme-changed", changed);
      window.removeEventListener("storage", storageChanged);
    };
  }, []);

  const [templateSyncTick, setTemplateSyncTick] = useState(0);
  const lastTemplateKeyRef = useRef<string>("");

  useEffect(() => {
    const onTemplateChanged = () => {
      const root = document.documentElement;
      const key = `${root.dataset.uiTemplate || ""}|${root.dataset.uiStyle || ""}`;
      if (key === lastTemplateKeyRef.current) return;
      setTemplateSyncTick((t) => t + 1);
    };
    window.addEventListener("ui-template-changed", onTemplateChanged);
    return () => window.removeEventListener("ui-template-changed", onTemplateChanged);
  }, []);

  useEffect(() => {
    if (!resolvedTheme) return;
    
    const isDark = resolvedTheme === "dark";
    const root = document.documentElement;
    const activeUiTpl = root.dataset.uiTemplate;
    const isExternalTemplate = Boolean(activeUiTpl && activeUiTpl !== "kashtrix-default");
    const isSimulStyle = root.dataset.uiStyle === "simul-oss-bss";
    lastTemplateKeyRef.current = `${activeUiTpl || ""}|${root.dataset.uiStyle || ""}`;

    root.classList.add("js-loaded");
    root.classList.remove("no-js");

    if (isDark) {
      root.classList.add("dark");
      root.style.colorScheme = "dark";
    } else {
      root.classList.remove("dark");
      root.style.colorScheme = "light";
    }

    // When a dedicated UI theme template (e.g. Simul OSS BSS, Skote, OneUI, Velzon, etc.) is active,
    // let ui-theme-templates.css own all light/dark CSS tokens — never overwrite them with Kashtrix purple inline vars.
    if (!isExternalTemplate && !isSimulStyle) {
      if (isDark) {
        root.style.setProperty("--theme-bg", "#09050f");
        root.style.setProperty("--theme-text", "#ffffff");
        root.style.setProperty("--theme-card", "#1a0d24");
        root.style.setProperty("--theme-card-foreground", "#ffffff");
        root.style.setProperty("--theme-border", "#342044");
        root.style.setProperty("--theme-muted", "#2b0d3a");
        root.style.setProperty("--theme-muted-foreground", "#b8a8c2");
        document.body.style.backgroundColor = "#09050f";
        document.body.style.color = "#ffffff";
      } else {
        root.style.setProperty("--theme-bg", "#f8f7fa");
        root.style.setProperty("--theme-text", "#1b1024");
        root.style.setProperty("--theme-card", "#ffffff");
        root.style.setProperty("--theme-card-foreground", "#1b1024");
        root.style.setProperty("--theme-border", "#e8dff0");
        root.style.setProperty("--theme-muted", "#f4eeff");
        root.style.setProperty("--theme-muted-foreground", "#6f6078");
        document.body.style.backgroundColor = "#f8f7fa";
        document.body.style.color = "#1b1024";
      }

      if (tenantTokens) applyThemeTokens(tenantTokens, isDark ? "dark" : "light");
      root.dataset.tenantTheme = tenantTokens ? "active" : "default";
    }

    // Trigger a re-render of all components that depend on theme
    window.dispatchEvent(new CustomEvent('themechange', { detail: { theme: resolvedTheme } }));
  }, [resolvedTheme, tenantTokens, templateSyncTick]);

  return null;
}

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      storageKey="theme"
      {...props}
    >
      <ThemeSyncer />
      {children}
    </NextThemesProvider>
  );
}
