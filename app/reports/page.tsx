"use client";
import { AdminShell, DataTable, useApi } from "../admin-shell";
type Report = { route_name: string; trip_count: string; passenger_count: string | null };
export default function ReportsPage() {
  const { data, error } = useApi<Report[]>("/reports/summary");
  return <AdminShell title="Reports"><p className="page-intro">Recorded trip count and current reported occupancy. This is not passenger ridership. Unreported counts are unknown.</p>{error ? <p className="login-error">{error}</p> : <DataTable columns={["Route", "Trips", "Reported passengers on active trips"]} rows={(data ?? []).map((item) => [item.route_name, item.trip_count, item.passenger_count ?? "Unknown"])} />}</AdminShell>;
}
