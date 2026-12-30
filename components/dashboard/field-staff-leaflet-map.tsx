"use client";

import { useEffect, useMemo } from "react";
import "leaflet/dist/leaflet.css";
import { Circle, CircleMarker, Polyline, Popup, TileLayer, Tooltip, useMap } from "react-leaflet";
import { SafeMapContainer as MapContainer } from "@/components/maps/safe-map-container";
import { useTheme } from "next-themes";
import { formatSystemTime } from "@/lib/calendar-system";

export interface GpsTrailPoint {
    id?: number;
    latitude: number;
    longitude: number;
    accuracy?: number | null;
    speed?: number | null;
    battery?: number | null;
    timestamp: string;
}

export interface GpsStopMarker {
    latitude: number;
    longitude: number;
    arrivedAt: string;
    departedAt: string;
    durationMinutes: number;
    pointIndex: number;
}

interface FieldStaffLeafletMapProps {
    latitude: number;
    longitude: number;
    accuracy?: number | null;
    staffName: string;
    department?: string;
    trail?: GpsTrailPoint[];
    activeIndex?: number | null;
    stops?: GpsStopMarker[];
    isPlaying?: boolean;
    timezone?: string;
}

function MapViewportSync({
    latitude,
    longitude,
    trail,
    isPlaying,
}: {
    latitude: number;
    longitude: number;
    trail: GpsTrailPoint[];
    isPlaying?: boolean;
}) {
    const map = useMap();

    useEffect(() => {
        if (trail.length >= 2 && !isPlaying) {
            const bounds: [number, number][] = trail.map((p) => [p.latitude, p.longitude]);
            try {
                map.fitBounds(bounds, { padding: [36, 36], maxZoom: 17 });
                return;
            } catch {
                // fallback to setView
            }
        }
        map.setView([latitude, longitude], Math.max(map.getZoom(), 15), { animate: true });
    }, [latitude, longitude, trail.length, isPlaying, map]);

    return null;
}

