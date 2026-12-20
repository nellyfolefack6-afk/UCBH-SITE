import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Mail, Phone, FolderPlus, FolderOpen } from "lucide-react";
import { Link, useOutletContext } from "react-router-dom";
import { NewDossierDialog } from "./Dossiers";
import { useSchoolCreate } from "./Schools";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "../../components/ui/sheet";
import { useAdminApi, AdminTitle, StatusPill, STATUS, fmt, serviceName } from "./adminKit";

const TYPES = [
  { id: "appointment", label: "Rendez-vous" },
  { id: "registration", label: "Inscriptions" },
  { id: "volunteer", label: "Bénévoles" },
  { id: "partner", label: "Partenaires" },
  { id: "declic", label: "DÉCLIC" },
  { id: "jeex", label: "JEEX" },
  { id: "relais", label: "RELAIS" },
];
const RELAIS_KINDS = { relais: "Relais pour un élève", ecole_partenaire: "Devenir école partenaire", contact: "Communiquer avec l'équipe" };
const SITUATIONS = { scolarise: "Scolarisé", descolarise: "Déscolarisé", en_emploi: "En emploi", reorientation: "En réorientation" };
const LANGS = { fr: "Français", en: "Anglais", es: "Espagnol", ar: "Arabe" };

function Detail({ req, onClose }) {
  const call = useAdminApi();
  const qc = useQueryClient();
  const [status, setStatus] = useState(req?.status);
  const [note, setNote] = useState(req?.note || "");
  const [openDossier, setOpenDossier] = useState(false);
  const { me } = useOutletContext();
  const canOpen = me.role === "admin" || me.services?.includes("sias");
  const addSchool = useSchoolCreate();
  useEffect(() => { setStatus(req?.status); setNote(req?.note || ""); }, [req]);
  const save = useMutation({
    mutationFn: () => call("patch", `/admin/requests/${req.id}`, { status, note }),
    onSuccess: () => { toast.success("Demande mise à jour"); qc.invalidateQueries({ queryKey: ["admin"] }); onClose(); },
    onError: () => toast.error("Échec de l'enregistrement"),
  });
  if (!req) return null;
  const rows = [["Courriel", req.email], ["Téléphone", req.phone], ["Organisme", req.organization], ["Service", req.service && serviceName(req.service)],
    ["Atelier", req.workshop_title_fr], ["Date choisie", req.session_starts_at ? fmt(req.session_starts_at) : req.type === "registration" ? "Prochaines dates" : ""],
    ["Langue préférée", LANGS[req.language]], ["Enfant", req.child_name], ["Année / âge", req.grade], ["Situation", SITUATIONS[req.situation]],
    ["Fonction", req.role], ["Objet RELAIS", RELAIS_KINDS[req.relais_kind]],
    ["Consentement confirmé", req.type === "relais" ? (req.consent_confirmed ? "Oui" : "Non") : ""], ["Renseignements sur l'élève", req.student_info], ["Disponibilités", req.availability], ["Reçue le", fmt(req.created_at)]];
  return (
    <>
      <SheetHeader><SheetTitle className="text-[#1B2A4A]">{req.name}</SheetTitle><SheetDescription>{TYPES.find((t) => t.id === req.type)?.label}</SheetDescription></SheetHeader>
      <dl className="mt-6 space-y-3 text-sm">
        {rows.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="text-slate-500">{k}</dt><dd className="font-medium text-[#1B2A4A] break-words">{v}</dd></div>)}
        {req.message && <div><dt className="text-slate-500">Message</dt><dd className="mt-1 whitespace-pre-line rounded-xl bg-slate-50 p-3 text-slate-700">{req.message}</dd></div>}
      </dl>
      <div className="mt-4 flex gap-2">
        <a href={`mailto:${req.email}`} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-semibold" data-testid="request-email-link"><Mail className="w-4 h-4" />Écrire</a>
        {req.phone && <a href={`tel:${req.phone}`} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-semibold"><Phone className="w-4 h-4" />Appeler</a>}
        {req.dossier_id ? <Link to={`/admin/dossiers/${req.dossier_id}`} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#FDF6E7] text-[#8A5A12] text-sm font-semibold" data-testid="request-view-dossier"><FolderOpen className="w-4 h-4" />Voir le dossier</Link>
          : canOpen && <button onClick={() => setOpenDossier(true)} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#B7791F] text-white text-sm font-semibold" data-testid="request-open-dossier"><FolderPlus className="w-4 h-4" />Ouvrir un dossier</button>}
      </div>
      {req.waitlisted && (
        <div className="mt-3 rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm flex items-center justify-between gap-3" data-testid="request-waitlist-box">
          <span className="font-semibold text-amber-900">Sur la liste d'attente (séance complète)</span>
          <button onClick={() => { call("patch", `/admin/requests/${req.id}`, { waitlisted: false }).then((d) => { if (d?.over_capacity) toast.warning("Place confirmée, mais la séance dépasse maintenant sa capacité"); else toast.success("Place confirmée, courriel envoyé à la personne"); qc.invalidateQueries({ queryKey: ["admin"] }); onClose(); }); }} className="px-3 py-1.5 rounded-full bg-[#1B2A4A] text-white text-xs font-bold" data-testid="request-confirm-seat">Confirmer une place</button>
        </div>
      )}
      {canOpen && req.type === "relais" && (
        <button onClick={() => addSchool.mutate({ name: req.organization, contact_name: req.name, contact_role: req.role || "", email: req.email, phone: req.phone || "", status: req.relais_kind === "ecole_partenaire" ? "prospect" : "partenaire", source_request_id: req.id })}
          className="mt-2 inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-orange-200 text-[#C2410C] text-sm font-semibold" data-testid="request-add-school">Suivre cette école (RELAIS)</button>
      )}
      {openDossier && <NewDossierDialog open={openDossier} onOpenChange={setOpenDossier} initial={req.type === "relais"
        ? { name: "", email: "", phone: "", language: req.language || "", summary: `RELAIS · ${req.organization} (référé par ${req.name}${req.role ? `, ${req.role}` : ""})${req.student_info ? `\n${req.student_info}` : ""}`, source_request_id: req.id }
        : { name: req.name, email: req.email, phone: req.phone || "", language: req.language || "", summary: req.message || "", source_request_id: req.id }} />}
      <div className="mt-8 space-y-4">
        <div>
          <p className="text-sm font-semibold text-[#1B2A4A] mb-2">Statut</p>
          <div className="flex gap-2">
            {Object.entries(STATUS).map(([k, s]) => (
              <button key={k} onClick={() => setStatus(k)} data-testid={`request-status-${k}`}
                className={`px-3 py-1.5 rounded-full border text-sm font-bold transition-colors ${status === k ? "bg-[#1B2A4A] text-white border-[#1B2A4A]" : "bg-white text-slate-600"}`}>{s.label}</button>
            ))}
          </div>
        </div>
        <label className="block">
          <span className="text-sm font-semibold text-[#1B2A4A]">Note interne</span>
          <textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} data-testid="request-note-input"
            className="mt-2 w-full rounded-xl border border-slate-300 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2A4A]/30" placeholder="Visible uniquement par l'équipe" />
        </label>
        {req.updated_by && <p className="text-xs text-slate-400">Dernière mise à jour par {req.updated_by} le {fmt(req.updated_at)}</p>}
        <button onClick={() => save.mutate()} disabled={save.isPending} data-testid="request-save-btn" className="w-full px-5 py-3 rounded-full bg-[#1B2A4A] text-white font-bold disabled:opacity-60">Enregistrer</button>
      </div>
    </>
  );
}

