"use client";

import { useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { apiRequest } from "@/lib/api";
import toast from "react-hot-toast";

const REPORT_INTERVAL_MS = 30_000;

type BrowserBattery = {
  level?: number;
};

type NavigatorWithBattery = Navigator & {
  getBattery?: () => Promise<BrowserBattery>;
};

export function FieldStaffLocationTracker() {
  const { user, loading, isSystemAdmin, hasPermission } = useAuth();
  const lastReportAt = useRef(0);
  const permissionToastShown = useRef(false);

  const roleName =
    typeof user?.role === "string" ? user.role : user?.role?.name;
  const normalizedRole = String(roleName || "").toLowerCase();
  const isAdminLike =
    isSystemAdmin ||
    normalizedRole.includes("admin") ||
    normalizedRole.includes("manager") ||
    normalizedRole.includes("owner") ||
    normalizedRole.includes("accountant") ||
    normalizedRole.includes("support") ||
    normalizedRole.includes("noc");
  const isFieldStaffRole =
    normalizedRole.includes("field staff") ||
    normalizedRole.includes("field_staff") ||
    normalizedRole.includes("field technician") ||
    normalizedRole.includes("lineman");
  const hasExplicitGpsPermission =
    !isAdminLike &&
    Array.isArray(user?.role?.permissions) &&
    user.role.permissions.some((p) => p?.name === "gps_submit_own");
  const shouldTrack = !isAdminLike && (isFieldStaffRole || hasExplicitGpsPermission);

  useEffect(() => {
    if (loading || !user || !shouldTrack || typeof navigator === "undefined") return;

    if (!navigator.geolocation) {
      return;
    }

    let stopped = false;

    const reportPosition = async (position: GeolocationPosition) => {
      const now = Date.now();
      if (now - lastReportAt.current < REPORT_INTERVAL_MS) return;
      lastReportAt.current = now;

      let battery: number | undefined;
      try {
        const batteryManager = await (navigator as NavigatorWithBattery).getBattery?.();
        if (typeof batteryManager?.level === "number") {
          battery = Math.round(batteryManager.level * 100);
        }
      } catch {
        // Battery information is optional and unavailable in some browsers.
      }

      const coordinates = position.coords;
      await apiRequest("/gps/update", {
        method: "POST",
        suppressToast: true,
        body: JSON.stringify({
          latitude: coordinates.latitude,
          longitude: coordinates.longitude,
          accuracy: coordinates.accuracy,
          altitude: coordinates.altitude,
          speed: coordinates.speed,
          heading: coordinates.heading,
          battery,
          deviceTimestamp: new Date(position.timestamp).toISOString(),
          permissionStatus: "GRANTED",
        }),
      }).catch((error) => {
        console.error("[Field Staff GPS] Failed to report location:", error);
      });
    };

    const notifyOncePerSession = (key: string, message: string) => {
      if (stopped || permissionToastShown.current) return;
      try {
        if (typeof window !== "undefined" && sessionStorage.getItem(key) === "1") {
          permissionToastShown.current = true;
          return;
        }
        if (typeof window !== "undefined") sessionStorage.setItem(key, "1");
      } catch {
        // Ignore storage errors in restricted environments
      }
      permissionToastShown.current = true;
      toast(message, { duration: 6_000 });
    };

    const handleLocationError = (error: GeolocationPositionError) => {
      if (stopped) return;
      if (error.code === error.PERMISSION_DENIED) {
        notifyOncePerSession(
          "field_staff_gps_denied_notified",
          "Location access is disabled for this browser. Enable Location permission if you are on field duty."
        );
        return;
      }
      // POSITION_UNAVAILABLE / TIMEOUT commonly happen indoors or on desktop browsers without GPS hardware.
      // Log quietly without spamming error toasts across pages.
      console.warn("[Field Staff GPS] Location temporarily unavailable:", error.message || error.code);
    };

    const watchId = navigator.geolocation.watchPosition(
      reportPosition,
      handleLocationError,
      {
        enableHighAccuracy: false,
        maximumAge: 30_000,
        timeout: 20_000,
      }
    );

    const refreshPosition = () => {
      if (document.visibilityState !== "visible") return;
      navigator.geolocation.getCurrentPosition(
        reportPosition,
        handleLocationError,
        {
          enableHighAccuracy: false,
          maximumAge: 30_000,
          timeout: 20_000,
        }
      );
    };

    window.addEventListener("focus", refreshPosition);
    document.addEventListener("visibilitychange", refreshPosition);

    return () => {
      stopped = true;
      navigator.geolocation.clearWatch(watchId);
      window.removeEventListener("focus", refreshPosition);
      document.removeEventListener("visibilitychange", refreshPosition);
    };
  }, [hasPermission, loading, shouldTrack, user]);

  return null;
}
