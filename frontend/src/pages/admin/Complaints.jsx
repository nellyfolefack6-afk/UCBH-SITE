import { useState } from "react";
import { Link, useParams, useOutletContext, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, ArrowLeft, Lock, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../../components/ui/dialog";
import { useAdminApi, AdminTitle, fmt } from "./adminKit";
import { SERVICE_LABELS, field, primaryBtn, ghostBtn, Card } from "./dossierKit";

const STATUS = { recue: ["Reçue", "bg-amber-50 text-amber-800 border-amber-200"], en_examen: ["En examen", "bg-sky-50 text-sky-800 border-sky-200"], resolue: ["Résolue", "bg-emerald-50 text-emerald-800 border-emerald-200"], fermee: ["Fermée", "bg-slate-100 text-slate-600 border-slate-200"] };
const SEVERITY = { faible: "Faible", moyenne: "Moyenne", elevee: "Élevée" };
const CHANNELS = { courriel: "Courriel", telephone: "Téléphone", en_personne: "En personne", courrier: "Courrier", formulaire: "Formulaire", autre: "Autre" };
const CONCERNS = { general: "Organisme en général", personnel: "Un membre du personnel", ...SERVICE_LABELS };
const ENTRY = { note: "Note", action: "Action", decision: "Décision" };

const Pill = ({ s }) => <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-xs font-bold ${STATUS[s][1]}`}>{STATUS[s][0]}</span>;

function DirectionOnly({ children }) {
  const { me } = useOutletContext();
  if (me.role !== "admin") return <div className="rounded-2xl bg-white border p-8 text-center" data-testid="complaints-forbidden"><Lock className="w-8 h-8 mx-auto text-slate-400" /><p className="mt-3 text-slate-600">Registre réservé à la direction.</p></div>;
  return children;
}

function NewComplaint({ open, onOpenChange }) {
  const call = useAdminApi();
  const navigate = useNavigate();
  const [f, setF] = useState({ received_at: new Date().toISOString().slice(0, 10), channel: "courriel", anonymous: false, complainant_name: "", complainant_contact: "", concerns: "general", subject: "", description: "", severity: "moyenne" });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const create = useMutation({ mutationFn: () => call("post", "/plaintes", f), onSuccess: (d) => { toast.success(`Plainte ${d.code} enregistrée`); onOpenChange(false); navigate(`/admin/plaintes/${d.id}`); }, onError: () => toast.error("Vérifiez les champs (objet et description)") });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto" data-testid="new-complaint-dialog">
        <DialogHeader><DialogTitle>Enregistrer une plainte</DialogTitle><DialogDescription>Registre confidentiel, séparé des dossiers des bénéficiaires.</DialogDescription></DialogHeader>
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-slate-500">Reçue le<input type="date" className={field} value={f.received_at} onChange={set("received_at")} data-testid="complaint-date-input" /></label>
            <label className="text-xs text-slate-500">Canal<select className={field} value={f.channel} onChange={set("channel")} data-testid="complaint-channel-select">{Object.entries(CHANNELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.anonymous} onChange={set("anonymous")} className="w-4 h-4" data-testid="complaint-anonymous-checkbox" />Plainte anonyme</label>
          {!f.anonymous && <div className="grid grid-cols-2 gap-3"><input className={field} placeholder="Nom du plaignant" value={f.complainant_name} onChange={set("complainant_name")} data-testid="complaint-name-input" /><input className={field} placeholder="Coordonnées" value={f.complainant_contact} onChange={set("complainant_contact")} data-testid="complaint-contact-input" /></div>}
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-slate-500">Concerne<select className={field} value={f.concerns} onChange={set("concerns")} data-testid="complaint-concerns-select">{Object.entries(CONCERNS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            <label className="text-xs text-slate-500">Gravité<select className={field} value={f.severity} onChange={set("severity")} data-testid="complaint-severity-select">{Object.entries(SEVERITY).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          </div>
          <input className={field} required minLength={3} placeholder="Objet" value={f.subject} onChange={set("subject")} data-testid="complaint-subject-input" />
          <textarea className={field} rows={5} required minLength={3} placeholder="Description des faits" value={f.description} onChange={set("description")} data-testid="complaint-description-input" />
          <button className={primaryBtn} disabled={create.isPending} data-testid="complaint-create-btn">Enregistrer</button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function Complaints() {
  const call = useAdminApi();
  const { me } = useOutletContext();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("");
  const { data = [], isLoading } = useQuery({ enabled: me.role === "admin", queryKey: ["admin", "complaints", status], queryFn: () => call("get", `/plaintes?status=${status}`) });
  return (
    <DirectionOnly>
      <div data-testid="admin-complaints">
        <AdminTitle title="Registre des plaintes" text="Confidentiel et réservé à la direction. Chaque consultation est inscrite au journal des accès.">
          <button className={primaryBtn} onClick={() => setOpen(true)} data-testid="complaints-new-btn"><Plus className="w-4 h-4" />Enregistrer une plainte</button>
        </AdminTitle>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm" data-testid="complaints-status-filter">
          <option value="">Tous les statuts</option>{Object.entries(STATUS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <div className="mt-6 rounded-2xl bg-white border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500 border-b border-slate-100"><tr><th className="p-4">Code</th><th className="p-4">Objet</th><th className="p-4">Concerne</th><th className="p-4">Gravité</th><th className="p-4">Statut</th><th className="p-4">Reçue le</th></tr></thead>
            <tbody>{data.map((c) => (
              <tr key={c.id} className="border-b border-slate-50 hover:bg-[#FAF9F5]" data-testid={`complaint-row-${c.id}`}>
                <td className="p-4"><Link to={`/admin/plaintes/${c.id}`} className="font-bold text-[#1B2A4A] underline-offset-2 hover:underline">{c.code}</Link></td>
                <td className="p-4">{c.subject}</td><td className="p-4 text-slate-600">{CONCERNS[c.concerns] || c.concerns}</td>
                <td className="p-4">{SEVERITY[c.severity]}</td><td className="p-4"><Pill s={c.status} /></td><td className="p-4 text-slate-500">{c.received_at || fmt(c.created_at)}</td>
              </tr>
            ))}</tbody>
          </table>
          {!isLoading && data.length === 0 && <p className="p-8 text-center text-slate-500" data-testid="complaints-empty">Aucune plainte enregistrée.</p>}
        </div>
        <NewComplaint open={open} onOpenChange={setOpen} />
      </div>
    </DirectionOnly>
  );
}

export function ComplaintDetail() {
  const { id } = useParams();
  const call = useAdminApi();
  const qc = useQueryClient();
  const { me } = useOutletContext();
  const [entry, setEntry] = useState({ kind: "note", body: "" });
  const { data: c, isLoading, isError } = useQuery({ enabled: me.role === "admin", queryKey: ["admin", "complaint", id], queryFn: () => call("get", `/plaintes/${id}`), retry: false });
  const act = useMutation({
    mutationFn: ({ method, url, body }) => call(method, url, body),
    onSuccess: (_, v) => { toast.success(v.ok); qc.invalidateQueries({ queryKey: ["admin", "complaint", id] }); qc.invalidateQueries({ queryKey: ["admin", "complaints"] }); v.after?.(); },
    onError: () => toast.error("Action refusée"),
  });
  return (
    <DirectionOnly>
      {isError ? <p className="text-slate-600" data-testid="complaint-not-found">Plainte introuvable.</p> : isLoading || !c ? <Loader2 className="w-6 h-6 animate-spin" /> : isError ? <p className="text-slate-600" data-testid="complaint-not-found">Plainte introuvable.</p> : (
        <div data-testid="complaint-detail">
          <Link to="/admin/plaintes" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-[#1B2A4A]"><ArrowLeft className="w-4 h-4" />Registre des plaintes</Link>
          <div className="mt-3 mb-8 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-[#B7791F]">{c.code} · {CHANNELS[c.channel]} · {c.received_at}</p>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1B2A4A]">{c.subject}</h1>
              <p className="text-slate-600">{c.anonymous ? "Plainte anonyme" : [c.complainant_name, c.complainant_contact].filter(Boolean).join(" · ")}</p>
            </div>
            <div className="flex gap-2">
              <select value={c.status} onChange={(e) => act.mutate({ method: "patch", url: `/plaintes/${c.id}`, body: { status: e.target.value }, ok: "Statut mis à jour" })} className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold" data-testid="complaint-status-select">
                {Object.entries(STATUS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
              </select>
              <select value={c.severity} onChange={(e) => act.mutate({ method: "patch", url: `/plaintes/${c.id}`, body: { severity: e.target.value }, ok: "Gravité mise à jour" })} className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm" data-testid="complaint-severity-edit">
                {Object.entries(SEVERITY).map(([k, l]) => <option key={k} value={k}>Gravité : {l}</option>)}
              </select>
            </div>
          </div>
          <div className="grid gap-6 xl:grid-cols-12">
            <div className="xl:col-span-5"><Card title="Description" testid="complaint-description"><p className="text-sm text-slate-500 mb-2">Concerne : {CONCERNS[c.concerns] || c.concerns}</p><p className="whitespace-pre-line text-slate-700">{c.description}</p></Card></div>
            <div className="xl:col-span-7">
              <Card title="Suivi" testid="complaint-entries">
                <form className="grid gap-2 pb-4 border-b border-slate-100" onSubmit={(e) => { e.preventDefault(); act.mutate({ method: "post", url: `/plaintes/${c.id}/entries`, body: entry, ok: "Suivi ajouté", after: () => setEntry({ ...entry, body: "" }) }); }}>
                  <select className={field} value={entry.kind} onChange={(e) => setEntry({ ...entry, kind: e.target.value })} data-testid="complaint-entry-kind">{Object.entries(ENTRY).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                  <textarea rows={3} required className={field} placeholder="Démarche, échange, décision…" value={entry.body} onChange={(e) => setEntry({ ...entry, body: e.target.value })} data-testid="complaint-entry-body" />
                  <button className={`${ghostBtn} justify-self-end`} data-testid="complaint-entry-submit"><Plus className="w-4 h-4" />Ajouter</button>
                </form>
                <ul className="divide-y divide-slate-100">
                  {[...c.entries].reverse().map((e) => (
                    <li key={e.id} className="py-3"><p className="text-xs text-slate-500"><span className="font-bold text-[#1B2A4A]">{ENTRY[e.kind]}</span> · {e.by} · {fmt(e.at)}</p><p className="mt-1 whitespace-pre-line text-slate-700">{e.body}</p></li>
                  ))}
                </ul>
                {!c.entries.length && <p className="py-3 text-sm text-slate-500">Aucun suivi pour l'instant.</p>}
              </Card>
            </div>
          </div>
        </div>
      )}
    </DirectionOnly>
  );
}
