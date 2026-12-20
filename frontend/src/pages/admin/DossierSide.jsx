import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, RefreshCw, X, Check } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../../components/ui/dialog";
import { useAdminApi } from "./adminKit";
import { SERVICE_LABELS, useDossierAction, field, primaryBtn, ghostBtn, Card } from "./dossierKit";

export function useMembers() {
  const call = useAdminApi();
  return useQuery({ queryKey: ["admin", "members"], queryFn: () => call("get", "/centrale/members") }).data || [];
}

export function Consents({ d }) {
  const act = useDossierAction(d.id);
  const [c, setC] = useState(d.consents);
  const editable = d.permissions.consent;
  const toggle = (k) => setC((x) => ({ ...x, [k]: !x[k] }));
  return (
    <Card title="Consentements" testid="dossier-consents">
      {[["data_collection", "Collecte et conservation des renseignements"], ["info_sharing", "Partage ciblé d'information entre intervenants autorisés"]].map(([k, label]) => (
        <label key={k} className="flex items-start gap-3 py-1.5 text-sm">
          <input type="checkbox" checked={!!c[k]} disabled={!editable} onChange={() => toggle(k)} className="mt-0.5 w-4 h-4 accent-[#1B2A4A]" data-testid={`consent-${k}`} />{label}
        </label>
      ))}
      <textarea rows={2} className={`${field} mt-2`} disabled={!editable} placeholder="Précisions (forme, limites, date de renouvellement…)" value={c.details || ""} onChange={(e) => setC((x) => ({ ...x, details: e.target.value }))} data-testid="consent-details" />
      {d.consents.recorded_at && <p className="mt-2 text-xs text-slate-400">Enregistré par {d.consents.recorded_by} le {d.consents.recorded_at.slice(0, 10)}</p>}
      {editable && <button className={`${primaryBtn} mt-3 w-full`} data-testid="consent-save-btn" onClick={() => act.mutate({ method: "put", url: `/centrale/dossiers/${d.id}/consents`, body: { data_collection: !!c.data_collection, info_sharing: !!c.info_sharing, details: c.details || "" }, ok: "Consentements enregistrés" })}>Enregistrer</button>}
    </Card>
  );
}

function Reassign({ d, a, onClose }) {
  const act = useDossierAction(d.id);
  const members = useMembers().filter((m) => m.services.includes(a?.service) && m.user_id !== a?.member_id);
  const [to, setTo] = useState("");
  const [transfer, setTransfer] = useState(true);
  return (
    <Dialog open={!!a} onOpenChange={(o) => !o && onClose()}>
      <DialogContent data-testid="reassign-dialog">
        <DialogHeader><DialogTitle>Réattribuer le dossier</DialogTitle><DialogDescription>{a && `${SERVICE_LABELS[a.service]} : ${a.member_name} → nouvelle personne`}</DialogDescription></DialogHeader>
        <select className={field} value={to} onChange={(e) => setTo(e.target.value)} data-testid="reassign-member-select">
          <option value="">Choisir un membre du service</option>
          {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}
        </select>
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={transfer} onChange={() => setTransfer(!transfer)} className="mt-0.5 w-4 h-4" data-testid="reassign-transfer-checkbox" />Transmettre aussi les notes hautement confidentielles de cette personne pour ce service (absence ou départ). L'opération est journalisée.</label>
        <button className={primaryBtn} disabled={!to || act.isPending} data-testid="reassign-confirm-btn"
          onClick={() => act.mutate({ method: "post", url: `/centrale/dossiers/${d.id}/reassign`, body: { service: a.service, from_member_id: a.member_id, to_member_id: to, transfer_confidential: transfer }, ok: "Dossier réattribué", after: onClose })}>Réattribuer</button>
      </DialogContent>
    </Dialog>
  );
}

