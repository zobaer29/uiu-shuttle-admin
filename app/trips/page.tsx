"use client";

import { FormEvent, useState } from "react";
import { AdminShell, adminFetch, DataTable, useApi } from "../admin-shell";

type Trip = {
  id: string;
  route_name: string;
  registration_number: string;
  display_name?: string | null;
  direction: string;
  status: string;
};

type Route = { id: string; name: string };
type Bus = { id: string; registration_number: string; display_name?: string | null };
type Driver = { id: string; full_name: string; university_id: string };
type Assignment = {
  id: string;
  driver_id: string;
  bus_id: string;
  route_id: string;
  route_name: string;
  registration_number: string;
  direction: string;
};

export default function TripsPage() {
  const { data: trips, error, reload } = useApi<Trip[]>("/trips/active");
  const { data: assignments, reload: reloadAssignments } = useApi<Assignment[]>("/assignments");
  const { data: routes } = useApi<Route[]>("/routes");
  const { data: buses } = useApi<Bus[]>("/buses");
  const { data: drivers } = useApi<Driver[]>("/drivers");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function mutate(path: string, method: string, body?: object) {
    if (pending) return;
    setPending(true);
    setMessage("");
    try {
      const response = await adminFetch(path, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(typeof result.message === "string" ? result.message : "Request rejected");
      }
      reload();
      reloadAssignments();
      setMessage("Saved.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Request failed");
    } finally {
      setPending(false);
    }
  }

  function assign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void mutate("/assignments", "POST", Object.fromEntries(new FormData(event.currentTarget)));
  }

  return (
    <AdminShell title="Trips & assignments">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Assign driver to bus & route</h2>
            <p className="panel-sub">Drivers can start trips from their active assignments.</p>
          </div>
        </div>
        <form className="inline-form" onSubmit={assign}>
          <select name="driverId" required defaultValue="">
            <option value="" disabled>
              Select driver
            </option>
            {drivers?.map((driver) => (
              <option key={driver.id} value={driver.id}>
                {driver.full_name} ({driver.university_id})
              </option>
            ))}
          </select>
          <select name="busId" required defaultValue="">
            <option value="" disabled>
              Select bus
            </option>
            {buses?.map((bus) => (
              <option key={bus.id} value={bus.id}>
                {bus.display_name ? `${bus.display_name} (${bus.registration_number})` : bus.registration_number}
              </option>
            ))}
          </select>
          <select name="routeId" required defaultValue="">
            <option value="" disabled>
              Select route
            </option>
            {routes?.map((route) => (
              <option key={route.id} value={route.id}>
                {route.name}
              </option>
            ))}
          </select>
          <select name="direction" required defaultValue="">
            <option value="" disabled>
              Direction
            </option>
            <option value="outbound">Outbound</option>
            <option value="return">Inbound / return</option>
          </select>
          <button type="submit" disabled={pending}>
            Create assignment
          </button>
        </form>
        {message ? <p className="form-message">{message}</p> : null}
        {error ? <p className="login-error">{error}</p> : null}
      </section>

      <section className="panel section-card">
        <div className="panel-heading">
          <div>
            <h2>Active assignments</h2>
            <p className="panel-sub">Start a trip directly or deactivate an unused assignment.</p>
          </div>
        </div>
        <div className="item-list">
          {assignments && assignments.length > 0 ? (
            assignments.map((assignment) => {
              const driverName =
                drivers?.find((driver) => driver.id === assignment.driver_id)?.full_name ?? "Assigned driver";
              return (
                <div key={assignment.id} className="item-row">
                  <div className="item-meta">
                    <strong>
                      {driverName} · {assignment.route_name}
                    </strong>
                    <span>
                      Bus: {assignment.registration_number} ·{" "}
                      {assignment.direction === "return" ? "Inbound / return" : "Outbound"}
                    </span>
                  </div>
                  <div className="action-bar">
                    <button
                      type="button"
                      className="btn-primary btn-sm"
                      disabled={pending}
                      onClick={() =>
                        void mutate("/trips", "POST", {
                          driverId: assignment.driver_id,
                          busId: assignment.bus_id,
                          routeId: assignment.route_id,
                          direction: assignment.direction,
                        })
                      }
                    >
                      Start trip
                    </button>
                    <button
                      type="button"
                      className="btn-danger-outline btn-sm"
                      disabled={pending}
                      onClick={() => void mutate(`/assignments/${assignment.id}`, "DELETE")}
                    >
                      Deactivate
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="empty-state">No active assignments found.</div>
          )}
        </div>
      </section>

      <section className="panel section-card">
        <div className="panel-heading">
          <div>
            <h2>Running trips</h2>
            <p className="panel-sub">End or cancel currently active shuttle trips.</p>
          </div>
          <button type="button" className="btn-secondary btn-sm" onClick={reload}>
            Refresh
          </button>
        </div>

        <div style={{ marginTop: 14 }}>
          <DataTable
            columns={["Route", "Bus", "Direction", "Status"]}
            rows={(trips ?? []).map((trip) => [
              trip.route_name,
              trip.display_name || trip.registration_number,
              trip.direction === "return" ? "Inbound / return" : "Outbound",
              trip.status,
            ])}
          />
        </div>

        {trips && trips.length > 0 ? (
          <div className="item-list">
            {trips.map((trip) => (
              <div key={trip.id} className="item-row">
                <div className="item-meta">
                  <strong>
                    {trip.route_name} · {trip.display_name || trip.registration_number}
                  </strong>
                  <span>{trip.direction === "return" ? "Inbound / return" : "Outbound"}</span>
                </div>
                <div className="action-bar">
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    disabled={pending}
                    onClick={() => void mutate(`/trips/${trip.id}/end`, "PUT")}
                  >
                    End trip
                  </button>
                  <button
                    type="button"
                    className="btn-danger-outline btn-sm"
                    disabled={pending}
                    onClick={() => void mutate(`/trips/${trip.id}/cancel`, "PUT")}
                  >
                    Cancel trip
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </section>
    </AdminShell>
  );
}
