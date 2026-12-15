"use client";

import { FormEvent, useState } from "react";
import { AdminShell, adminFetch, useApi } from "../admin-shell";

type Route = {
  id: string;
  route_number: number;
  name: string;
  origin_name: string;
  destination_name: string;
  is_active: boolean;
};

export default function RoutesPage() {
  const { data, error, reload } = useApi<Route[]>("/routes/manage");
  const [message, setMessage] = useState("");
  const [errMessage, setErrMessage] = useState("");
  const [pending, setPending] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNumber, setEditNumber] = useState("");
  const [editName, setEditName] = useState("");
  const [editOrigin, setEditOrigin] = useState("");
  const [editDestination, setEditDestination] = useState("");
  const [editActive, setEditActive] = useState(true);

  async function createRoute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setMessage("");
    setErrMessage("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      const response = await adminFetch("/routes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          routeNumber: Number(form.get("routeNumber")),
          name: String(form.get("name") ?? ""),
          originName: String(form.get("originName") ?? ""),
          destinationName: String(form.get("destinationName") ?? ""),
          isActive: true,
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(
          typeof body.message === "string"
            ? body.message
            : Array.isArray(body.message)
              ? body.message.join(", ")
              : "Unable to create route",
        );
      }
      formElement.reset();
      reload();
      setMessage("Route added.");
    } catch (err) {
      setErrMessage(err instanceof Error ? err.message : "Unable to create route");
    } finally {
      setPending(false);
    }
  }

  function startEdit(route: Route) {
    setEditingId(route.id);
    setEditNumber(String(route.route_number));
    setEditName(route.name);
    setEditOrigin(route.origin_name);
    setEditDestination(route.destination_name);
    setEditActive(route.is_active);
    setMessage("");
    setErrMessage("");
  }

  async function saveEdit(id: string) {
    if (pending) return;
    setPending(true);
    setMessage("");
    setErrMessage("");
    try {
      const response = await adminFetch(`/routes/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          routeNumber: Number(editNumber),
          name: editName,
          originName: editOrigin,
          destinationName: editDestination,
          isActive: editActive,
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(
          typeof body.message === "string"
            ? body.message
            : Array.isArray(body.message)
              ? body.message.join(", ")
              : "Unable to update route",
        );
      }
      setEditingId(null);
      reload();
      setMessage("Route updated.");
    } catch (err) {
      setErrMessage(err instanceof Error ? err.message : "Unable to update route");
    } finally {
      setPending(false);
    }
  }

  async function deleteRoute(route: Route) {
    if (pending) return;
    if (!window.confirm(`Delete "${route.name}"?`)) return;
    setPending(true);
    setMessage("");
    setErrMessage("");
    try {
      const response = await adminFetch(`/routes/${route.id}`, { method: "DELETE" });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(typeof body.message === "string" ? body.message : "Unable to delete route");
      }
      if (editingId === route.id) setEditingId(null);
      reload();
      setMessage("Route deleted.");
    } catch (err) {
      setErrMessage(err instanceof Error ? err.message : "Unable to delete route");
    } finally {
      setPending(false);
    }
  }

  return (
    <AdminShell title="Routes">
      <section className="panel section-card">
        <div className="panel-heading">
          <div>
            <h2>Add shuttle route</h2>
            <p className="panel-sub">Create new shuttle routes with origin and destination.</p>
          </div>
        </div>
        <form className="inline-form" onSubmit={createRoute}>
          <input name="routeNumber" type="number" min="1" max="999" placeholder="Route #" required />
          <input name="name" placeholder="Route name (e.g. Route 1 - Dhanmondi to UIU)" required />
          <input name="originName" placeholder="Origin" required />
          <input name="destinationName" placeholder="Destination" defaultValue="UIU Campus (Madani Ave)" required />
          <button type="submit" disabled={pending}>
            Add route
          </button>
        </form>
        {message ? <p className="form-message">{message}</p> : null}
        {errMessage || error ? <p className="login-error">{errMessage || error}</p> : null}
      </section>

      <section className="panel section-card">
        <div className="panel-heading">
          <div>
            <h2>Configured routes</h2>
            <p className="panel-sub">Edit route details, toggle active status, or delete unused routes.</p>
          </div>
        </div>

        <div className="item-list">
          {data && data.length > 0 ? (
            data.map((route) => (
              <div key={route.id} className="item-row">
                {editingId === route.id ? (
                  <div className="inline-form" style={{ width: "100%", margin: 0 }}>
                    <input
                      type="number"
                      min="1"
                      max="999"
                      value={editNumber}
                      onChange={(e) => setEditNumber(e.target.value)}
                      placeholder="Route #"
                      style={{ maxWidth: 90 }}
                      required
                    />
                    <input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Route name"
                      style={{ flex: 1 }}
                      required
                    />
                    <input
                      value={editOrigin}
                      onChange={(e) => setEditOrigin(e.target.value)}
                      placeholder="Origin"
                      required
                    />
                    <input
                      value={editDestination}
                      onChange={(e) => setEditDestination(e.target.value)}
                      placeholder="Destination"
                      required
                    />
                    <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13 }}>
                      <input
                        type="checkbox"
                        checked={editActive}
                        onChange={(e) => setEditActive(e.target.checked)}
                        style={{ minWidth: "auto" }}
                      />
                      Active
                    </label>
                    <div className="action-bar">
                      <button
                        type="button"
                        className="btn-primary btn-sm"
                        disabled={pending}
                        onClick={() => void saveEdit(route.id)}
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        disabled={pending}
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="item-meta">
                      <strong>
                        Route {route.route_number} · {route.name}
                      </strong>
                      <span>
                        {route.origin_name} → {route.destination_name} ·{" "}
                        {route.is_active ? "Active" : "Inactive"}
                      </span>
                    </div>
                    <div className="action-bar">
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        disabled={pending}
                        onClick={() => startEdit(route)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn-danger-outline btn-sm"
                        disabled={pending}
                        onClick={() => void deleteRoute(route)}
                      >
                        Delete
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))
          ) : (
            <div className="empty-state">No routes configured yet.</div>
          )}
        </div>
      </section>
    </AdminShell>
  );
}
