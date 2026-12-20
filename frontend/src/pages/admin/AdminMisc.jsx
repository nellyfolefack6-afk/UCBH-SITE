import { api } from "../../lib/api";
import { useAuth } from "@clerk/react";
import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { SERVICE_LABELS } from "./dossierKit";
import { toast } from "sonner";
import { CheckCircle2, AlertTriangle, Wrench } from "lucide-react";
import { useAdminApi, AdminTitle, fmt, money } from "./adminKit";
import { AUDIT } from "../../content/site";

export function Donations() {
  const call = useAdminApi();
  const { data = [], isLoading } = useQuery({ queryKey: ["admin", "donations"], queryFn: () => call("get", "/admin/donations") });
  const total = data.filter((d) => d.payment_status === "paid").reduce((s, d) => s + (d.amount_cents || 0), 0);
  return (
    <div data-testid="admin-donations">
      <AdminTitle title="Dons" text={`${data.length} ${data.length > 1 ? "dons" : "don"} · ${money(total)} au total`} />
      <p className="mb-6 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900">Compte de paiement d'essai : aucun argent réel n'est encaissé tant que le compte Stripe n'est pas activé.</p>
      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-slate-500 border-b border-slate-100"><tr><th className="p-4">Date</th><th className="p-4">Donateur</th><th className="p-4">Courriel</th><th className="p-4">Montant</th><th className="p-4">Statut</th></tr></thead>
          <tbody>{data.map((d) => (
            <tr key={d.session_id} className="border-b border-slate-50"><td className="p-4 text-slate-500">{fmt(d.created_at)}</td><td className="p-4 font-semibold">{d.donor_name || "—"}</td><td className="p-4">{d.donor_email}</td><td className="p-4 font-bold">{money(d.amount_cents)}</td><td className="p-4">{d.payment_status === "paid" ? "Payé" : "Remboursé"}</td></tr>
          ))}</tbody>
        </table>
        {!isLoading && data.length === 0 && <p className="p-8 text-center text-slate-500" data-testid="donations-empty">Aucun don reçu pour le moment.</p>}
      </div>
    </div>
  );
}

const ROLE_LABEL = { admin: "Direction", equipe: "Équipe", visiteur: "Sans accès" };
const ACTIONS = {
  dossier_view: "Consultation du dossier", dossier_denied: "Accès refusé", dossier_create: "Ouverture du dossier", dossier_edit: "Modification du dossier",
  consent_update: "Consentements", orientation: "Orientation", reassign: "Réattribution", unassign: "Retrait d'attribution",
  note_create: "Nouvelle note", note_edit: "Modification de note", note_share: "Partage de note", note_unshare: "Fin de partage",
  shared_view: "Consultation des partages", referral_create: "Nouvelle référence", referral_update: "Suivi de référence",
  backup_create: "Sauvegarde manuelle", backup_download: "Téléchargement d'une sauvegarde",
  hr_denied: "Accès refusé aux dossiers RH", hr_list: "Consultation des dossiers RH", hr_create: "Nouveau dossier RH", hr_view: "Consultation d'un dossier RH",
  hr_edit: "Modification d'un dossier RH", hr_entry: "Entrée RH", school_create: "Nouvelle école RELAIS", school_edit: "Suivi d'école RELAIS",
  complaint_denied: "Accès refusé au registre des plaintes", task_create: "Nouvelle tâche", task_update: "Tâche mise à jour", search: "Recherche", export: "Exportation",
  code_export: "Création du ZIP du code", code_download: "Téléchargement du ZIP du code", photo_upload: "Ajout de photo", photo_delete: "Retrait de photo", complaint_list: "Consultation du registre des plaintes",
  complaint_create: "Nouvelle plainte", complaint_view: "Consultation d'une plainte", complaint_edit: "Modification d'une plainte", complaint_entry: "Suivi de plainte",
  role_change: "Changement de rôle", access_change: "Rattachement aux services", suspend: "Suspension d'accès",
};

function ServicesPicker({ user, all, onSave }) {
  const [sel, setSel] = useState(user.services);
  const dirty = sel.join() !== user.services.join();
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {all.map((s) => (
        <button key={s} type="button" onClick={() => setSel((x) => (x.includes(s) ? x.filter((y) => y !== s) : [...x, s].sort()))} data-testid={`team-service-${user.user_id}-${s}`}
          className={`px-2.5 py-1 rounded-full border text-xs font-bold ${sel.includes(s) ? "bg-[#1B2A4A] text-white border-[#1B2A4A]" : "bg-white text-slate-500"}`}>{SERVICE_LABELS[s]}</button>
      ))}
      {dirty && <button onClick={() => onSave(sel)} className="ml-1 px-3 py-1 rounded-full bg-[#B7791F] text-white text-xs font-bold" data-testid={`team-services-save-${user.user_id}`}>Enregistrer</button>}
    </div>
  );
}

