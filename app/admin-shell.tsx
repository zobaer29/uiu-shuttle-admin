"use client";

import { ReactNode, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

export const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3001";

export async function adminFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const token = typeof window !== "undefined" ? sessionStorage.getItem("uiu-admin-token") : null;
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  const response = await fetch(`${backendUrl}${path}`, {
    ...options,
    headers,
  });
  if (response.status === 401) {
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("uiu-admin-token");
      window.location.href = "/login";
    }
  }
  return response;
}

export async function logoutAdmin() {
  const response=await adminFetch('/auth/logout',{method:'POST'});
  if(!response.ok&&response.status!==401) throw new Error('Unable to revoke session. Please try again.');
  sessionStorage.removeItem('uiu-admin-token');
}

export function AdminShell({ title, children }: { title: string; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);

  const navItems = [
    { href: "/", label: "Overview" },
    { href: "/trips", label: "Trips & assignments" },
    { href: "/routes", label: "Routes" },
    { href: "/schedules", label: "Schedules" },
    { href: "/drivers", label: "Drivers" },
    { href: "/buses", label: "Buses" },
    { href: "/contacts", label: "Contacts" },
    { href: "/reports", label: "Reports" },
  ];

  useEffect(() => {
    if (!sessionStorage.getItem("uiu-admin-token")) {
      router.replace("/login");
      return;
    }
    setReady(true);
  }, [router]);

  if (!ready) return <main className="login-shell"><p>Loading portal...</p></main>;

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">U</span><span>UIU Shuttle</span></div>
        <nav>
          {navItems.map((item) => (
            <a key={item.href} href={item.href} className={pathname === item.href ? "active" : undefined}>
              {item.label}
            </a>
          ))}
        </nav>
        <div className="sidebar-footer"><span className="status-dot" />Live operations</div>
      </aside>
      <section className="content">
        <nav className="mobile-nav">
          {navItems.map((item) => (
            <a key={item.href} href={item.href} className={pathname === item.href ? "active" : undefined}>
              {item.label}
            </a>
          ))}
        </nav>
        <header className="topbar">
          <div><p className="eyebrow">Management portal</p><h1>{title}</h1></div>
          <button className="logout-button" onClick={async () => {
            try {await logoutAdmin();router.replace('/login');}
            catch {window.alert('Unable to log out. Check your connection and try again.');}
          }}>Log out</button>
        </header>
        {children}
      </section>
    </main>
  );
}

export function DataTable({ columns, rows }: { columns: string[]; rows: string[][] }) {
  const gridStyle = { gridTemplateColumns: `repeat(${Math.max(1, columns.length)}, minmax(0, 1fr))` };
  return (
    <div className="data-table">
      <div className="data-row data-head" style={gridStyle}>
        {columns.map((column) => <strong key={column}>{column}</strong>)}
      </div>
      {rows.length
        ? rows.map((row, index) => (
            <div className="data-row" style={gridStyle} key={`${row[0]}-${index}`}>
              {row.map((cell, cellIndex) => <span key={`${cell}-${cellIndex}`}>{cell}</span>)}
            </div>
          ))
        : <div className="empty-state">No records found.</div>}
    </div>
  );
}

export function useApi<T>(path: string) {
  const [data,setData]=useState<T|null>(null),[error,setError]=useState(''),[version,setVersion]=useState(0);
  useEffect(()=>{
    let active=true;const controller=new AbortController();
    (async()=>{
      const paged=['/drivers','/routes','/buses','/contacts','/schedules','/assignments','/trips/active','/reports/summary'].includes(path);
      const items:unknown[]=[];let cursor='';
      for(let page=0;page<50;page++){
        const url=paged?`${path}?limit=200${cursor?`&after=${encodeURIComponent(cursor)}`:''}`:path;
        const response=await adminFetch(url,{signal:controller.signal});
        if(!response.ok)throw new Error('Unable to load data');
        const next=await response.json();
        if(!paged){if(active){setData(next as T);setError('');}return;}
        if(!Array.isArray(next))throw new Error('Invalid directory response');
        items.push(...next);const following=response.headers.get('X-Next-Cursor')??'';
        if(!following){if(active){setData(items as T);setError('');}return;}
        if(following===cursor)throw new Error('Directory cursor did not advance');
        cursor=following;
      }
      throw new Error('Directory exceeds 10,000 rows; use the paginated API or a dedicated directory search client');
    })().catch(error=>{if(active)setError(error instanceof Error?error.message:'Unable to load data');});
    return ()=>{active=false;controller.abort();};
  },[path,version]);
  return {data,error,reload:()=>setVersion(previous=>previous+1)};
}
