import { useState } from "react";
import { Link, useParams, useOutletContext } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Lock, Pencil, Share2, X, ShieldAlert, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../../components/ui/dialog";
import { useAdminApi, fmt } from "./adminKit";
import { LEVELS, SERVICE_LABELS, useDossierAction, field, primaryBtn, ghostBtn, Card } from "./dossierKit";
import { Consents, Assignments, Referrals, Tasks, useMembers } from "./DossierSide";

function ShareDialog({ d, note, onClose }) {
  const act = useDossierAction(d.id);
  const { me } = useOutletContext();
  const members = useMembers().filter((m) => m.user_id !== me.user_id && m.services.length > 0);
  const [f, setF] = useState({ member_id: "", reason: "", consent_confirmed: false });
  const allowed = d.consents.info_sharing;
  return (
    <Dialog open={!!note} onOpenChange={(o) => !o && onClose()}>
      <DialogContent data-testid="share-dialog">
        <DialogHeader><DialogTitle>Partager cette note</DialogTitle><DialogDescription>Partage ciblé avec un professionnel autorisé. Seule cette note sera visible pour lui.</DialogDescription></DialogHeader>
        {!allowed ? <p className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900" data-testid="share-no-consent">Aucun consentement au partage n'est enregistré dans ce dossier. Le SIAS ou la direction doit d'abord l'enregistrer.</p> : (
          <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); act.mutate({ method: "post", url: `/centrale/notes/${note.id}/share`, body: f, ok: "Note partagée", after: onClose }); }}>
            <select className={field} required value={f.member_id} onChange={(e) => setF({ ...f, member_id: e.target.value })} data-testid="share-member-select">
              <option value="">Choisir un professionnel</option>
              {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.name} {m.services.length ? `(${m.services.map((s) => SERVICE_LABELS[s]).join(", ")})` : ""}</option>)}
            </select>
            <input className={field} required minLength={3} placeholder="Motif du partage" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} data-testid="share-reason-input" />
            <label className="flex items-start gap-3 text-sm"><input type="checkbox" required checked={f.consent_confirmed} onChange={() => setF({ ...f, consent_confirmed: !f.consent_confirmed })} className="mt-0.5 w-4 h-4" data-testid="share-consent-checkbox" />Je confirme que la personne a consenti à ce partage précis.</label>
            <button className={primaryBtn} disabled={act.isPending} data-testid="share-submit-btn">Partager</button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Note({ n, d, mine, onShare }) {
  const act = useDossierAction(d.id);
  const members = useMembers();
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(n.body);
  const L = LEVELS[n.level];
  return (
    <li className="py-4" data-testid={`note-${n.id}`}>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-bold ${L.cls}`}>{n.level !== "administrative" && <Lock className="w-3 h-3" />}{L.label}</span>
        <span className="px-2 py-0.5 rounded-full bg-slate-100 font-bold">{SERVICE_LABELS[n.service]}</span>
        <span className="text-slate-500">{n.author_name} · {fmt(n.created_at)}{n.updated_at && " · modifiée"}</span>
        {mine && !editing && (
          <span className="ml-auto flex gap-1">
            <button onClick={() => setEditing(true)} className="p-1.5 rounded-lg hover:bg-slate-100" title="Modifier" data-testid={`note-edit-${n.id}`}><Pencil className="w-3.5 h-3.5" /></button>
            <button onClick={() => onShare(n)} className="p-1.5 rounded-lg hover:bg-slate-100" title="Partager" data-testid={`note-share-${n.id}`}><Share2 className="w-3.5 h-3.5" /></button>
          </span>
        )}
      </div>
      {editing ? (
        <div className="mt-2 grid gap-2">
          <textarea rows={4} className={field} value={body} onChange={(e) => setBody(e.target.value)} data-testid={`note-edit-input-${n.id}`} />
          <div className="flex gap-2"><button className={primaryBtn} onClick={() => act.mutate({ method: "patch", url: `/centrale/notes/${n.id}`, body: { body }, ok: "Note modifiée", after: () => setEditing(false) })} data-testid={`note-save-${n.id}`}>Enregistrer</button><button className={ghostBtn} onClick={() => setEditing(false)}>Annuler</button></div>
        </div>
      ) : <p className="mt-2 whitespace-pre-line text-slate-700">{n.body}</p>}
      {mine && n.shared_with?.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2 text-xs">
          <span className="text-slate-500">Partagée avec :</span>
          {n.shared_with.map((id) => (
            <span key={id} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-50 text-violet-800">{members.find((m) => m.user_id === id)?.name || "Membre"}
              <button onClick={() => act.mutate({ method: "delete", url: `/centrale/notes/${n.id}/share/${id}`, ok: "Partage retiré" })} title="Retirer le partage" data-testid={`note-unshare-${n.id}-${id}`}><X className="w-3 h-3" /></button></span>
          ))}
        </div>
      )}
    </li>
  );
}

function Notes({ d }) {
  const { me } = useOutletContext();
  const act = useDossierAction(d.id);
  const [f, setF] = useState({ service: d.my_services[0] || "", level: "professionnelle", body: "" });
  const [share, setShare] = useState(null);
  return (
    <Card title="Notes d'intervention" testid="dossier-notes">
      {d.my_services.length > 0 ? (
        <form className="grid gap-2 pb-4 border-b border-slate-100" onSubmit={(e) => { e.preventDefault(); act.mutate({ method: "post", url: `/centrale/dossiers/${d.id}/notes`, body: f, ok: "Note ajoutée", after: () => setF({ ...f, body: "" }) }); }}>
          <div className="grid sm:grid-cols-2 gap-2">
            <select className={field} value={f.service} onChange={(e) => setF({ ...f, service: e.target.value })} data-testid="note-service-select">
              {d.my_services.map((s) => <option key={s} value={s}>{SERVICE_LABELS[s]}</option>)}
            </select>
            <select className={field} value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })} data-testid="note-level-select">
              {Object.entries(LEVELS).map(([k, l]) => <option key={k} value={k}>{l.label}</option>)}
            </select>
          </div>
          <p className="text-xs text-slate-500">{LEVELS[f.level].hint}</p>
          <textarea rows={4} required className={field} placeholder="Rédiger une note d'intervention…" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} data-testid="note-body-input" />
          <button className={`${primaryBtn} justify-self-end`} disabled={act.isPending} data-testid="note-submit-btn">Ajouter la note</button>
        </form>
      ) : <p className="pb-4 border-b border-slate-100 text-sm text-slate-500">Vous pouvez rédiger des notes seulement pour un service auquel vous êtes attribué sur ce dossier.</p>}
      <ul className="divide-y divide-slate-100">
        {d.notes.map((n) => <Note key={n.id} n={n} d={d} mine={n.author_id === me.user_id} onShare={setShare} />)}
      </ul>
      {d.notes.length === 0 && <p className="py-4 text-sm text-slate-500">Aucune note visible.</p>}
      {d.hidden_notes > 0 && <p className="mt-2 flex items-center gap-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-600" data-testid="notes-hidden-count"><ShieldAlert className="w-4 h-4" />{d.hidden_notes} note(s) d'autres services restent confidentielles et ne vous sont pas visibles.</p>}
      <ShareDialog d={d} note={share} onClose={() => setShare(null)} />
    </Card>
  );
}

function EditDossier({ d, open, onOpenChange }) {
  const act = useDossierAction(d.id);
  const [f, setF] = useState({ name: d.name, email: d.email || "", phone: d.phone || "", summary: d.summary || "", status: d.status });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="edit-dossier-dialog">
        <DialogHeader><DialogTitle>Modifier le dossier {d.code}</DialogTitle><DialogDescription>Renseignements administratifs uniquement.</DialogDescription></DialogHeader>
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); act.mutate({ method: "patch", url: `/centrale/dossiers/${d.id}`, body: { ...f, email: f.email || null }, ok: "Dossier mis à jour", after: () => onOpenChange(false) }); }}>
          <input className={field} required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} data-testid="edit-dossier-name" />
          <div className="grid grid-cols-2 gap-3">
            <input className={field} type="email" placeholder="Courriel" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
            <input className={field} placeholder="Téléphone" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          </div>
          <textarea rows={3} className={field} placeholder="Résumé administratif" value={f.summary} onChange={(e) => setF({ ...f, summary: e.target.value })} />
          <select className={field} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} data-testid="edit-dossier-status"><option value="actif">Actif</option><option value="ferme">Fermé</option></select>
          <button className={primaryBtn} data-testid="edit-dossier-save">Enregistrer</button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function DossierDetail() {
  const { id } = useParams();
  const call = useAdminApi();
  const [edit, setEdit] = useState(false);
  const { data: d, isLoading, isError } = useQuery({ queryKey: ["admin", "dossier", id], queryFn: () => call("get", `/centrale/dossiers/${id}`), retry: false });
  if (isLoading) return <Loader2 className="w-6 h-6 animate-spin" />;
  if (isError) return <div className="rounded-2xl bg-white border p-8 text-center" data-testid="dossier-not-found"><Lock className="w-8 h-8 mx-auto text-slate-400" /><p className="mt-3 text-slate-600">Ce dossier n'existe pas ou ne vous est pas attribué.</p><Link to="/admin/dossiers" className="mt-4 inline-block font-bold underline">Retour aux dossiers</Link></div>;
  return (
    <div data-testid="dossier-detail">
      <Link to="/admin/dossiers" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-[#1B2A4A]"><ArrowLeft className="w-4 h-4" />Dossiers</Link>
      <div className="mt-3 mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-[#B7791F]">{d.code} · {d.status === "ferme" ? "Fermé" : "Actif"}</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1B2A4A]" data-testid="dossier-name">{d.name}</h1>
          <p className="text-slate-600">{[d.email, d.phone].filter(Boolean).join(" · ")}</p>
          {d.summary && <p className="mt-2 max-w-2xl text-slate-700">{d.summary}</p>}
        </div>
        {d.permissions.edit && <button className={ghostBtn} onClick={() => setEdit(true)} data-testid="dossier-edit-btn"><Pencil className="w-4 h-4" />Modifier</button>}
      </div>
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7"><Notes d={d} /></div>
        <div className="xl:col-span-5 grid gap-6 content-start">
          <Assignments d={d} />
          <Consents key={d.consents.recorded_at} d={d} />
          <Tasks d={d} />
          <Referrals d={d} />
        </div>
      </div>
      {edit && <EditDossier d={d} open={edit} onOpenChange={setEdit} />}
    </div>
  );
}
