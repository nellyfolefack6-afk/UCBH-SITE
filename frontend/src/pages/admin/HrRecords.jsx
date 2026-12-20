import { useState } from "react";
import { Link, useParams, useOutletContext, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, ArrowLeft, Lock, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../../components/ui/dialog";
import { useAdminApi, AdminTitle, fmt } from "./adminKit";
import { SERVICE_LABELS, field, primaryBtn, ghostBtn, Card } from "./dossierKit";

const KINDS = { employe: "Employé", benevole: "Bénévole", contractuel: "Contractuel", stagiaire: "Stagiaire" };
const ENTRY = { note: "Note", contrat: "Contrat", formation: "Formation", evaluation: "Évaluation", absence: "Absence", depart: "Départ" };

function DirectionOnly({ children }) {
  const { me } = useOutletContext();
  if (me.role !== "admin") return <div className="rounded-2xl bg-white border p-8 text-center" data-testid="hr-forbidden"><Lock className="w-8 h-8 mx-auto text-slate-400" /><p className="mt-3 text-slate-600">Dossiers RH réservés à la direction.</p></div>;
  return children;
}

function PersonForm({ init, onSubmit, pending, cta }) {
  const [f, setF] = useState(init);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); onSubmit(f); }}>
      <input className={field} required minLength={2} placeholder="Nom complet" value={f.name} onChange={set("name")} data-testid="hr-name-input" />
      <div className="grid grid-cols-2 gap-3">
        <select className={field} value={f.kind} onChange={set("kind")} data-testid="hr-kind-select">{Object.entries(KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <select className={field} value={f.service} onChange={set("service")} data-testid="hr-service-select"><option value="">Service (aucun)</option>{Object.entries(SERVICE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      </div>
      <input className={field} placeholder="Poste ou rôle" value={f.position} onChange={set("position")} data-testid="hr-position-input" />
      {"email" in f && <div className="grid grid-cols-2 gap-3"><input className={field} type="email" placeholder="Courriel" value={f.email} onChange={set("email")} data-testid="hr-email-input" /><input className={field} placeholder="Téléphone" value={f.phone} onChange={set("phone")} data-testid="hr-phone-input" /></div>}
      <div className="grid grid-cols-2 gap-3">
        <label className="text-xs text-slate-500">Début<input type="date" className={field} value={f.start_date} onChange={set("start_date")} data-testid="hr-start-input" /></label>
        <label className="text-xs text-slate-500">Fin<input type="date" className={field} value={f.end_date} onChange={set("end_date")} data-testid="hr-end-input" /></label>
      </div>
      <button className={primaryBtn} disabled={pending} data-testid="hr-save-btn">{cta}</button>
    </form>
  );
}

export default function HrRecords() {
  const call = useAdminApi();
  const navigate = useNavigate();
  const { me } = useOutletContext();
  const [open, setOpen] = useState(false);
  const { data = [], isLoading } = useQuery({ enabled: me.role === "admin", queryKey: ["admin", "hr"], queryFn: () => call("get", "/rh") });
  const create = useMutation({ mutationFn: (f) => call("post", "/rh", { ...f, email: f.email || null }), onSuccess: (d) => { toast.success("Dossier RH créé"); setOpen(false); navigate(`/admin/rh/${d.id}`); }, onError: () => toast.error("Vérifiez les champs") });
  return (
    <DirectionOnly>
      <div data-testid="admin-hr">
        <AdminTitle title="Dossiers RH" text="Personnel, bénévoles et stagiaires. Confidentiel, réservé à la direction, séparé des dossiers des bénéficiaires et des plaintes.">
          <button className={primaryBtn} onClick={() => setOpen(true)} data-testid="hr-new-btn"><Plus className="w-4 h-4" />Nouveau dossier RH</button>
        </AdminTitle>
        <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500 border-b border-slate-100"><tr><th className="p-4">Nom</th><th className="p-4">Statut</th><th className="p-4">Poste</th><th className="p-4">Service</th><th className="p-4">Début</th><th className="p-4">État</th></tr></thead>
            <tbody>{data.map((p) => (
              <tr key={p.id} className="border-b border-slate-50 hover:bg-[#FAF9F5]" data-testid={`hr-row-${p.id}`}>
                <td className="p-4"><Link to={`/admin/rh/${p.id}`} className="font-bold text-[#1B2A4A] hover:underline">{p.name}</Link></td>
                <td className="p-4">{KINDS[p.kind]}</td><td className="p-4 text-slate-600">{p.position}</td><td className="p-4 text-slate-600">{SERVICE_LABELS[p.service] || "—"}</td>
                <td className="p-4 text-slate-500">{p.start_date}</td><td className="p-4">{p.status === "inactif" ? "Inactif" : "Actif"}</td>
              </tr>
            ))}</tbody>
          </table>
          {!isLoading && data.length === 0 && <p className="p-8 text-center text-slate-500" data-testid="hr-empty">Aucun dossier RH.</p>}
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent data-testid="hr-new-dialog">
            <DialogHeader><DialogTitle>Nouveau dossier RH</DialogTitle><DialogDescription>Renseignements professionnels uniquement.</DialogDescription></DialogHeader>
            <PersonForm init={{ name: "", email: "", phone: "", kind: "employe", position: "", service: "", start_date: "", end_date: "" }} onSubmit={(f) => create.mutate(f)} pending={create.isPending} cta="Créer" />
          </DialogContent>
        </Dialog>
      </div>
    </DirectionOnly>
  );
}

export function HrDetail() {
  const { id } = useParams();
  const call = useAdminApi();
  const qc = useQueryClient();
  const { me } = useOutletContext();
  const [edit, setEdit] = useState(false);
  const [entry, setEntry] = useState({ kind: "note", date: "", body: "" });
  const { data: p, isLoading, isError } = useQuery({ enabled: me.role === "admin", queryKey: ["admin", "hr", id], queryFn: () => call("get", `/rh/${id}`), retry: false });
  const act = useMutation({
    mutationFn: ({ method, url, body }) => call(method, url, body),
    onSuccess: (_, v) => { toast.success(v.ok); qc.invalidateQueries({ queryKey: ["admin", "hr"] }); v.after?.(); },
    onError: () => toast.error("Action refusée"),
  });
  return (
    <DirectionOnly>
      {isError ? <p data-testid="hr-not-found">Dossier introuvable.</p> : isLoading || !p ? <Loader2 className="w-6 h-6 animate-spin" /> : (
        <div data-testid="hr-detail">
          <Link to="/admin/rh" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-[#1B2A4A]"><ArrowLeft className="w-4 h-4" />Dossiers RH</Link>
          <div className="mt-3 mb-8 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-[#B7791F]">{KINDS[p.kind]}{p.service && ` · ${SERVICE_LABELS[p.service]}`} <span className={`ml-2 px-2.5 py-0.5 rounded-full text-xs ${p.status === "inactif" ? "bg-slate-100 text-slate-500" : "bg-emerald-50 text-emerald-800"}`} data-testid="hr-status-badge">{p.status === "inactif" ? "Inactif" : "Actif"}</span></p>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1B2A4A]">{p.name}</h1>
              <p className="text-slate-600">{[p.position, p.email, p.phone].filter(Boolean).join(" · ")}</p>
              <p className="text-sm text-slate-500">{p.start_date && `Depuis le ${p.start_date}`}{p.end_date && ` · jusqu'au ${p.end_date}`}</p>
            </div>
            <div className="flex gap-2">
              <button className={ghostBtn} onClick={() => setEdit(true)} data-testid="hr-edit-btn">Modifier</button>
              <button className={ghostBtn} data-testid="hr-status-btn" onClick={() => act.mutate({ method: "patch", url: `/rh/${p.id}`, body: { status: p.status === "inactif" ? "actif" : "inactif" }, ok: "Statut mis à jour" })}>{p.status === "inactif" ? "Réactiver" : "Marquer inactif"}</button>
            </div>
          </div>
          <Card title="Historique RH" testid="hr-entries">
            <form className="grid gap-2 sm:grid-cols-[180px_160px_1fr_auto] items-start pb-4 border-b border-slate-100" onSubmit={(e) => { e.preventDefault(); act.mutate({ method: "post", url: `/rh/${p.id}/entries`, body: entry, ok: "Ajouté", after: () => setEntry({ ...entry, body: "" }) }); }}>
              <select className={field} value={entry.kind} onChange={(e) => setEntry({ ...entry, kind: e.target.value })} data-testid="hr-entry-kind">{Object.entries(ENTRY).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              <input type="date" className={field} value={entry.date} onChange={(e) => setEntry({ ...entry, date: e.target.value })} data-testid="hr-entry-date" />
              <textarea rows={2} required className={field} placeholder="Contrat signé, formation suivie, évaluation…" value={entry.body} onChange={(e) => setEntry({ ...entry, body: e.target.value })} data-testid="hr-entry-body" />
              <button className={ghostBtn} data-testid="hr-entry-submit"><Plus className="w-4 h-4" />Ajouter</button>
            </form>
            <ul className="divide-y divide-slate-100">
              {[...p.entries].reverse().map((e) => <li key={e.id} className="py-3"><p className="text-xs text-slate-500"><span className="font-bold text-[#1B2A4A]">{ENTRY[e.kind]}</span>{e.date && ` · ${e.date}`} · {e.by} · {fmt(e.at)}</p><p className="mt-1 whitespace-pre-line text-slate-700">{e.body}</p></li>)}
            </ul>
            {!p.entries.length && <p className="py-3 text-sm text-slate-500">Aucune entrée.</p>}
          </Card>
          <Dialog open={edit} onOpenChange={setEdit}>
            <DialogContent data-testid="hr-edit-dialog">
              <DialogHeader><DialogTitle>Modifier {p.name}</DialogTitle><DialogDescription>Renseignements professionnels.</DialogDescription></DialogHeader>
              <PersonForm init={{ name: p.name, phone: p.phone, kind: p.kind, position: p.position, service: p.service, start_date: p.start_date, end_date: p.end_date }}
                onSubmit={(f) => act.mutate({ method: "patch", url: `/rh/${p.id}`, body: f, ok: "Dossier mis à jour", after: () => setEdit(false) })} pending={act.isPending} cta="Enregistrer" />
            </DialogContent>
          </Dialog>
        </div>
      )}
    </DirectionOnly>
  );
}