export function Assignments({ d }) {
  const act = useDossierAction(d.id);
  const members = useMembers();
  const [service, setService] = useState("");
  const [member, setMember] = useState("");
  const [reassign, setReassign] = useState(null);
  const candidates = members.filter((m) => m.services.includes(service));
  return (
    <Card title="Intervenants attribués" testid="dossier-assignments">
      <ul className="space-y-2">
        {d.assignments.map((a) => (
          <li key={a.service + a.member_id} className="flex items-center gap-2 text-sm" data-testid={`assignment-${a.service}-${a.member_id}`}>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-xs font-bold">{SERVICE_LABELS[a.service]}</span>
            <span className="font-semibold text-[#1B2A4A]">{a.member_name || "Membre"}</span>
            {d.permissions.reassign && (
              <span className="ml-auto flex gap-1">
                <button title="Réattribuer" onClick={() => setReassign(a)} className="p-1.5 rounded-lg hover:bg-slate-100" data-testid={`assignment-reassign-${a.member_id}`}><RefreshCw className="w-4 h-4" /></button>
                <button title="Retirer" onClick={() => act.mutate({ method: "delete", url: `/centrale/dossiers/${d.id}/assignments?service=${a.service}&member_id=${a.member_id}`, ok: "Attribution retirée" })} className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600"><X className="w-4 h-4" /></button>
              </span>
            )}
          </li>
        ))}
        {!d.assignments.length && <li className="text-sm text-slate-500">Personne n'est encore attribué.</li>}
      </ul>
      {d.permissions.orient && (
        <div className="mt-4 pt-4 border-t border-slate-100 grid gap-2">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Orienter vers un service</p>
          <select className={field} value={service} onChange={(e) => { setService(e.target.value); setMember(""); }} data-testid="orient-service-select">
            <option value="">Service</option>
            {Object.entries(SERVICE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <select className={field} value={member} onChange={(e) => setMember(e.target.value)} disabled={!service} data-testid="orient-member-select">
            <option value="">{service && !candidates.length ? "Aucun membre rattaché à ce service" : "Intervenant"}</option>
            {candidates.map((m) => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}
          </select>
          <button className={primaryBtn} disabled={!member || act.isPending} data-testid="orient-submit-btn"
            onClick={() => act.mutate({ method: "post", url: `/centrale/dossiers/${d.id}/assignments`, body: { service, member_id: member }, ok: "Orientation enregistrée", after: () => { setService(""); setMember(""); } })}><Plus className="w-4 h-4" />Attribuer</button>
        </div>
      )}
      <Reassign d={d} a={reassign} onClose={() => setReassign(null)} />
    </Card>
  );
}

const REF_STATUS = { envoyee: "Envoyée", en_attente: "En attente", acceptee: "Acceptée", terminee: "Terminée", sans_suite: "Sans suite" };

export function Referrals({ d }) {
  const act = useDossierAction(d.id);
  const [f, setF] = useState({ partner: "", reason: "", follow_up_at: "" });
  return (
    <Card title="Références externes" testid="dossier-referrals">
      <ul className="space-y-3">
        {d.referrals.map((r) => (
          <li key={r.id} className="text-sm">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[#1B2A4A]">{r.partner}</span>
              <select value={r.status} disabled={!d.permissions.referral} className="ml-auto rounded-lg border border-slate-300 px-2 py-1 text-xs" data-testid={`referral-status-${r.id}`}
                onChange={(e) => act.mutate({ method: "patch", url: `/centrale/dossiers/${d.id}/referrals/${r.id}`, body: { status: e.target.value }, ok: "Suivi mis à jour" })}>
                {Object.entries(REF_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </div>
            {r.reason && <p className="text-slate-600">{r.reason}</p>}
            {r.follow_up_at && <p className="text-xs text-slate-400">Relance prévue le {r.follow_up_at}</p>}
          </li>
        ))}
        {!d.referrals.length && <li className="text-sm text-slate-500">Aucune référence.</li>}
      </ul>
      {d.permissions.referral && (
        <form className="mt-4 pt-4 border-t border-slate-100 grid gap-2" onSubmit={(e) => { e.preventDefault(); act.mutate({ method: "post", url: `/centrale/dossiers/${d.id}/referrals`, body: f, ok: "Référence ajoutée", after: () => setF({ partner: "", reason: "", follow_up_at: "" }) }); }}>
          <input className={field} required minLength={2} placeholder="Partenaire (ex. Centre de santé communautaire)" value={f.partner} onChange={(e) => setF({ ...f, partner: e.target.value })} data-testid="referral-partner-input" />
          <input className={field} placeholder="Motif" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} data-testid="referral-reason-input" />
          <label className="text-xs text-slate-500">Date de relance<input type="date" className={field} value={f.follow_up_at} onChange={(e) => setF({ ...f, follow_up_at: e.target.value })} data-testid="referral-followup-input" /></label>
          <button className={ghostBtn} data-testid="referral-add-btn"><Plus className="w-4 h-4" />Ajouter une référence</button>
        </form>
      )}
    </Card>
  );
}

export function Tasks({ d }) {
  const act = useDossierAction(d.id);
  const [f, setF] = useState({ title: "", due: "", assignee_id: "" });
  const people = [...new Map(d.assignments.map((a) => [a.member_id, a.member_name])).entries()];
  return (
    <Card title="Tâches et rappels" testid="dossier-tasks">
      <ul className="space-y-2">
        {d.tasks.map((t) => (
          <li key={t.id} className="flex items-start gap-3 text-sm">
            <button disabled={!d.permissions.task} onClick={() => act.mutate({ method: "patch", url: `/centrale/dossiers/${d.id}/tasks/${t.id}`, body: { done: !t.done } })}
              className={`mt-0.5 w-5 h-5 rounded-md border grid place-items-center ${t.done ? "bg-emerald-600 border-emerald-600 text-white" : "border-slate-300"}`} data-testid={`task-toggle-${t.id}`}>{t.done && <Check className="w-3.5 h-3.5" />}</button>
            <span className={t.done ? "line-through text-slate-400" : "text-[#1B2A4A]"}>{t.title}<span className="block text-xs text-slate-400">{t.due || "Sans échéance"} · {people.find(([id]) => id === t.assignee_id)?.[1] || "Moi"}</span></span>
          </li>
        ))}
        {!d.tasks.length && <li className="text-sm text-slate-500">Aucune tâche.</li>}
      </ul>
      {d.permissions.task && (
        <form className="mt-4 pt-4 border-t border-slate-100 grid gap-2" onSubmit={(e) => { e.preventDefault(); act.mutate({ method: "post", url: `/centrale/dossiers/${d.id}/tasks`, body: f, ok: "Tâche ajoutée", after: () => setF({ title: "", due: "", assignee_id: "" }) }); }}>
          <input className={field} required minLength={2} placeholder="Ex. Rappeler pour les documents" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} data-testid="task-title-input" />
          <div className="grid grid-cols-2 gap-2">
            <input type="date" className={field} value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} data-testid="task-due-input" />
            <select className={field} value={f.assignee_id} onChange={(e) => setF({ ...f, assignee_id: e.target.value })} data-testid="task-assignee-select">
              <option value="">Moi</option>
              {people.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </div>
          <button className={ghostBtn} data-testid="task-add-btn"><Plus className="w-4 h-4" />Ajouter</button>
        </form>
      )}
    </Card>
  );
}
