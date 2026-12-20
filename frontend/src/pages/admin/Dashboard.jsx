import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CalendarCheck, GraduationCap, HandHeart, Building2, HeartHandshake, ArrowRight } from "lucide-react";
import { useAdminApi, AdminTitle, StatusPill, fmt, money, serviceName } from "./adminKit";

const CARDS = [
  { key: "appointment", label: "Rendez-vous", icon: CalendarCheck, color: "#7C3AED" },
  { key: "registration", label: "Inscriptions", icon: GraduationCap, color: "#0284C7" },
  { key: "volunteer", label: "Bénévoles", icon: HandHeart, color: "#15803D" },
  { key: "partner", label: "Partenaires", icon: Building2, color: "#EA580C" },
  { key: "declic", label: "DÉCLIC", icon: GraduationCap, color: "#CA8A04" },
  { key: "jeex", label: "JEEX", icon: GraduationCap, color: "#EA580C" },
  { key: "relais", label: "RELAIS", icon: Building2, color: "#1B2A4A" },
];

export default function Dashboard() {
  const call = useAdminApi();
  const { data: stats } = useQuery({ queryKey: ["admin", "stats"], queryFn: () => call("get", "/admin/stats") });
  const { data: latest = [] } = useQuery({ queryKey: ["admin", "requests", "nouvelle"], queryFn: () => call("get", "/admin/requests?status=nouvelle") });

  return (
    <div data-testid="admin-dashboard">
      <AdminTitle title="Tableau de bord" text="Les nouvelles demandes arrivent ici et par courriel." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {CARDS.map((c) => (
          <Link key={c.key} to={`/admin/demandes?type=${c.key}`} data-testid={`stat-${c.key}`} className="rounded-2xl bg-white border border-slate-200 p-5 hover:shadow-md transition-shadow duration-200">
            <c.icon className="w-5 h-5" style={{ color: c.color }} />
            <p className="mt-4 text-3xl font-extrabold text-[#1B2A4A]">{stats?.[c.key]?.new ?? "–"}</p>
            <p className="text-sm text-slate-600">{c.label} nouvelles <span className="text-slate-400">/ {stats?.[c.key]?.total ?? 0}</span></p>
          </Link>
        ))}
        <Link to="/admin/dons" data-testid="stat-donations" className="rounded-2xl bg-[#1B2A4A] text-white p-5 hover:shadow-md transition-shadow duration-200">
          <HeartHandshake className="w-5 h-5 text-[#E5A93C]" />
          <p className="mt-4 text-3xl font-extrabold">{stats ? money(stats.donations.total_cents) : "–"}</p>
          <p className="text-sm text-white/70">{stats?.donations.count ?? 0} {stats?.donations.count > 1 ? "dons reçus" : "don reçu"}</p>
        </Link>
      </div>
      <section className="mt-10 rounded-2xl bg-white border border-slate-200">
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <h2 className="font-bold text-[#1B2A4A]">Demandes à traiter</h2>
          <Link to="/admin/demandes" className="text-sm font-bold text-[#1B2A4A] inline-flex items-center gap-1" data-testid="dashboard-all-requests">Tout voir <ArrowRight className="w-4 h-4" /></Link>
        </div>
        {latest.length === 0 ? <p className="p-6 text-slate-500" data-testid="dashboard-empty">Aucune nouvelle demande. Tout est à jour.</p> : (
          <ul className="divide-y divide-slate-100">
            {latest.slice(0, 8).map((r) => (
              <li key={r.id} className="p-5 flex flex-wrap items-center gap-x-6 gap-y-1">
                <span className="font-semibold text-[#1B2A4A] min-w-[160px]">{r.name}</span>
                <span className="text-sm text-slate-600">{CARDS.find((c) => c.key === r.type)?.label}{r.workshop_title_fr ? ` · ${r.workshop_title_fr}` : r.service ? ` · ${serviceName(r.service)}` : ""}</span>
                <span className="text-sm text-slate-400 ml-auto">{fmt(r.created_at)}</span>
                <StatusPill status={r.status} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
