"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { CardContainer } from "@/components/ui/card-container";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { CalendarDateInput } from "@/components/ui/calendar-date-input";
import {
    Navigation,
    Battery,
    Clock,
    MapPin,
    Loader2,
    Radio,
    WifiOff,
    Play,
    Pause,
    RotateCcw,
    Route as RouteIcon,
    Search,
    Footprints,
    AlertTriangle,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useWebSocket } from "@/contexts/WebSocketContext";
import { useCalendarSystem } from "@/contexts/CalendarSystemContext";
import type { GpsStopMarker, GpsTrailPoint } from "./field-staff-leaflet-map";

const FieldStaffLeafletMap = dynamic(() => import("./field-staff-leaflet-map"), {
    ssr: false,
    loading: () => (
        <div className="w-full h-full flex items-center justify-center bg-muted/30 text-xs text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin mr-2" /> Loading map...
        </div>
    ),
});

interface FieldStaffLocation {
    userId: number;
    name: string;
    email: string;
    role: string;
    department: string;
    latestLocation: {
        latitude: number;
        longitude: number;
        accuracy?: number | null;
        battery?: number | null;
        timestamp: string;
        receivedAt?: string;
        permissionStatus?: string;
    } | null;
    locationStatus: "current" | "stale" | "unavailable" | "permission_denied";
    ageSeconds: number | null;
}

interface RouteSummary {
    totalPoints: number;
    totalDistanceMeters: number;
    totalDistanceKm: number;
    durationMinutes: number;
    stops: GpsStopMarker[];
    gaps: Array<{ from: string; to: string; durationMinutes: number }>;
}

