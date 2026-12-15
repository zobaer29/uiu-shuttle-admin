"use client";

import { AdminShell, DataTable, useApi } from "./admin-shell";
import { LiveFleetMap } from "./live-fleet-map";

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

type SummaryItem = { id: string };

export default function Dashboard() {
  const { data: trips, error, reload } = useApi<ActiveTrip[]>("/trips/active");
  const { data: routes } = useApi<SummaryItem[]>("/routes");
  const { data: buses } = useApi<SummaryItem[]>("/buses");
  const { data: drivers } = useApi<SummaryItem[]>("/drivers");

  return (
    <AdminShell title="Operations overview">
      <div className="stat-grid">
        <div className="stat-card">
          <p>Running buses</p>
          <strong>{trips ? trips.length : "—"}</strong>
          <small>Active trips right now</small>
        </div>
        <div className="stat-card">
          <p>Routes</p>
          <strong>{routes ? routes.length : "—"}</strong>
          <small>Configured campus routes</small>
        </div>
        <div className="stat-card">
          <p>Fleet buses</p>
          <strong>{buses ? buses.length : "—"}</strong>
          <small>Registered shuttle vehicles</small>
        </div>
        <div className="stat-card">
          <p>Drivers</p>
          <strong>{drivers ? drivers.length : "—"}</strong>
          <small>Active driver accounts</small>
        </div>
      </div>

      <LiveFleetMap trips={trips} />

      <section className="panel section-card">
        <div className="panel-heading">
          <div>
            <h2>Running buses</h2>
            <p className="panel-sub">Active shuttle trips across all routes.</p>
          </div>
          <div className="action-bar">
            <button type="button" className="btn-secondary btn-sm" onClick={reload}>
              Refresh
            </button>
            <a href="/trips" className="btn-primary btn-sm">
              Manage trips
            </a>
            <a href="/schedules" className="btn-secondary btn-sm">
              Schedules
            </a>
          </div>
        </div>

        {error ? (
          <p className="login-error">{error}</p>
        ) : (
          <div style={{ marginTop: 14 }}>
            <DataTable
              columns={["Route", "Bus", "Direction", "Status"]}
              rows={(trips ?? []).map((trip) => [
                trip.route_name,
                trip.display_name || trip.registration_number,
                trip.direction === "return" ? "Inbound / return" : "Outbound",
                trip.recorded_at ? "GPS active" : "Waiting for GPS",
              ])}
            />
          </div>
        )}
      </section>
    </AdminShell>
  );
}