export default function FieldStaffLeafletMap({
    latitude,
    longitude,
    accuracy,
    staffName,
    department,
    trail = [],
    activeIndex = null,
    stops = [],
    isPlaying = false,
    timezone,
}: FieldStaffLeafletMapProps) {
    const { resolvedTheme } = useTheme();
    const isDark = resolvedTheme === "dark";
    const tileUrl = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

    const fullPath = useMemo<[number, number][]>(
        () => trail.map((p) => [p.latitude, p.longitude]),
        [trail]
    );

    const activePoint = useMemo(() => {
        if (activeIndex !== null && activeIndex >= 0 && activeIndex < trail.length) {
            return trail[activeIndex];
        }
        return null;
    }, [trail, activeIndex]);

    const traveledPath = useMemo<[number, number][]>(() => {
        if (activeIndex === null || activeIndex < 1 || trail.length < 2) return [];
        return trail.slice(0, activeIndex + 1).map((p) => [p.latitude, p.longitude]);
    }, [trail, activeIndex]);

    const focusLat = activePoint ? activePoint.latitude : latitude;
    const focusLng = activePoint ? activePoint.longitude : longitude;
    const focusAccuracy = activePoint ? activePoint.accuracy : accuracy;
    const startPt = trail.length > 0 ? trail[0] : null;
    const endPt = trail.length > 1 ? trail[trail.length - 1] : null;

    return (
        <MapContainer
            center={[focusLat, focusLng]}
            zoom={15}
            scrollWheelZoom={true}
            attributionControl={false}
            className="w-full h-full z-0"
            style={{ width: "100%", height: "100%" }}
        >
            <TileLayer
                url={tileUrl}
                className={isDark ? "brightness-75 contrast-125 invert hue-rotate-180" : undefined}
            />
            <MapViewportSync latitude={focusLat} longitude={focusLng} trail={trail} isPlaying={isPlaying} />

            {/* Full Route Trail */}
            {fullPath.length >= 2 && (
                <Polyline
                    positions={fullPath}
                    pathOptions={{
                        color: "#3b82f6",
                        weight: 4,
                        opacity: 0.55,
                        dashArray: "6 6",
                    }}
                />
            )}

            {/* Playback Traveled Segment */}
            {traveledPath.length >= 2 && (
                <Polyline
                    positions={traveledPath}
                    pathOptions={{
                        color: "#10b981",
                        weight: 5,
                        opacity: 0.95,
                    }}
                />
            )}

            {/* Route Start Pin */}
            {startPt && (
                <CircleMarker
                    center={[startPt.latitude, startPt.longitude]}
                    radius={7}
                    pathOptions={{ color: "#ffffff", weight: 2, fillColor: "#16a34a", fillOpacity: 1 }}
                >
                    <Popup>
                        <div className="text-xs">
                            <div className="font-bold text-emerald-600">Route Start</div>
                            <div>{formatSystemTime(startPt.timestamp, timezone)}</div>
                            <div className="font-mono text-[11px]">{startPt.latitude.toFixed(5)}, {startPt.longitude.toFixed(5)}</div>
                        </div>
                    </Popup>
                </CircleMarker>
            )}

            {/* Route End Pin */}
            {endPt && (
                <CircleMarker
                    center={[endPt.latitude, endPt.longitude]}
                    radius={7}
                    pathOptions={{ color: "#ffffff", weight: 2, fillColor: "#dc2626", fillOpacity: 1 }}
                >
                    <Popup>
                        <div className="text-xs">
                            <div className="font-bold text-rose-600">Latest / End Point</div>
                            <div>{formatSystemTime(endPt.timestamp, timezone)}</div>
                            <div className="font-mono text-[11px]">{endPt.latitude.toFixed(5)}, {endPt.longitude.toFixed(5)}</div>
                        </div>
                    </Popup>
                </CircleMarker>
            )}

            {/* Detected Stops */}
            {stops.map((stop, idx) => (
                <CircleMarker
                    key={`stop-${idx}`}
                    center={[stop.latitude, stop.longitude]}
                    radius={6}
                    pathOptions={{ color: "#ffffff", weight: 2, fillColor: "#f59e0b", fillOpacity: 0.95 }}
                >
                    <Popup>
                        <div className="text-xs">
                            <div className="font-bold text-amber-600">Stop ({stop.durationMinutes} min)</div>
                            <div>{formatSystemTime(stop.arrivedAt, timezone)} → {formatSystemTime(stop.departedAt, timezone)}</div>
                            <div className="font-mono text-[11px]">{stop.latitude.toFixed(5)}, {stop.longitude.toFixed(5)}</div>
                        </div>
                    </Popup>
                </CircleMarker>
            ))}

            {/* Accuracy Circle */}
            {focusAccuracy && focusAccuracy > 0 ? (
                <Circle
                    center={[focusLat, focusLng]}
                    radius={Math.min(focusAccuracy, 2000)}
                    pathOptions={{
                        color: "#3b82f6",
                        fillColor: "#3b82f6",
                        fillOpacity: 0.12,
                        weight: 1.5,
                    }}
                />
            ) : null}

            {/* Active Staff / Playback Head Marker */}
            <CircleMarker
                center={[focusLat, focusLng]}
                radius={10}
                pathOptions={{
                    color: "#ffffff",
                    weight: 3,
                    fillColor: isPlaying ? "#ec4899" : "#2563eb",
                    fillOpacity: 1,
                }}
            >
                {activePoint && (
                    <Tooltip direction="top" offset={[0, -10]} permanent>
                        <span className="font-mono text-[11px] font-bold">
                            {formatSystemTime(activePoint.timestamp, timezone)}
                        </span>
                    </Tooltip>
                )}
                <Popup>
                    <div className="text-xs font-medium">
                        <div className="font-bold">{staffName}</div>
                        {department ? <div className="text-muted-foreground">{department}</div> : null}
                        {activePoint && (
                            <div className="text-indigo-600 font-mono mt-0.5">
                                {formatSystemTime(activePoint.timestamp, timezone)}
                                {activePoint.battery != null ? ` · ${activePoint.battery}%` : ""}
                            </div>
                        )}
                        <div className="font-mono mt-1">
                            {focusLat.toFixed(6)}, {focusLng.toFixed(6)}
                        </div>
                    </div>
                </Popup>
            </CircleMarker>
        </MapContainer>
    );
}
