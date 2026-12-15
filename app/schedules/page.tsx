"use client";

import { FormEvent, useEffect, useState } from "react";
import { AdminShell, adminFetch } from "../admin-shell";

type Schedule = {
  id: string;
  route_id: string;
  route_name: string;
  direction: string;
  departure_time: string;
};

type Route = {
  id: string;
  name: string;
};

export default function SchedulesPage() {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [filterDirection, setFilterDirection] = useState<"all" | "outbound" | "return">("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [routeId, setRouteId] = useState("");
  const [direction, setDirection] = useState<"outbound" | "return">("outbound");
  const [departureTime, setDepartureTime] = useState("");

  async function loadData() {
    setLoading(true);
    try {
      const [schedulesRes, routesRes] = await Promise.all([
        adminFetch("/schedules"),
        adminFetch("/routes"),
      ]);

      if (schedulesRes.ok) {
        setSchedules(await schedulesRes.json());
      }
      if (routesRes.ok) {
        const routeData = await routesRes.json();
        setRoutes(routeData);
        if (routeData.length > 0 && !routeId) {
          setRouteId(routeData[0].id);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load schedule data");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreateSchedule(e: FormEvent) {
    e.preventDefault();
    if (!routeId || !departureTime) return;

    setMessage("");
    setError("");

    try {
      const response = await adminFetch("/schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          routeId,
          direction,
          departureTime: departureTime.length === 5 ? `${departureTime}:00` : departureTime,
        }),
      });

      if (!response.ok) {
        throw new Error("Unable to save departure time");
      }

      setMessage("New departure time added.");
      setDepartureTime("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add departure");
    }
  }

  async function handleDeleteSchedule(id: string, routeName: string, time: string) {
    if (!confirm(`Delete departure ${time} for ${routeName}?`)) return;

    try {
      const response = await adminFetch(`/schedules/${id}`, { method: "DELETE" });
      if (response.ok) {
        setSchedules((prev) => prev.filter((item) => item.id !== id));
        setMessage("Departure deleted.");
      }
    } catch {
      setError("Failed to delete schedule");
    }
  }

  const filteredSchedules = schedules.filter((item) => {
    const matchesDirection = filterDirection === "all" || item.direction === filterDirection;
    const matchesQuery =
      item.route_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.departure_time.includes(searchQuery);
    return matchesDirection && matchesQuery;
  });

  return (
    <AdminShell title="Schedules">
      <p className="page-intro">Manage route departure times.</p>

      {message ? (
        <p className="form-message" style={{ padding: "10px 14px", background: "#eaf4ed", borderRadius: 8 }}>
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="login-error" style={{ padding: "10px 14px", background: "#fef2f2", borderRadius: 8 }}>
          {error}
        </p>
      ) : null}

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Add departure time</h2>
            <p className="panel-sub">Publish shuttle departure timings for each route.</p>
          </div>
        </div>

        <form onSubmit={handleCreateSchedule} className="inline-form">
          <select value={routeId} onChange={(e) => setRouteId(e.target.value)} required>
            {routes.map((route) => (
              <option key={route.id} value={route.id}>
                {route.name}
              </option>
            ))}
          </select>

          <select
            value={direction}
            onChange={(e) => setDirection(e.target.value as "outbound" | "return")}
          >
            <option value="outbound">Outbound (To Campus)</option>
            <option value="return">Return (From Campus)</option>
          </select>

          <input
            type="time"
            value={departureTime}
            onChange={(e) => setDepartureTime(e.target.value)}
            required
          />

          <button type="submit">Add departure</button>
        </form>
      </section>

      <div className="schedule-filter-bar">
        <div className="filter-pills">
          <button
            type="button"
            className={`pill-btn ${filterDirection === "all" ? "active" : ""}`}
            onClick={() => setFilterDirection("all")}
          >
            All ({schedules.length})
          </button>
          <button
            type="button"
            className={`pill-btn ${filterDirection === "outbound" ? "active" : ""}`}
            onClick={() => setFilterDirection("outbound")}
          >
            Outbound
          </button>
          <button
            type="button"
            className={`pill-btn ${filterDirection === "return" ? "active" : ""}`}
            onClick={() => setFilterDirection("return")}
          >
            Return
          </button>
        </div>

        <input
          type="text"
          placeholder="Filter route or time..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{
            padding: "8px 14px",
            borderRadius: 20,
            border: "1px solid var(--line)",
            fontSize: 13,
            minWidth: 220,
          }}
        />
      </div>

      <div className="data-table">
        <div className="data-row data-head" style={{ gridTemplateColumns: "2fr 1fr 1fr 1fr" }}>
          <strong>Route</strong>
          <strong>Direction</strong>
          <strong>Departure Time</strong>
          <strong>Action</strong>
        </div>

        {filteredSchedules.length > 0 ? (
          filteredSchedules.map((item) => (
            <div
              className="data-row"
              key={item.id}
              style={{ gridTemplateColumns: "2fr 1fr 1fr 1fr", alignItems: "center" }}
            >
              <span style={{ fontWeight: 600, color: "var(--ink)" }}>{item.route_name}</span>
              <span>
                <span
                  style={{
                    padding: "3px 8px",
                    borderRadius: 12,
                    fontSize: 11,
                    fontWeight: 700,
                    textTransform: "uppercase",
                    background: item.direction === "outbound" ? "#eff6ff" : "#fef3c7",
                    color: item.direction === "outbound" ? "#1d4ed8" : "#b45309",
                  }}
                >
                  {item.direction}
                </span>
              </span>
              <span style={{ fontWeight: 700, color: "#ff6500", fontSize: 14 }}>
                {item.departure_time.slice(0, 5)}
              </span>
              <span>
                <button
                  type="button"
                  onClick={() => handleDeleteSchedule(item.id, item.route_name, item.departure_time.slice(0, 5))}
                  className="btn-danger-outline btn-sm"
                >
                  Delete
                </button>
              </span>
            </div>
          ))
        ) : (
          <div className="empty-state">
            {loading ? "Loading schedules..." : "No scheduled departures matching current filter."}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
