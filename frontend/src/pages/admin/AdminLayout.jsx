import { useState } from "react";
import { Navigate, NavLink, Outlet, Link } from "react-router-dom";
import { Show, UserButton } from "@clerk/react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, DatabaseBackup, School, IdCard, Images, MessageSquareWarning, FolderLock, ScrollText, FileCheck2, LayoutDashboard, Inbox, CalendarDays, Clock, PartyPopper, Briefcase, HeartHandshake, Users, ClipboardCheck, Menu, X, ExternalLink, Loader2, ShieldAlert } from "lucide-react";
import { useAdminApi } from "./adminKit";
import { Logo } from "../../components/site/Navbar";

const LINKS = [
  { to: "/admin", end: true, icon: LayoutDashboard, label: "Tableau de bord", id: "dashboard" },
  { to: "/admin/demandes", icon: Inbox, label: "Demandes", id: "requests" },
  { to: "/admin/dossiers", icon: FolderLock, label: "Dossiers", id: "dossiers" },
  { to: "/admin/ateliers", icon: CalendarDays, label: "Ateliers", id: "workshops" },
  { to: "/admin/dates", icon: Clock, label: "Dates d'atelier", id: "sessions" },
  { to: "/admin/evenements", icon: PartyPopper, label: "Événements", id: "events" },
  { to: "/admin/emplois", icon: Briefcase, label: "Emplois", id: "jobs" },
  { to: "/admin/documents", icon: FileCheck2, label: "Documents à préparer", id: "documents" },
  { to: "/admin/ecoles", icon: School, label: "Écoles partenaires", id: "schools", sias: true },
  { to: "/admin/galerie", icon: Images, label: "Galerie photos", id: "gallery" },
  { to: "/admin/bilan", icon: BarChart3, label: "Bilan bailleurs", id: "impact", admin: true },
  { to: "/admin/sauvegardes", icon: DatabaseBackup, label: "Sauvegardes", id: "backups", admin: true },
  { to: "/admin/rh", icon: IdCard, label: "Dossiers RH", id: "hr", admin: true },
  { to: "/admin/plaintes", icon: MessageSquareWarning, label: "Registre des plaintes", id: "complaints", admin: true },
  { to: "/admin/dons", icon: HeartHandshake, label: "Dons", id: "donations" },
  { to: "/admin/equipe", icon: Users, label: "Équipe et accès", id: "team", admin: true },
  { to: "/admin/journal", icon: ScrollText, label: "Journal des accès", id: "journal", admin: true },
  { to: "/admin/audit", icon: ClipboardCheck, label: "Audit du site", id: "audit" },
];

function Shell() {
  const call = useAdminApi();
  const [open, setOpen] = useState(false);
  const { data: me, isLoading, isError } = useQuery({ queryKey: ["me"], queryFn: () => call("get", "/me"), retry: 1 });

  if (isLoading) return <div className="min-h-screen grid place-items-center"><Loader2 className="w-8 h-8 animate-spin text-[#1B2A4A]" /></div>;
  if (isError || !["admin", "equipe"].includes(me?.role)) {
    return (
      <div className="min-h-screen grid place-items-center bg-[#FAF9F5] p-6">
        <div className="max-w-md rounded-3xl bg-white border border-slate-200 p-8 text-center" data-testid="admin-no-access">
          <ShieldAlert className="w-12 h-12 mx-auto text-amber-600" />
          <h1 className="mt-4 text-xl font-bold text-[#1B2A4A]">Accès réservé à l'équipe</h1>
          <p className="mt-2 text-slate-600">Votre compte est créé, mais il n'a pas accès (ou son accès a été suspendu) à l'espace de gestion. Demandez à un administrateur de l'UCBH de vous ajouter à l'équipe.</p>
          <div className="mt-6 flex items-center justify-center gap-4"><UserButton /><Link to="/" className="text-sm font-bold text-[#1B2A4A] underline">Retour au site</Link></div>
        </div>
      </div>
    );
  }

  const nav = (
    <nav className="flex flex-col gap-1">
      {LINKS.filter((l) => (!l.admin || me.role === "admin") && (!l.sias || me.role === "admin" || me.services?.includes("sias"))).map((l) => (
        <NavLink key={l.to} to={l.to} end={l.end} onClick={() => setOpen(false)} data-testid={`admin-nav-${l.id}`}
          className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors duration-200 ${isActive ? "bg-[#1B2A4A] text-white" : "text-slate-600 hover:bg-slate-100"}`}>
          <l.icon className="w-4 h-4" />{l.label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#F7F5EE] lg:flex" data-testid="admin-shell">
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 p-5 flex flex-col gap-8 transition-transform duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center justify-between"><div><Logo /><p className="mt-2 text-xs font-bold uppercase tracking-[0.18em] text-[#B7791F]">La Centrale UCBH</p></div><button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Fermer"><X className="w-5 h-5" /></button></div>
        {nav}
        <div className="mt-auto space-y-3">
          <Link to="/" className="flex items-center gap-2 text-sm text-slate-500 hover:text-[#1B2A4A]" data-testid="admin-view-site"><ExternalLink className="w-4 h-4" />Voir le site</Link>
          <div className="flex items-center gap-3"><UserButton /><div className="min-w-0"><p className="text-sm font-semibold text-[#1B2A4A] truncate">{me.name}</p><p className="text-xs text-slate-500">{me.role === "admin" ? "Direction" : "Équipe"}{me.services?.length ? ` · ${me.services.length} service(s)` : ""}</p></div></div>
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setOpen(false)} />}
      <div className="flex-1 min-w-0">
        <header className="lg:hidden sticky top-0 z-20 bg-white border-b border-slate-200 px-4 h-14 flex items-center justify-between">
          <button onClick={() => setOpen(true)} data-testid="admin-mobile-menu" aria-label="Menu"><Menu className="w-6 h-6" /></button>
          <span className="font-bold text-[#1B2A4A]">La Centrale UCBH</span>
          <UserButton />
        </header>
        <main className="p-5 sm:p-8 max-w-7xl"><Outlet context={{ me }} /></main>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  return (
    <>
      <Show when="signed-in"><Shell /></Show>
      <Show when="signed-out"><Navigate to="/sign-in" replace /></Show>
    </>
  );
}
