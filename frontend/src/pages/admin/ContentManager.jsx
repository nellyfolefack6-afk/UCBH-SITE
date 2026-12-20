import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Users } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../../components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "../../components/ui/alert-dialog";
import { Switch } from "../../components/ui/switch";
import { useAdminApi, AdminTitle, StatusPill, fmt } from "./adminKit";
import { ICON_NAMES, Icon } from "../../components/site/Icon";

const inputCls = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2A4A]/30";
const bi = (key, label, type = "text") => [{ key: `${key}_fr`, label: `${label} (FR)`, type }, { key: `${key}_en`, label: `${label} (EN)`, type }];

const SERVICE_OPTS = [["", "Aucun (atelier ou autre)"], ["sias", "SIAS"], ["parentalis", "PARENTALIS"], ["prevention", "Prévention sociale et juridique"], ["dici-ailleurs", "D'ici & D'Ailleurs"], ["passerelle", "PASSERELLE"], ["silfa", "SILFA"], ["clic-et-vie", "Clic & Vie"], ["declic", "DÉCLIC (TEVA)"], ["jeex", "JEEX (TEVA)"]];

export const CONFIGS = {
  documents: {
    title: "Documents à préparer", singular: "une liste", text: "Une liste par service, affichée sur la page « Documents à préparer ». Un document par ligne.",
    fields: [{ key: "service", label: "Service lié", type: "select", options: SERVICE_OPTS }, ...bi("title", "Titre"), ...bi("items", "Documents (un par ligne)", "textarea"),
      { key: "order", label: "Ordre d'affichage", type: "number" }, { key: "active", label: "Visible sur le site", type: "switch" }],
    defaults: { service: "", order: 10, active: true },
    cols: (d) => [d.title_fr, `${(d.items_fr || "").split("\n").filter(Boolean).length} document(s)`],
    heads: ["Titre", "Contenu"],
  },
  workshops: {
    title: "Ateliers", singular: "un atelier", text: "Les ateliers affichés sur le site, en français et en anglais.",
    fields: [...bi("title", "Titre"), ...bi("summary", "Résumé", "textarea"), ...bi("description", "Description complète", "textarea"),
      { key: "icon", label: "Icône", type: "icon" }, { key: "order", label: "Ordre d'affichage", type: "number" }, { key: "active", label: "Visible sur le site", type: "switch" }],
    defaults: { icon: "FileText", order: 10, active: true },
    cols: (w) => [<span className="inline-flex items-center gap-2"><Icon name={w.icon} className="w-4 h-4 text-[#B7791F]" />{w.title_fr}</span>, w.summary_fr],
    heads: ["Titre", "Résumé"],
  },
  sessions: {
    title: "Dates d'atelier", singular: "une date", text: "Les dates proposées à l'inscription. Les dates passées disparaissent du site.",
    fields: [{ key: "workshop_id", label: "Atelier", type: "workshop" }, { key: "starts_at", label: "Date et heure", type: "datetime-local" },
      ...bi("location", "Lieu"), { key: "capacity", label: "Nombre de places (0 = illimité)", type: "number" }, { key: "active", label: "Visible sur le site", type: "switch" }],
    defaults: { active: true, capacity: 0 },
    heads: ["Atelier", "Date", "Lieu", "Places"],
  },
  events: {
    title: "Événements", singular: "un événement", text: "Café des Générations, M.A.Y.A, rencontres ponctuelles.",
    fields: [{ key: "kind", label: "Type", type: "select", options: [["recurrent", "Récurrent"], ["saisonnier", "Saisonnier"], ["ponctuel", "Ponctuel"]] },
      ...bi("title", "Titre"), ...bi("description", "Description", "textarea"), ...bi("when", "Quand (ex. Chaque samedi)"),
      { key: "location", label: "Lieu", type: "text" }, { key: "order", label: "Ordre d'affichage", type: "number" }, { key: "active", label: "Visible sur le site", type: "switch" }],
    defaults: { kind: "ponctuel", order: 10, active: true },
    cols: (e) => [e.title_fr, e.when_fr],
    heads: ["Titre", "Quand"],
  },
  jobs: {
    title: "Emplois", singular: "une offre", text: "Offres d'emploi, emplois étudiants, stages et bénévolat.",
    fields: [{ key: "kind", label: "Type", type: "select", options: [["emploi", "Emploi"], ["etudiant", "Emploi étudiant"], ["stage", "Stage"], ["benevolat", "Bénévolat"], ["consultant", "Consultant·e"]] },
      ...bi("title", "Titre"), ...bi("description", "Description", "textarea"), { key: "deadline", label: "Date limite (facultatif)", type: "text" }, { key: "active", label: "Visible sur le site", type: "switch" }],
    defaults: { kind: "emploi", active: true },
    cols: (j) => [j.title_fr, j.deadline],
    heads: ["Titre", "Date limite"],
  },
};

