import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Lock, School } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../../components/ui/dialog";
import { useAdminApi, AdminTitle } from "./adminKit";
import { field, primaryBtn } from "./dossierKit";

export const SCHOOL_STATUS = { prospect: "À contacter", partenaire: "École partenaire", inactif: "Inactive" };
const EMPTY = { name: "", contact_name: "", contact_role: "", email: "", phone: "", status: "prospect", agreement_date: "", notes: "" };

export function useSchoolCreate(after) {
  const call = useAdminApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => call("post", "/centrale/schools", body),
    onSuccess: () => { toast.success("École ajoutée au suivi RELAIS"); qc.invalidateQueries({ queryKey: ["admin", "schools"] }); after?.(); },
    onError: (e) => toast.error(e?.response?.status === 409 ? "Cette école est déjà suivie" : "Action refusée"),
  });
}

function SchoolDialog({ school, open, onOpenChange }) {
  const call = useAdminApi();
  const qc = useQueryClient();
  const [f, setF] = useState(school || EMPTY);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const create = useSchoolCreate(() => onOpenChange(false));
  const save = useMutation({
    mutationFn: () => { const { name, id, requests, open_requests, created_at, created_by, updated_at, source_request_id, ...rest } = f; return call("patch", `/centrale/schools/${school.id}`, rest); },
    onSuccess: () => { toast.success("École mise à jour"); qc.invalidateQueries({ queryKey: ["admin", "schools"] }); onOpenChange(false); },
    onError: () => toast.error("Action refusée"),
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="school-dialog">
        <DialogHeader><DialogTitle>{school ? school.name : "Ajouter une école"}</DialogTitle><DialogDescription>Suivi de la collaboration RELAIS.</DialogDescription></DialogHeader>
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); school ? save.mutate() : create.mutate(f); }}>
          {!school && <input className={field} required minLength={2} placeholder="Nom de l'établissement" value={f.name} onChange={set("name")} data-testid="school-name-input" />}
          <div className="grid grid-cols-2 gap-3">
            <input className={field} placeholder="Personne-ressource" value={f.contact_name} onChange={set("contact_name")} data-testid="school-contact-input" />
            <input className={field} placeholder="Fonction" value={f.contact_role} onChange={set("contact_role")} />
            <input className={field} placeholder="Courriel" value={f.email} onChange={set("email")} data-testid="school-email-input" />
            <input className={field} placeholder="Téléphone" value={f.phone} onChange={set("phone")} />
            <select className={field} value={f.status} onChange={set("status")} data-testid="school-status-select">{Object.entries(SCHOOL_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            <label className="text-xs text-slate-500 -mt-4">Date de l'entente<input type="date" className={field} value={f.agreement_date} onChange={set("agreement_date")} /></label>
          </div>
          <textarea rows={3} className={field} placeholder="Notes de suivi (sans renseignement sur les élèves)" value={f.notes} onChange={set("notes")} data-testid="school-notes-input" />
          <button className={primaryBtn} disabled={create.isPending || save.isPending} data-testid="school-save-btn">Enregistrer</button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function Schools() {
  const call = useAdminApi();
  const { me } = useOutletContext();
  const allowed = me.role === "admin" || me.services?.includes("sias");
  const [dialog, setDialog] = useState(null);
  const { data = [], isLoading } = useQuery({ enabled: allowed, queryKey: ["admin", "schools"], queryFn: () => call("get", "/centrale/schools") });
  if (!allowed) return <div className="rounded-2xl bg-white border p-8 text-center" data-testid="schools-forbidden"><Lock className="w-8 h-8 mx-auto text-slate-400" /><p className="mt-3 text-slate-600">Réservé au SIAS et à la direction.</p></div>;
  return (
    <div data-testid="admin-schools">
      <AdminTitle title="Écoles partenaires (RELAIS)" text="Les établissements qui collaborent avec l'UCBH, et le nombre de demandes RELAIS reçues de chacun.">
        <button className={primaryBtn} onClick={() => setDialog("new")} data-testid="schools-new-btn"><Plus className="w-4 h-4" />Ajouter une école</button>
      </AdminTitle>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.map((s) => (
          <button key={s.id} onClick={() => setDialog(s)} className="text-left rounded-2xl bg-white border border-slate-200 p-5 hover:shadow-md transition-shadow duration-200" data-testid={`school-card-${s.id}`}>
            <div className="flex items-start justify-between gap-2"><School className="w-5 h-5 text-[#EA580C]" /><span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${s.status === "partenaire" ? "bg-emerald-50 text-emerald-800" : s.status === "inactif" ? "bg-slate-100 text-slate-500" : "bg-amber-50 text-amber-800"}`}>{SCHOOL_STATUS[s.status]}</span></div>
            <p className="mt-3 font-bold text-[#1B2A4A]">{s.name}</p>
            <p className="text-sm text-slate-600">{[s.contact_name, s.contact_role].filter(Boolean).join(", ") || "Personne-ressource à préciser"}</p>
            <p className="mt-3 text-sm"><span className="font-bold text-[#1B2A4A]">{s.requests}</span> demande(s) RELAIS · <span className="font-bold text-[#EA580C]">{s.open_requests}</span> à traiter</p>
            {s.agreement_date && <p className="text-xs text-slate-400">Entente depuis le {s.agreement_date}</p>}
          </button>
        ))}
      </div>
      {!isLoading && data.length === 0 && <p className="text-slate-500" data-testid="schools-empty">Aucune école suivie. Ajoutez-en une, ou depuis une demande RELAIS.</p>}
      <p className="mt-6 text-sm text-slate-500">Les demandes sont dans <Link to="/admin/demandes?type=relais" className="underline font-semibold">Demandes, onglet RELAIS</Link>.</p>
      {dialog && <SchoolDialog school={dialog === "new" ? null : dialog} open={!!dialog} onOpenChange={(o) => !o && setDialog(null)} />}
    </div>
  );
}