export default function Requests() {
  const call = useAdminApi();
  const [params, setParams] = useSearchParams();
  const type = params.get("type") || "appointment";
  const status = params.get("status") || "";
  const [selected, setSelected] = useState(null);
  const { data = [], isLoading } = useQuery({
    queryKey: ["admin", "requests", type, status],
    queryFn: () => call("get", `/admin/requests?type=${type}${status ? `&status=${status}` : ""}`),
  });
  const { me } = useOutletContext();
  const allTypes = me.role === "admin" || me.services?.includes("sias");
  const tabs = allTypes ? TYPES : TYPES.filter((t) => t.id === "appointment");
  const setParam = (k, v) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); setParams(p); };

  return (
    <div data-testid="admin-requests">
      <AdminTitle title="Demandes" text="Cliquez sur une demande pour changer son statut ou ajouter une note." />
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setParam("type", t.id)} data-testid={`requests-tab-${t.id}`}
            className={`px-4 py-2 rounded-full text-sm font-bold border ${type === t.id ? "bg-[#1B2A4A] text-white border-[#1B2A4A]" : "bg-white text-slate-600"}`}>{t.label}</button>
        ))}
        <select value={status} onChange={(e) => setParam("status", e.target.value)} data-testid="requests-status-filter" className="ml-auto rounded-full border border-slate-300 bg-white px-4 py-2 text-sm">
          <option value="">Tous les statuts</option>
          {Object.entries(STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
        </select>
      </div>
      <div className="mt-6 rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-slate-500 border-b border-slate-100">
            <tr><th className="p-4 font-semibold">Reçue le</th><th className="p-4 font-semibold">Nom</th><th className="p-4 font-semibold">Contact</th><th className="p-4 font-semibold">{type === "registration" ? "Atelier" : "Détail"}</th><th className="p-4 font-semibold">Statut</th></tr>
          </thead>
          <tbody>
            {data.map((r) => (
              <tr key={r.id} onClick={() => setSelected(r)} data-testid={`request-row-${r.id}`} className="border-b border-slate-50 hover:bg-[#FAF9F5] cursor-pointer">
                <td className="p-4 whitespace-nowrap text-slate-500">{fmt(r.created_at)}</td>
                <td className="p-4 font-semibold text-[#1B2A4A]">{r.name}</td>
                <td className="p-4 text-slate-600">{r.email}<br /><span className="text-slate-400">{r.phone}</span></td>
                <td className="p-4 text-slate-600 max-w-xs truncate">{r.workshop_title_fr || r.organization || (r.service && serviceName(r.service)) || r.message}</td>
                <td className="p-4"><StatusPill status={r.status} />{r.note && <span className="ml-2 text-xs text-slate-400">note</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!isLoading && data.length === 0 && <p className="p-8 text-center text-slate-500" data-testid="requests-empty">Aucune demande pour ce filtre.</p>}
      </div>
      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto" data-testid="request-detail"><Detail req={selected} onClose={() => setSelected(null)} /></SheetContent>
      </Sheet>
    </div>
  );
}