export function Team() {
  const { me } = useOutletContext();
  if (me.role !== "admin") return <p className="rounded-2xl bg-white border p-8 text-center text-slate-600" data-testid="team-forbidden">Page réservée à la direction.</p>;
  return <TeamInner />;
}

function TeamInner() {
  const call = useAdminApi();
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["admin", "users"], queryFn: () => call("get", "/users") });
  const done = (msg) => () => { toast.success(msg); qc.invalidateQueries({ queryKey: ["admin", "users"] }); qc.invalidateQueries({ queryKey: ["admin", "members"] }); };
  const fail = (e) => toast.error(e?.response?.status === 409 ? "Action impossible (dernier administrateur ou vous-même)" : "Action refusée");
  const setRole = useMutation({ mutationFn: ({ id, role }) => call("patch", `/users/${id}/role`, { role }), onSuccess: done("Rôle mis à jour"), onError: fail });
  const setAccess = useMutation({ mutationFn: ({ id, ...body }) => call("patch", `/users/${id}/access`, body), onSuccess: done("Accès mis à jour"), onError: fail });
  return (
    <div data-testid="admin-team">
      <AdminTitle title="Équipe et accès" text="Rattachez chaque personne à un ou plusieurs services. Le rattachement ne donne accès qu'aux dossiers qui lui sont attribués. Une suspension prend effet immédiatement." />
      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-slate-500 border-b border-slate-100"><tr><th className="p-4">Membre</th><th className="p-4">Rôle</th><th className="p-4">Services</th><th className="p-4">Accès</th></tr></thead>
          <tbody>{(data?.users || []).map((u) => (
            <tr key={u.user_id} className={`border-b border-slate-50 ${u.suspended ? "bg-rose-50/50" : ""}`} data-testid={`team-row-${u.user_id}`}>
              <td className="p-4"><p className="font-semibold">{u.name || u.email}</p>{u.name && u.name !== u.email && <p className="text-slate-500">{u.email}</p>}</td>
              <td className="p-4">
                <select value={u.role} onChange={(e) => setRole.mutate({ id: u.user_id, role: e.target.value })} data-testid={`team-role-${u.user_id}`} className="rounded-lg border border-slate-300 px-3 py-1.5">
                  {(data?.roles || []).map((r) => <option key={r} value={r}>{ROLE_LABEL[r] || r}</option>)}
                </select>
              </td>
              <td className="p-4 min-w-[320px]">{u.role === "visiteur" ? <span className="text-xs text-slate-400">Donnez d'abord le rôle Équipe</span> : <ServicesPicker key={u.services.join()} user={u} all={data.services} onSave={(services) => setAccess.mutate({ id: u.user_id, services })} />}</td>
              <td className="p-4">
                <button onClick={() => setAccess.mutate({ id: u.user_id, suspended: !u.suspended })} data-testid={`team-suspend-${u.user_id}`}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border ${u.suspended ? "bg-emerald-600 text-white border-emerald-600" : "border-rose-300 text-rose-700 hover:bg-rose-50"}`}>{u.suspended ? "Rétablir l'accès" : "Suspendre"}</button>
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <CodeExport />
      <p className="mt-4 text-sm text-slate-500">Pour ajouter une personne : elle crée son compte depuis le lien « Espace équipe » du site, puis vous lui donnez le rôle Équipe et ses services ici.</p>
    </div>
  );
}

function CodeExport() {
  const call = useAdminApi();
  const qc = useQueryClient();
  const { getToken } = useAuth();
  const { data = [] } = useQuery({ queryKey: ["admin", "code-exports"], queryFn: () => call("get", "/admin/code-export") });
  const create = useMutation({ mutationFn: () => call("post", "/admin/code-export"), onSuccess: () => { toast.success("ZIP prêt"); qc.invalidateQueries({ queryKey: ["admin", "code-exports"] }); }, onError: () => toast.error("Échec de la création du ZIP") });
  const download = async (e) => {
    const res = await api.get(`/admin/code-export/${e.id}`, { responseType: "blob", headers: { Authorization: `Bearer ${await getToken()}` } });
    const url = URL.createObjectURL(res.data);
    Object.assign(document.createElement("a"), { href: url, download: e.filename }).click();
    URL.revokeObjectURL(url);
  };
  return (
    <section className="mt-8 rounded-2xl bg-white border border-slate-200 p-5" data-testid="code-export">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-bold text-[#1B2A4A]">Code source du site (ZIP)</h2><p className="text-sm text-slate-500">Fichiers sources, images et instructions de déploiement. Aucune clé secrète ni donnée personnelle.</p></div>
        <button onClick={() => create.mutate()} disabled={create.isPending} className="px-4 py-2 rounded-full bg-[#1B2A4A] text-white text-sm font-bold disabled:opacity-50" data-testid="code-export-create-btn">{create.isPending ? "Préparation…" : "Générer un nouveau ZIP"}</button>
      </div>
      <ul className="mt-4 divide-y divide-slate-100 text-sm">
        {data.map((e) => (
          <li key={e.id} className="py-2 flex items-center gap-3"><span className="font-semibold">{e.filename}</span><span className="text-slate-400">{(e.size / 1048576).toFixed(1)} Mo · {fmt(e.created_at)}</span>
            <button onClick={() => download(e)} className="ml-auto font-bold underline" data-testid={`code-export-download-${e.id}`}>Télécharger</button></li>
        ))}
      </ul>
    </section>
  );
}

export function Journal() {
  const call = useAdminApi();
  const [actor, setActor] = useState("");
  const [q, setQ] = useState("");
  const { data = [] } = useQuery({ queryKey: ["admin", "journal", q], queryFn: () => call("get", `/centrale/journal?actor=${encodeURIComponent(q)}`) });
  return (
    <div data-testid="admin-journal">
      <AdminTitle title="Journal des accès" text="Consultations, modifications, partages, exportations et changements d'accès. Réservé à la direction.">
        <form onSubmit={(e) => { e.preventDefault(); setQ(actor); }}><input value={actor} onChange={(e) => setActor(e.target.value)} placeholder="Filtrer par courriel" className="rounded-full border border-slate-300 px-4 py-2 text-sm" data-testid="journal-actor-input" /></form>
      </AdminTitle>
      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-slate-500 border-b border-slate-100"><tr><th className="p-4">Date</th><th className="p-4">Personne</th><th className="p-4">Action</th><th className="p-4">Détail</th></tr></thead>
          <tbody>{data.map((l) => (
            <tr key={l.id} className={`border-b border-slate-50 ${l.allowed ? "" : "bg-rose-50"}`}>
              <td className="p-4 whitespace-nowrap text-slate-500">{fmt(l.at)}</td><td className="p-4">{l.actor_email}</td>
              <td className="p-4 font-semibold">{ACTIONS[l.action] || l.action}</td>
              <td className="p-4 text-slate-600">{l.dossier_id && <Link to={`/admin/dossiers/${l.dossier_id}`} className="underline mr-2">dossier</Link>}{l.detail}</td>
            </tr>
          ))}</tbody>
        </table>
        {data.length === 0 && <p className="p-8 text-center text-slate-500">Aucune entrée.</p>}
      </div>
    </div>
  );
}

export function Audit() {
  return (
    <div data-testid="admin-audit" className="max-w-4xl">
      <AdminTitle title="Audit du site ucbh-london.ca" text="Constat de l'ancien site et ce que le nouveau site corrige." />
      <section className="rounded-2xl bg-white border border-slate-200 p-6">
        <h2 className="font-bold text-[#1B2A4A]">Ce qui fonctionne bien</h2>
        <ul className="mt-4 space-y-3">{AUDIT.strengths.map((s) => <li key={s} className="flex gap-3 text-slate-700"><CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />{s}</li>)}</ul>
      </section>
      <section className="mt-6 rounded-2xl bg-white border border-slate-200 p-6">
        <h2 className="font-bold text-[#1B2A4A]">Problèmes constatés</h2>
        <ol className="mt-4 divide-y divide-slate-100">
          {AUDIT.issues.map((i, n) => (
            <li key={i.title} className="py-4 grid gap-2 sm:grid-cols-2" data-testid={`audit-issue-${n}`}>
              <div className="flex gap-3"><AlertTriangle className="w-5 h-5 shrink-0 text-amber-600" /><div><p className="font-semibold text-[#1B2A4A]">{n + 1}. {i.title}</p><p className="text-sm text-slate-600">{i.text}</p></div></div>
              <p className="flex gap-2 text-sm text-slate-700 sm:pl-4"><Wrench className="w-4 h-4 mt-0.5 shrink-0 text-[#1B2A4A]" />{i.fixed}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
