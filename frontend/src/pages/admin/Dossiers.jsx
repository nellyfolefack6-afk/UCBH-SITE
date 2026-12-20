import { useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Search, Download, Lock, FolderOpen } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../../components/ui/dialog";
import { useAdminApi, AdminTitle, fmt } from "./adminKit";
import { SERVICE_LABELS, LEVELS, errMsg, field, primaryBtn, ghostBtn } from "./dossierKit";
import { api } from "../../lib/api";
import { useAuth } from "@clerk/react";

export function NewDossierDialog({ open, onOpenChange, initial = {} }) {
  const call = useAdminApi();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", phone: "", language: "", summary: "", ...initial });
  const create = useMutation({
    mutationFn: () => call("post", "/centrale/dossiers", { ...form, email: form.email || null }),
    onSuccess: (d) => { toast.success(`Dossier ${d.code} ouvert`); onOpenChange(false); navigate(`/admin/dossiers/${d.id}`); },
    onError: (e) => toast.error(errMsg(e)),
  });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="new-dossier-dialog">
        <DialogHeader><DialogTitle>Ouvrir un dossier</DialogTitle><DialogDescription>Le dossier central du bénéficiaire. Vous y serez attribué pour le SIAS.</DialogDescription></DialogHeader>
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
          <input className={field} placeholder={initial.source_request_id && !initial.name ? "Nom de l'élève (bénéficiaire)" : "Nom complet"} required minLength={2} value={form.name} onChange={set("name")} data-testid="dossier-name-input" />
          <div className="grid grid-cols-2 gap-3">
            <input className={field} type="email" placeholder="Courriel" value={form.email} onChange={set("email")} data-testid="dossier-email-input" />
            <input className={field} placeholder="Téléphone" value={form.phone} onChange={set("phone")} data-testid="dossier-phone-input" />
          </div>
          <textarea className={field} rows={3} placeholder="Résumé administratif (motif de la demande)" value={form.summary} onChange={set("summary")} data-testid="dossier-summary-input" />
          <button className={primaryBtn} disabled={create.isPending} data-testid="dossier-create-btn">Ouvrir le dossier</button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SharedWithMe() {
  const call = useAdminApi();
  const { data = [] } = useQuery({ queryKey: ["admin", "shared"], queryFn: () => call("get", "/centrale/shared") });
  if (!data.length) return <p className="p-8 text-center text-slate-500" data-testid="shared-empty">Aucune information ne vous a été partagée.</p>;
  return (
    <ul className="divide-y divide-slate-100" data-testid="shared-list">
      {data.map((n) => (
        <li key={n.id} className="p-5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-[#1B2A4A] text-sm">{n.dossier_code} · {n.dossier_name}</span>
            <span className={`px-2 py-0.5 rounded-full border font-bold ${LEVELS[n.level].cls}`}>{LEVELS[n.level].label}</span>
            <span className="text-slate-500">{SERVICE_LABELS[n.service]} · {n.author_name} · {fmt(n.created_at)}</span>
          </div>
          <p className="mt-2 whitespace-pre-line text-slate-700">{n.body}</p>
        </li>
      ))}
    </ul>
  );
}

function MyTasks() {
  const call = useAdminApi();
  const { data = [] } = useQuery({ queryKey: ["admin", "my-tasks"], queryFn: () => call("get", "/centrale/my-tasks") });
  if (!data.length) return <p className="p-8 text-center text-slate-500" data-testid="tasks-empty">Aucun rappel de suivi en attente.</p>;
  return (
    <ul className="divide-y divide-slate-100" data-testid="tasks-list">
      {data.map((r) => (
        <li key={r.task.id} className="p-5 flex flex-wrap items-center gap-4">
          <span className={`text-sm font-bold ${r.task.due && r.task.due < new Date().toISOString().slice(0, 10) ? "text-rose-600" : "text-slate-500"}`}>{r.task.due || "Sans échéance"}</span>
          <span className="font-semibold text-[#1B2A4A]">{r.task.title}</span>
          <Link to={`/admin/dossiers/${r.dossier_id}`} className="ml-auto text-sm font-bold underline">{r.code} · {r.name}</Link>
        </li>
      ))}
    </ul>
  );
}

export default function Dossiers() {
  const { me } = useOutletContext();
  const call = useAdminApi();
  const { getToken } = useAuth();
  const [tab, setTab] = useState("mine");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const canOpen = me.role === "admin" || me.services.includes("sias");
  const { data = [], isLoading } = useQuery({ enabled: tab === "mine", queryKey: ["admin", "dossiers", search], queryFn: () => call("get", `/centrale/dossiers?q=${encodeURIComponent(search)}`) });

  const exportCsv = async () => {
    const res = await api.get("/centrale/export", { responseType: "blob", headers: { Authorization: `Bearer ${await getToken()}` } });
    const url = URL.createObjectURL(res.data);
    Object.assign(document.createElement("a"), { href: url, download: "dossiers-ucbh.csv" }).click();
    URL.revokeObjectURL(url);
  };

  const tabs = [["mine", me.role === "admin" ? "Tous les dossiers" : "Mes dossiers"], ["shared", "Partagés avec moi"], ["tasks", "Mes rappels"]];
  return (
    <div data-testid="admin-dossiers">
      <AdminTitle title="Dossiers" text={me.role === "admin" ? "La direction voit tous les dossiers, mais pas les notes professionnelles ou hautement confidentielles." : "Vous voyez uniquement les dossiers auxquels vous êtes attribué."}>
        <div className="flex gap-2">
          <button onClick={exportCsv} className={ghostBtn} data-testid="dossiers-export-btn"><Download className="w-4 h-4" />Exporter</button>
          {canOpen && <button onClick={() => setOpen(true)} className={primaryBtn} data-testid="dossiers-new-btn"><Plus className="w-4 h-4" />Ouvrir un dossier</button>}
        </div>
      </AdminTitle>
      <div className="flex flex-wrap items-center gap-2">
        {tabs.map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} data-testid={`dossiers-tab-${id}`} className={`px-4 py-2 rounded-full text-sm font-bold border ${tab === id ? "bg-[#1B2A4A] text-white border-[#1B2A4A]" : "bg-white text-slate-600"}`}>{label}</button>
        ))}
        {tab === "mine" && (
          <form className="ml-auto relative" onSubmit={(e) => { e.preventDefault(); setSearch(q); }}>
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, code, courriel…" className={`${field} pl-9 w-64 rounded-full`} data-testid="dossiers-search-input" />
          </form>
        )}
      </div>
      <div className="mt-6 rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        {tab === "shared" && <SharedWithMe />}
        {tab === "tasks" && <MyTasks />}
        {tab === "mine" && (
          <>
            <table className="w-full text-sm">
              <thead className="text-left text-slate-500 border-b border-slate-100"><tr><th className="p-4">Code</th><th className="p-4">Bénéficiaire</th><th className="p-4">Services</th><th className="p-4">Statut</th><th className="p-4">Ouvert le</th></tr></thead>
              <tbody>{data.map((d) => (
                <tr key={d.id} className="border-b border-slate-50 hover:bg-[#FAF9F5]" data-testid={`dossier-row-${d.id}`}>
                  <td className="p-4"><Link to={`/admin/dossiers/${d.id}`} className="font-bold text-[#1B2A4A] underline-offset-2 hover:underline inline-flex items-center gap-2"><FolderOpen className="w-4 h-4 text-[#B7791F]" />{d.code}</Link></td>
                  <td className="p-4 font-semibold">{d.name}<br /><span className="text-slate-400 font-normal">{d.email}</span></td>
                  <td className="p-4 text-slate-600">{[...new Set(d.assignments.map((a) => SERVICE_LABELS[a.service]))].join(", ") || "—"}</td>
                  <td className="p-4">{d.status === "ferme" ? "Fermé" : "Actif"}</td>
                  <td className="p-4 text-slate-500">{fmt(d.created_at)}</td>
                </tr>
              ))}</tbody>
            </table>
            {!isLoading && data.length === 0 && <p className="p-8 text-center text-slate-500" data-testid="dossiers-empty"><Lock className="w-4 h-4 inline mr-1" />Aucun dossier accessible.</p>}
          </>
        )}
      </div>
      <NewDossierDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}
