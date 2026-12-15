"use client";

import "leaflet/dist/leaflet.css";
import type { DivIcon, LayerGroup, Map as LeafletMap } from "leaflet";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import { adminFetch, backendUrl } from "./admin-shell";

type ActiveTrip = {
  id: string;
  route_id: string;
  route_name: string;
  registration_number: string;
  display_name?: string | null;
  direction: string;
  latitude: string | number | null;
  longitude: string | number | null;
  recorded_at: string | null;
};

const UIU_CAMPUS: [number, number] = [23.7979, 90.4497];

function isFresh(recordedAt: string | null, now: number) {
  if (!recordedAt) return false;
  const parsed = Date.parse(recordedAt);
  return Number.isFinite(parsed) && now - parsed <= 30000;
}

export function LiveFleetMap({ trips: externalTrips }: { trips?: ActiveTrip[] | null }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const layerRef = useRef<LayerGroup | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);

  const [trips, setTrips] = useState<ActiveTrip[]>(externalTrips ?? []);
  const [connected, setConnected] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    if (externalTrips) {
      setTrips((prev) => {
        const byId = new Map(prev.map((t) => [t.id, t]));
        return externalTrips.map((next) => {
          const old = byId.get(next.id);
          const oldTs = old?.recorded_at ? Date.parse(old.recorded_at) : -Infinity;
          const nextTs = next.recorded_at ? Date.parse(next.recorded_at) : -Infinity;
          return old && oldTs > nextTs
            ? { ...next, latitude: old.latitude, longitude: old.longitude, recorded_at: old.recorded_at }
            : next;
        });
      });
    }
  }, [externalTrips]);

  const loadSnapshot = useCallback(async () => {
    try {
      const res = await adminFetch("/trips/active?limit=200");
      if (!res.ok) return;
      const snapshot = (await res.json()) as ActiveTrip[];
      if (!Array.isArray(snapshot)) return;
      setTrips((prev) => {
        const byId = new Map(prev.map((t) => [t.id, t]));
        return snapshot.map((next) => {
          const old = byId.get(next.id);
          const oldTs = old?.recorded_at ? Date.parse(old.recorded_at) : -Infinity;
          const nextTs = next.recorded_at ? Date.parse(next.recorded_at) : -Infinity;
          return old && oldTs > nextTs
            ? { ...next, latitude: old.latitude, longitude: old.longitude, recorded_at: old.recorded_at }
            : next;
        });
      });
    } catch {
      // Keep last known positions if transient network issue occurs.
    }
  }, []);

  useEffect(() => {
    const token = typeof window !== "undefined" ? sessionStorage.getItem("uiu-admin-token") : null;
    if (!token) return;

    void loadSnapshot();
    const socket = io(`${backendUrl}/shuttle-stream`, {
      auth: { token },
      transports: ["websocket", "polling"],
    });

    socket.on("connect", () => {
      socket.emit("joinAllRoutes", (res: { status?: string } | undefined) => {
        setConnected(res?.status === "joined");
      });
    });
    socket.on("disconnect", () => setConnected(false));
    socket.on("connect_error", () => setConnected(false));

    socket.on(
      "shuttle:locationUpdate",
      (update: { tripId: string; routeId: string; latitude: number; longitude: number; recordedAt: string }) => {
        setTrips((prev) => {
          const existing = prev.find((t) => t.id === update.tripId);
          if (!existing) {
            void loadSnapshot();
            return prev;
          }
          return prev.map((t) =>
            t.id === update.tripId
              ? { ...t, latitude: update.latitude, longitude: update.longitude, recorded_at: update.recordedAt }
              : t,
          );
        });
      },
    );

    socket.on("shuttle:statusUpdate", () => {
      void loadSnapshot();
    });

    const pollTimer = window.setInterval(() => void loadSnapshot(), 10000);
    const clockTimer = window.setInterval(() => setNow(Date.now()), 5000);

    return () => {
      window.clearInterval(pollTimer);
      window.clearInterval(clockTimer);
      socket.disconnect();
    };
  }, [loadSnapshot]);

  useEffect(() => {
    let mounted = true;
    if (!containerRef.current || mapRef.current) return;

    void import("leaflet").then((mod) => {
      if (!mounted || !containerRef.current || mapRef.current) return;
      const L = mod.default;
      leafletRef.current = L;

      const map = L.map(containerRef.current, {
        center: UIU_CAMPUS,
        zoom: 13,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap",
        maxZoom: 19,
      }).addTo(map);

      const campusIcon = L.divIcon({
        className: "admin-campus-pin",
        html: '<div style="background:#1f6b49;color:#fff;padding:4px 8px;border-radius:8px;font-size:11px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.3);white-space:nowrap;">UIU Campus</div>',
        iconSize: [90, 28],
        iconAnchor: [45, 14],
      });
      L.marker(UIU_CAMPUS, { icon: campusIcon }).addTo(map).bindPopup("<b>UIU Campus</b><br/>Madani Avenue");

      layerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
      setMapReady(true);
    });

    return () => {
      mounted = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerRef.current = null;
      }
    };
  }, []);

  const locatedTrips = useMemo(
    () =>
      trips.filter(
        (t) =>
          t.latitude !== null &&
          t.longitude !== null &&
          Number.isFinite(Number(t.latitude)) &&
          Number.isFinite(Number(t.longitude)),
      ),
    [trips],
  );

  useEffect(() => {
    const L = leafletRef.current;
    const layer = layerRef.current;
    if (!mapReady || !L || !layer) return;

    layer.clearLayers();

    for (const trip of locatedTrips) {
      const live = isFresh(trip.recorded_at, now);
      const color = live ? "#16a34a" : "#d97706";
      const label = trip.display_name || trip.registration_number;

      const icon: DivIcon = L.divIcon({
        className: "admin-bus-pin",
        html: `<div style="display:flex;flex-direction:column;align-items:center;">
          <div style="background:${color};color:#fff;padding:2px 7px;border-radius:8px;font-size:11px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.28);white-space:nowrap;">🚌 ${label}</div>
        </div>`,
        iconSize: [130, 30],
        iconAnchor: [65, 15],
      });

      const marker = L.marker([Number(trip.latitude), Number(trip.longitude)], { icon });
      marker.bindPopup(
        `<strong>${label}</strong><br/>${trip.route_name}<br/>Direction: ${
          trip.direction === "return" ? "Inbound / return" : "Outbound"
        }<br/>Status: ${live ? "Live GPS" : "Stale GPS (>30s)"}`,
      );
      marker.addTo(layer);
    }
  }, [locatedTrips, mapReady, now]);

  function fitAllBuses() {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!L || !map) return;
    const points: [number, number][] = [
      UIU_CAMPUS,
      ...locatedTrips.map((t): [number, number] => [Number(t.latitude), Number(t.longitude)]),
    ];
    map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 15 });
  }

  return (
    <section className="panel fleet-map-card">
      <div className="panel-heading">
        <div>
          <h2>Live running buses map</h2>
          <p className="panel-sub">
            {trips.length === 0
              ? "No buses are currently running."
              : `${locatedTrips.length} of ${trips.length} running bus(es) reporting GPS`}
          </p>
        </div>
        <div className="action-bar">
          <span className={`badge-live ${connected ? "online" : ""}`}>
            <i />
            {connected ? "Stream live" : "Polling"}
          </span>
          <button type="button" className="btn-secondary btn-sm" onClick={fitAllBuses}>
            Fit buses
          </button>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => mapRef.current?.setView(UIU_CAMPUS, 14)}
          >
            UIU Campus
          </button>
        </div>
      </div>
      <div ref={containerRef} className="fleet-map-canvas" />
    </section>
  );
}
