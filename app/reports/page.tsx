"use client";
import { AdminShell, DataTable, useApi } from "../admin-shell";
type Report = { route_name: string; trip_count: string };
export default function ReportsPage() {
  const { data, error } = useApi<Report[]>("/reports/summary");
  return <AdminShell title="Reports"><p className="page-intro">Recorded trip counts per route.</p>{error ? <p className="login-error">{error}</p> : <DataTable columns={["Route", "Trips"]} rows={(data ?? []).map((item) => [item.route_name, item.trip_count])} />}</AdminShell>;
}
