"use client";
import { AdminShell, DataTable, useApi } from "../admin-shell";
type Contact = { label: string; phone_number: string; description: string; is_emergency: boolean };
export default function ContactsPage() {
  const { data, error } = useApi<Contact[]>("/contacts");
  return <AdminShell title="Service contacts"><p className="page-intro">Configured contacts visible to shuttle users. Seed sample numbers need institutional verification.</p>{error ? <p className="login-error">{error}</p> : <DataTable columns={["Label", "Phone", "Description", "Type"]} rows={(data ?? []).map((contact) => [contact.label, contact.phone_number, /^0170000000[1-4]$/.test(contact.phone_number) ? 'Unverified seed sample' : contact.description, contact.is_emergency ? "Emergency" : "General"])} />}</AdminShell>;
}