function FieldInput({ f, value, onChange, workshops }) {
  if (f.type === "switch") return <Switch checked={!!value} onCheckedChange={onChange} data-testid={`field-${f.key}`} />;
  if (f.type === "textarea") return <textarea rows={4} className={inputCls} value={value || ""} onChange={(e) => onChange(e.target.value)} data-testid={`field-${f.key}`} />;
  if (f.type === "select" || f.type === "workshop" || f.type === "icon") {
    const opts = f.type === "workshop" ? workshops.map((w) => [w.id, w.title_fr]) : f.type === "icon" ? ICON_NAMES.map((n) => [n, n]) : f.options;
    return (
      <select className={inputCls} value={value || ""} onChange={(e) => onChange(e.target.value)} data-testid={`field-${f.key}`} required={!opts.some(([v]) => v === "")}>
        {f.type === "workshop" && <option value="">Choisir un atelier</option>}
        {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    );
  }
  return <input type={f.type} className={inputCls} value={value ?? ""} required={f.key.startsWith("title") || f.key === "starts_at"}
    onChange={(e) => onChange(f.type === "number" ? Number(e.target.value) : e.target.value)} data-testid={`field-${f.key}`} />;
}

function Registrants({ workshop, onClose }) {
  const call = useAdminApi();
  const { data = [] } = useQuery({ enabled: !!workshop, queryKey: ["admin", "registrants", workshop?.id], queryFn: () => call("get", `/admin/requests?type=${workshop?.program === "declic" ? "declic" : "registration"}&workshop_id=${workshop.id}`) });
  return (
    <Dialog open={!!workshop} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto" data-testid="registrants-dialog">
        <DialogHeader><DialogTitle>Inscrits : {workshop?.title_fr}</DialogTitle><DialogDescription>{data.length} inscription(s)</DialogDescription></DialogHeader>
        {data.length === 0 ? <p className="text-slate-500">Aucun inscrit pour le moment.</p> : (
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500"><tr><th className="py-2">Nom</th><th>Contact</th><th>Date choisie</th><th>Statut</th></tr></thead>
            <tbody>{data.map((r) => (
              <tr key={r.id} className="border-t border-slate-100"><td className="py-2 font-semibold">{r.name}</td><td>{r.email}<br /><span className="text-slate-400">{r.phone}</span></td><td>{r.session_starts_at ? fmt(r.session_starts_at) : "Prochaines dates"}</td><td><StatusPill status={r.status} />{r.waitlisted && <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold" data-testid={`registrant-waitlist-${r.id}`}>Liste d'attente</span>}</td></tr>
            ))}</tbody>
          </table>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function ContentManager({ resource }) {
  const cfg = CONFIGS[resource];
  const call = useAdminApi();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [registrants, setRegistrants] = useState(null);
  const { data: items = [], isLoading } = useQuery({ queryKey: ["admin", resource], queryFn: () => call("get", `/admin/${resource}`) });
  const { data: workshops = [] } = useQuery({ enabled: resource === "sessions" || resource === "workshops", queryKey: ["admin", "workshops"], queryFn: () => call("get", "/admin/workshops") });
  const refresh = () => { qc.invalidateQueries({ queryKey: ["admin"] }); qc.invalidateQueries({ queryKey: ["workshops"] }); qc.invalidateQueries({ queryKey: ["events"] }); qc.invalidateQueries({ queryKey: ["jobs"] }); qc.invalidateQueries({ queryKey: ["documents"] }); };

  const save = useMutation({
    mutationFn: (doc) => {
      const body = Object.fromEntries(cfg.fields.map((f) => [f.key, doc[f.key] ?? (f.type === "switch" ? false : f.type === "number" ? 0 : "")]));
      return doc.id ? call("put", `/admin/${resource}/${doc.id}`, body) : call("post", `/admin/${resource}`, body);
    },
    onSuccess: () => { toast.success("Enregistré"); setEditing(null); refresh(); },
    onError: () => toast.error("Vérifiez les champs obligatoires"),
  });
  const remove = useMutation({
    mutationFn: (id) => call("delete", `/admin/${resource}/${id}`),
    onSuccess: () => { toast.success("Retiré du site"); setRemoving(null); refresh(); },
  });

  const sorted = resource === "sessions" ? [...items].sort((a, b) => b.starts_at.localeCompare(a.starts_at)) : [...items].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const wname = (id) => workshops.find((w) => w.id === id)?.title_fr || "—";
  const cols = (it) => (resource === "sessions" ? [wname(it.workshop_id), fmt(it.starts_at), it.location_fr, it.capacity ? `${it.seats_taken || 0} / ${it.capacity}` : "Illimité"] : cfg.cols(it));

  return (
    <div data-testid={`admin-${resource}`}>
      <AdminTitle title={cfg.title} text={cfg.text}>
        <button onClick={() => setEditing({ ...cfg.defaults })} data-testid={`${resource}-add-btn`} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1B2A4A] text-white text-sm font-bold"><Plus className="w-4 h-4" />Ajouter {cfg.singular}</button>
      </AdminTitle>
      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-slate-500 border-b border-slate-100"><tr>{cfg.heads.map((h) => <th key={h} className="p-4 font-semibold">{h}</th>)}<th className="p-4 font-semibold">Site</th><th className="p-4" /></tr></thead>
          <tbody>
            {sorted.map((it) => (
              <tr key={it.id} className="border-b border-slate-50" data-testid={`${resource}-row-${it.id}`}>
                {cols(it).map((c, i) => <td key={i} className={`p-4 ${i === 0 ? "font-semibold text-[#1B2A4A]" : "text-slate-600 max-w-sm truncate"}`}>{c}</td>)}
                <td className="p-4"><span className={`text-xs font-bold px-2 py-0.5 rounded-full ${it.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{it.active ? "Visible" : "Masqué"}</span></td>
                <td className="p-4 whitespace-nowrap text-right">
                  {resource === "workshops" && <button onClick={() => setRegistrants(it)} className="p-2 rounded-lg hover:bg-slate-100" title="Inscrits" data-testid={`workshops-registrants-${it.id}`}><Users className="w-4 h-4" /></button>}
                  <button onClick={() => setEditing(it)} className="p-2 rounded-lg hover:bg-slate-100" title="Modifier" data-testid={`${resource}-edit-${it.id}`}><Pencil className="w-4 h-4" /></button>
                  <button onClick={() => setRemoving(it)} className="p-2 rounded-lg hover:bg-rose-50 text-rose-600" title="Retirer" data-testid={`${resource}-delete-${it.id}`}><Trash2 className="w-4 h-4" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!isLoading && items.length === 0 && <p className="p-8 text-center text-slate-500" data-testid={`${resource}-empty`}>Rien pour le moment. Les sections vides ne s'affichent pas sur le site.</p>}
      </div>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" data-testid={`${resource}-form-dialog`}>
          <DialogHeader><DialogTitle>{editing?.id ? "Modifier" : "Ajouter"} {cfg.singular}</DialogTitle><DialogDescription>Remplissez les deux langues pour un affichage complet.</DialogDescription></DialogHeader>
          {editing && (
            <form onSubmit={(e) => { e.preventDefault(); save.mutate(editing); }} className="grid gap-4 sm:grid-cols-2">
              {cfg.fields.map((f) => (
                <label key={f.key} className={`block ${f.type === "textarea" ? "" : ""} ${["workshop", "switch"].includes(f.type) || (f.type !== "textarea" && !/_(fr|en)$/.test(f.key)) ? "sm:col-span-2" : ""}`}>
                  <span className="block text-sm font-semibold text-[#1B2A4A] mb-1">{f.label}</span>
                  <FieldInput f={f} workshops={workshops} value={f.type === "datetime-local" ? (editing[f.key] || "").slice(0, 16) : editing[f.key]} onChange={(v) => setEditing((d) => ({ ...d, [f.key]: v }))} />
                </label>
              ))}
              <div className="sm:col-span-2 flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setEditing(null)} className="px-5 py-2.5 rounded-full border text-sm font-bold">Annuler</button>
                <button type="submit" disabled={save.isPending} data-testid={`${resource}-save-btn`} className="px-6 py-2.5 rounded-full bg-[#1B2A4A] text-white text-sm font-bold disabled:opacity-60">Enregistrer</button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Retirer « {removing?.title_fr || fmt(removing?.starts_at)} » ?</AlertDialogTitle>
            <AlertDialogDescription>L'élément ne sera plus affiché sur le site ni dans cette liste. Les inscriptions déjà reçues sont conservées.{resource === "workshops" && " Ses dates seront aussi retirées."}</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Annuler</AlertDialogCancel><AlertDialogAction onClick={() => remove.mutate(removing.id)} data-testid={`${resource}-confirm-delete`} className="bg-rose-600 hover:bg-rose-700">Retirer</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Registrants workshop={registrants} onClose={() => setRegistrants(null)} />
    </div>
  );
}