function formatDuration(mins: number) {
    if (!mins || mins <= 0) return "0m";
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function formatLastSeenAge(ageSeconds: number | null | undefined, timestamp?: string | null) {
    let sec = typeof ageSeconds === "number" && Number.isFinite(ageSeconds) ? ageSeconds : null;
    if (sec === null && timestamp) {
        const diff = Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000);
        if (Number.isFinite(diff) && diff >= 0) sec = diff;
    }
    if (sec === null) return "Never reported";
    if (sec < 60) return "Just now";
    if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
    if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`;
    return `${Math.floor(sec / 86400)}d ago`;
}

function getEffectivePresence(staff: FieldStaffLocation): { state: "live" | "idle" | "offline"; label: string } {
    if (!staff.latestLocation?.timestamp || staff.locationStatus === "unavailable" || staff.locationStatus === "permission_denied") {
        return { state: "offline", label: staff.locationStatus === "permission_denied" ? "GPS Denied" : "Offline" };
    }
    const age = typeof staff.ageSeconds === "number"
        ? staff.ageSeconds
        : Math.floor((Date.now() - new Date(staff.latestLocation.timestamp).getTime()) / 1000);
    if (age <= 600) return { state: "live", label: "Live" };
    if (age <= 3600) return { state: "idle", label: `Idle · ${Math.floor(age / 60)}m` };
    return { state: "offline", label: `Offline · ${formatLastSeenAge(age)}` };
}

export function FieldStaffMap() {
    const { formatDate, formatTime, formatDateTime, timezone } = useCalendarSystem();
    const [staffList, setStaffList] = useState<FieldStaffLocation[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedStaff, setSelectedStaff] = useState<FieldStaffLocation | null>(null);
    const [staffSearch, setStaffSearch] = useState("");
    const [onlyActive, setOnlyActive] = useState(false);

    // Route History & Playback state
    const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
    const [selectedDate, setSelectedDate] = useState<string>(todayIso);
    const [trail, setTrail] = useState<GpsTrailPoint[]>([]);
    const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
    const [loadingHistory, setLoadingHistory] = useState(false);
    const [activeIndex, setActiveIndex] = useState<number | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [playbackSpeed, setPlaybackSpeed] = useState<number>(2);

    const { on, isConnected } = useWebSocket();

    const fetchLocations = useCallback(async () => {
        try {
            setIsLoading(true);
            const response = await apiRequest<{ success: boolean; data: FieldStaffLocation[] }>(
                "/gps/field-staff"
            );
            if (response?.success) {
                const nextStaff = response.data || [];
                setStaffList(nextStaff);
                setSelectedStaff((current) =>
                    nextStaff.find((staff) => staff.userId === current?.userId) ||
                    nextStaff.find((staff) => staff.latestLocation && staff.locationStatus !== "permission_denied") ||
                    nextStaff[0] ||
                    null
                );
            }
        } catch (err) {
            console.error("Failed to fetch staff locations:", err);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        void fetchLocations();
    }, [fetchLocations]);

    // Fetch historical GPS route for selected staff + date
    const fetchHistory = useCallback(async (userId: number, dateStr: string) => {
        setLoadingHistory(true);
        setIsPlaying(false);
        try {
            const qs = dateStr ? `?date=${encodeURIComponent(dateStr)}&limit=1500` : "?limit=500";
            const res = await apiRequest<{ success: boolean; data: GpsTrailPoint[]; summary?: RouteSummary }>(
                `/gps/history/${userId}${qs}`,
                { suppressToast: true }
            );
            const pts = Array.isArray(res?.data) ? res.data : [];
            setTrail(pts);
            setRouteSummary(res?.summary || null);
            setActiveIndex(pts.length > 0 ? pts.length - 1 : null);
        } catch {
            setTrail([]);
            setRouteSummary(null);
            setActiveIndex(null);
        } finally {
            setLoadingHistory(false);
        }
    }, []);

    useEffect(() => {
        if (selectedStaff?.userId) {
            void fetchHistory(selectedStaff.userId, selectedDate);
        }
    }, [selectedStaff?.userId, selectedDate, fetchHistory]);

    // Route playback timer
    useEffect(() => {
        if (!isPlaying || trail.length < 2) return;
        const intervalMs = Math.max(120, Math.round(900 / playbackSpeed));
        const timer = setInterval(() => {
            setActiveIndex((cur) => {
                const next = cur === null ? 0 : cur + 1;
                if (next >= trail.length) {
                    setIsPlaying(false);
                    return trail.length - 1;
                }
                return next;
            });
        }, intervalMs);
        return () => clearInterval(timer);
    }, [isPlaying, playbackSpeed, trail.length]);

    // Live WebSocket updates
    useEffect(() => {
        const unsubscribe = on("gps.location.updated", (event: {
            userId: number;
            latestLocation: FieldStaffLocation["latestLocation"];
        }) => {
            if (!event?.userId || !event.latestLocation) return;

            setStaffList((current) =>
                current.map((staff) =>
                    staff.userId === Number(event.userId)
                        ? {
                            ...staff,
                            latestLocation: event.latestLocation,
                            locationStatus: "current",
                            ageSeconds: 0,
                        }
                        : staff
                )
            );
            setSelectedStaff((current) => {
                if (current?.userId !== Number(event.userId)) return current;
                if (selectedDate === todayIso && event.latestLocation) {
                    setTrail((prev) => [
                        ...prev,
                        {
                            latitude: event.latestLocation!.latitude,
                            longitude: event.latestLocation!.longitude,
                            accuracy: event.latestLocation!.accuracy,
                            battery: event.latestLocation!.battery,
                            timestamp: event.latestLocation!.timestamp,
                        },
                    ]);
                }
                return {
                    ...current,
                    latestLocation: event.latestLocation,
                    locationStatus: "current",
                    ageSeconds: 0,
                };
            });
        });

        return () => {
            unsubscribe();
        };
    }, [on, selectedDate, todayIso]);

    const filteredStaff = useMemo(() => {
        const q = staffSearch.trim().toLowerCase();
        return staffList.filter((s) => {
            if (onlyActive && getEffectivePresence(s).state !== "live") return false;
            if (!q) return true;
            return (
                s.name.toLowerCase().includes(q) ||
                s.email.toLowerCase().includes(q) ||
                s.role.toLowerCase().includes(q) ||
                s.department.toLowerCase().includes(q)
            );
        });
    }, [staffList, staffSearch, onlyActive]);

    const liveStaffCount = useMemo(() => staffList.filter((s) => getEffectivePresence(s).state === "live").length, [staffList]);
    const offlineStaffCount = staffList.length - liveStaffCount;

    const activePoint = activeIndex !== null && trail[activeIndex] ? trail[activeIndex] : null;
    const mapLat = activePoint?.latitude ?? selectedStaff?.latestLocation?.latitude ?? null;
    const mapLng = activePoint?.longitude ?? selectedStaff?.latestLocation?.longitude ?? null;

    const handleTogglePlay = () => {
        if (trail.length < 2) return;
        if (!isPlaying && (activeIndex === null || activeIndex >= trail.length - 1)) {
            setActiveIndex(0);
        }
        setIsPlaying((p) => !p);
    };

    return (
        <CardContainer className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h3 className="font-semibold text-lg flex items-center gap-2">
                        <Navigation className="h-5 w-5 text-primary" /> Field Staff Live GPS &amp; Route Playback
                    </h3>
                    <p className="text-xs text-muted-foreground">
                        Real-time technician tracking with daily route history, stops, distance &amp; animated GPS playback
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Badge variant="outline" className={liveStaffCount > 0 ? "text-xs border-emerald-500/40 text-emerald-600" : "text-xs text-muted-foreground"}>
                        {liveStaffCount} live · {offlineStaffCount} offline · {staffList.length} total
                    </Badge>
                    <Badge
                        variant="outline"
                        className={isConnected
                            ? "border-emerald-500/40 bg-emerald-500/5 text-emerald-600"
                            : "border-amber-500/40 bg-amber-500/5 text-amber-600"}
                    >
                        {isConnected
                            ? <><Radio className="mr-1.5 h-3.5 w-3.5 animate-pulse" /> Socket connected</>
                            : <><WifiOff className="mr-1.5 h-3.5 w-3.5" /> Reconnecting</>}
                    </Badge>
                </div>
            </div>

            {!isLoading && staffList.length > 0 && liveStaffCount === 0 && (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
                    <div className="flex items-center gap-2">
                        <WifiOff className="h-4 w-4 shrink-0" />
                        <span>
                            <strong>No field staff are currently live / checked in.</strong> Showing last known historical GPS fixes — click &ldquo;All Recent&rdquo; or pick a date to replay past routes.
                        </span>
                    </div>
                </div>
            )}

            {isLoading && staffList.length === 0 ? (
                <div className="flex items-center justify-center h-64 bg-muted/20 rounded-lg">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
            ) : staffList.length === 0 ? (
                <div className="text-center py-12 bg-muted/20 rounded-lg text-muted-foreground">
                    <MapPin className="h-10 w-10 mx-auto mb-2 opacity-40" />
                    <p className="font-medium">No live field staff location reported yet</p>
                    <p className="text-xs mt-1">Field staff can enable GPS tracking on the mobile staff app</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    {/* Left Column: Searchable Staff List */}
                    <div className="lg:col-span-3 space-y-2.5 flex flex-col">
                        <div className="relative">
                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                            <Input
                                value={staffSearch}
                                onChange={(e) => setStaffSearch(e.target.value)}
                                placeholder="Search staff..."
                                className="pl-8 h-8 text-xs"
                            />
                        </div>
                        <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={onlyActive}
                                onChange={(e) => setOnlyActive(e.target.checked)}
                                className="rounded"
                            />
                            Only live / checked-in staff
                        </label>
                        <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
                            {filteredStaff.length === 0 ? (
                                <div className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                                    {onlyActive ? "No field staff currently live." : "No matching staff found."}
                                </div>
                            ) : filteredStaff.map((staff) => {
                                const presence = getEffectivePresence(staff);
                                return (
                                    <div
                                        key={staff.userId}
                                        onClick={() => setSelectedStaff(staff)}
                                        className={`p-3 rounded-lg border cursor-pointer transition-all ${
                                            selectedStaff?.userId === staff.userId
                                                ? "border-primary bg-primary/5 shadow-sm"
                                                : "hover:bg-muted/40"
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-1">
                                            <div className="font-medium text-sm truncate">{staff.name}</div>
                                            <Badge
                                                variant="outline"
                                                className={`text-[10px] shrink-0 ${
                                                    presence.state === "live"
                                                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                                        : presence.state === "idle"
                                                            ? "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                                                            : "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                                                }`}
                                            >
                                                {presence.label}
                                            </Badge>
                                        </div>
                                        <div className="text-[11px] text-muted-foreground truncate mt-0.5">{staff.role} · {staff.department}</div>
                                        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground mt-2">
                                            <span className="flex items-center gap-1 truncate">
                                                <Clock className="h-3 w-3 shrink-0" />
                                                {staff.latestLocation?.timestamp ? formatDateTime(staff.latestLocation.timestamp) : "No GPS fix"}
                                            </span>
                                            {staff.latestLocation?.battery != null && (
                                                <span className="flex items-center gap-1 shrink-0">
                                                    <Battery className="h-3 w-3" />
                                                    {staff.latestLocation.battery}%
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Right Area: Map + Playback Controls + Route Inspector */}
                    <div className="lg:col-span-9 border rounded-lg p-4 bg-muted/10 space-y-4">
                        {selectedStaff ? (
                            <>
                                {/* Header + Date Filter */}
                                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b">
                                    <div>
                                        <h4 className="font-bold text-base flex items-center gap-2">
                                            {selectedStaff.name}
                                            <Badge variant="outline" className="text-[10px]">{selectedStaff.department}</Badge>
                                        </h4>
                                        <p className="text-xs text-muted-foreground">
                                            {selectedStaff.email}
                                            {selectedStaff.latestLocation?.timestamp && (
                                                <> · Last fix: {formatDateTime(selectedStaff.latestLocation.timestamp)}</>
                                            )}
                                        </p>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <div className="w-40">
                                            <CalendarDateInput
                                                value={selectedDate}
                                                onChange={(adDate) => setSelectedDate(adDate || todayIso)}
                                                className="h-8 text-xs"
                                            />
                                        </div>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            className="h-8 text-xs"
                                            onClick={() => void fetchHistory(selectedStaff.userId, "")}
                                            title="Load all recent GPS history regardless of date"
                                        >
                                            All Recent
                                        </Button>
                                        {mapLat !== null && mapLng !== null && (
                                            <a
                                                href={`https://maps.google.com/?q=${mapLat},${mapLng}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                            >
                                                <Button size="sm" className="h-8 text-xs">
                                                    <MapPin className="mr-1 h-3.5 w-3.5" /> Google Maps
                                                </Button>
                                            </a>
                                        )}
                                    </div>
                                </div>

                                {/* Map View */}
                                {mapLat !== null && mapLng !== null ? (
                                    <div className="w-full h-[380px] rounded-lg overflow-hidden border relative z-0">
                                        <FieldStaffLeafletMap
                                            latitude={mapLat}
                                            longitude={mapLng}
                                            accuracy={selectedStaff.latestLocation?.accuracy}
                                            staffName={selectedStaff.name}
                                            department={selectedStaff.department}
                                            trail={trail}
                                            activeIndex={activeIndex}
                                            stops={routeSummary?.stops || []}
                                            isPlaying={isPlaying}
                                            timezone={timezone}
                                        />
                                    </div>
                                ) : (
                                    <div className="text-center py-12 text-muted-foreground rounded-lg border bg-background">
                                        <MapPin className="h-10 w-10 mx-auto mb-2 opacity-40" />
                                        <p className="font-medium">No GPS coordinates recorded for this staff on {formatDate(selectedDate, { pretty: true })}</p>
                                        <p className="text-xs mt-1">Try clicking &ldquo;All Recent&rdquo; or picking another date.</p>
                                    </div>
                                )}

                                {/* Route Playback Controls Bar */}
                                <div className="rounded-lg border bg-background p-3 space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <Button
                                                size="sm"
                                                onClick={handleTogglePlay}
                                                disabled={trail.length < 2 || loadingHistory}
                                                className="h-8 gap-1.5"
                                            >
                                                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                                                {isPlaying ? "Pause" : "Play Route"}
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="h-8 px-2"
                                                disabled={trail.length === 0}
                                                onClick={() => { setIsPlaying(false); setActiveIndex(0); }}
                                                title="Reset to route start"
                                            >
                                                <RotateCcw className="h-3.5 w-3.5" />
                                            </Button>
                                            <div className="flex items-center gap-1 ml-1">
                                                {[1, 2, 5, 10].map((spd) => (
                                                    <button
                                                        key={spd}
                                                        type="button"
                                                        onClick={() => setPlaybackSpeed(spd)}
                                                        className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                                                            playbackSpeed === spd
                                                                ? "bg-primary text-primary-foreground"
                                                                : "bg-muted text-muted-foreground hover:text-foreground"
                                                        }`}
                                                    >
                                                        {spd}x
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                                            <span className="flex items-center gap-1 font-medium text-foreground">
                                                <RouteIcon className="h-3.5 w-3.5 text-primary" />
                                                {routeSummary?.totalDistanceKm ?? 0} km
                                            </span>
                                            <span>{routeSummary?.totalPoints ?? trail.length} pts</span>
                                            <span>{formatDuration(routeSummary?.durationMinutes ?? 0)}</span>
                                            <span>{routeSummary?.stops?.length ?? 0} stops</span>
                                            {loadingHistory && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />}
                                        </div>
                                    </div>

                                    {trail.length > 0 && (
                                        <div className="space-y-1.5">
                                            <input
                                                type="range"
                                                min={0}
                                                max={Math.max(0, trail.length - 1)}
                                                value={activeIndex ?? 0}
                                                onChange={(e) => {
                                                    setIsPlaying(false);
                                                    setActiveIndex(Number(e.target.value));
                                                }}
                                                className="w-full accent-primary cursor-pointer"
                                            />
                                            <div className="flex flex-wrap items-center justify-between text-[11px] text-muted-foreground font-mono">
                                                <span>Start: {formatTime(trail[0].timestamp)}</span>
                                                {activePoint && (
                                                    <span className="text-foreground font-semibold">
                                                        Point {(activeIndex ?? 0) + 1}/{trail.length} · {formatDateTime(activePoint.timestamp)} · {activePoint.latitude.toFixed(5)}, {activePoint.longitude.toFixed(5)}
                                                        {activePoint.battery != null ? ` · ${activePoint.battery}%` : ""}
                                                    </span>
                                                )}
                                                <span>End: {formatTime(trail[trail.length - 1].timestamp)}</span>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Route Stops & Timeline Log */}
                                {(routeSummary?.stops?.length || routeSummary?.gaps?.length || trail.length > 0) ? (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        <div className="rounded-lg border bg-background p-3 space-y-2">
                                            <div className="text-xs font-semibold flex items-center gap-1.5">
                                                <Footprints className="h-3.5 w-3.5 text-amber-500" />
                                                Detected Stops &amp; Waypoints ({routeSummary?.stops?.length || 0} stops)
                                            </div>
                                            <div className="max-h-36 overflow-y-auto space-y-1 text-xs">
                                                {(routeSummary?.stops || []).length > 0 ? (
                                                    routeSummary!.stops.map((st, idx) => (
                                                        <button
                                                            key={idx}
                                                            type="button"
                                                            onClick={() => { setIsPlaying(false); setActiveIndex(st.pointIndex); }}
                                                            className="w-full flex items-center justify-between p-1.5 rounded hover:bg-muted/60 text-left"
                                                        >
                                                            <span>
                                                                <strong className="text-amber-600 dark:text-amber-400">Stop {idx + 1}</strong> · {formatTime(st.arrivedAt)} → {formatTime(st.departedAt)}
                                                            </span>
                                                            <Badge variant="outline" className="text-[10px]">{st.durationMinutes}m</Badge>
                                                        </button>
                                                    ))
                                                ) : (
                                                    <p className="text-[11px] text-muted-foreground py-2">
                                                        No long stationary stops detected for {formatDate(selectedDate, { pretty: true })}.
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        <div className="rounded-lg border bg-background p-3 space-y-2">
                                            <div className="text-xs font-semibold flex items-center gap-1.5">
                                                <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />
                                                Signal Gaps / Offline Stretches ({routeSummary?.gaps?.length || 0})
                                            </div>
                                            <div className="max-h-36 overflow-y-auto space-y-1 text-xs">
                                                {(routeSummary?.gaps || []).length > 0 ? (
                                                    routeSummary!.gaps.map((g, idx) => (
                                                        <div key={idx} className="flex items-center justify-between p-1.5 rounded bg-muted/30">
                                                            <span>No fix: {formatTime(g.from)} → {formatTime(g.to)}</span>
                                                            <Badge variant="outline" className="text-[10px] text-rose-500">{formatDuration(g.durationMinutes)}</Badge>
                                                        </div>
                                                    ))
                                                ) : (
                                                    <p className="text-[11px] text-muted-foreground py-2">
                                                        Continuous GPS signal — no gaps &ge; 15 min.
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ) : null}
                            </>
                        ) : (
                            <div className="text-center py-12 text-muted-foreground">
                                <MapPin className="h-10 w-10 mx-auto mb-2 opacity-40" />
                                <p className="font-medium">Select a field staff member to inspect live location &amp; route playback.</p>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </CardContainer>
    );
}
