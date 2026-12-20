import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@clerk/react";
import { toast } from "sonner";
import { Download, Lock, DatabaseBackup, MailCheck } from "lucide-react";
import { useAdminApi, AdminTitle, fmt } from "./adminKit";
import { SERVICE_LABELS, primaryBtn, ghostBtn, Card } from "./dossierKit";
import { api } from "../../lib/api";

const TYPES = { appointment: "Rendez-vous", registration: "Demandes d'inscription aux ateliers", volunteer: "Bénévoles", partner: "Partenaires", declic: "DÉCLIC", jeex: "JEEX", relais: "RELAIS" };
const MONTHS = ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"];
const M_LABEL = ["jan", "fév", "mars", "avr", "mai", "juin", "juil", "août", "sept", "oct", "nov", "déc"];

function DirectionOnly({ children }) {
  const { me } = useOutletContext();
  if (me.role !== "admin") return <div className="rounded-2xl bg-white border p-8 text-center" data-testid="direction-forbidden"><Lock className="w-8 h-8 mx-auto text-slate-400" /><p className="mt-3 text-slate-600">Réservé à la direction.</p></div>;
  return children;
}

function pivot(rows, keyOf) {
  const out = {};
  rows.forEach((r) => { const k = keyOf(r); out[k] = out[k] || {}; out[k][r.month] = (out[k][r.month] || 0) + r.count; });
  return out;
}

function Table({ title, data, labels, testid }) {
  const keys = Object.keys(data);
  return (
    <Card title={title} testid={testid}>
      {keys.length === 0 ? <p className="text-sm text-slate-500">Aucune donnée pour cette année.</p> : (
        <div className="overflow-x-auto"><table className="w-full text-sm">
          <thead className="text-slate-500"><tr><th className="text-left py-2 pr-4"></th>{M_LABEL.map((m) => <th key={m} className="px-2 font-semibold">{m}</th>)}<th className="px-2 text-[#1B2A4A]">Total</th></tr></thead>
          <tbody>{keys.map((k) => (
            <tr key={k} className="border-t border-slate-100"><td className="py-2 pr-4 font-semibold text-[#1B2A4A] whitespace-nowrap">{labels[k] || k || "Sans service"}</td>
              {MONTHS.map((m) => <td key={m} className="px-2 text-center text-slate-600">{data[k][m] || ""}</td>)}
              <td className="px-2 text-center font-bold">{Object.values(data[k]).reduce((a, b) => a + b, 0)}</td></tr>
          ))}</tbody>
        </table></div>
      )}
    </Card>
  );
}

export function ImpactReport() {
  const call = useAdminApi();
  const { me } = useOutletContext();
  const [year, setYear] = useState(new Date().getFullYear());
  const { data } = useQuery({ enabled: me.role === "admin", queryKey: ["admin", "impact", year], queryFn: () => call("get", `/admin/impact?year=${year}`) });
  const dossiers = pivot(data?.dossiers || [], (r) => r.service);
  const requests = pivot(data?.requests || [], (r) => r.type);
  const csv = () => {
    const lines = [["Catégorie", "Ligne", ...M_LABEL, "Total"]];
    [["Dossiers par service", dossiers, SERVICE_LABELS], ["Demandes reçues", requests, TYPES]].forEach(([cat, d, lab]) =>
      Object.keys(d).forEach((k) => lines.push([cat, lab[k] || k || "Sans service", ...MONTHS.map((m) => d[k][m] || 0), Object.values(d[k]).reduce((a, b) => a + b, 0)])));
    const blob = new Blob(["\ufeff" + lines.map((l) => l.join(";")).join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement("a"), { href: url, download: `bilan-ucbh-${year}.csv` }).click();
    URL.revokeObjectURL(url);
  };
  return (
    <DirectionOnly>
      <div data-testid="admin-impact">
        <AdminTitle title="Bilan pour les bailleurs" text="Chiffres agrégés, sans aucun nom ni renseignement personnel.">
          <div className="flex gap-2">
            <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm" data-testid="impact-year-select">
              {[0, 1, 2].map((i) => new Date().getFullYear() - i).map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <button className={ghostBtn} onClick={csv} data-testid="impact-csv-btn"><Download className="w-4 h-4" />Exporter (CSV)</button>
          </div>
        </AdminTitle>
        <div className="grid gap-4 sm:grid-cols-3 mb-6">
          {[["Personnes accompagnées (dossiers ouverts)", data?.beneficiaries], ["Participants confirmés aux ateliers (hors liste d'attente)", data?.workshop_registrations], ["Demandes reçues par le site", (data?.requests || []).reduce((a, r) => a + r.count, 0)]].map(([l, v], i) => (
            <div key={l} className="rounded-2xl bg-white border border-slate-200 p-5" data-testid={`impact-kpi-${i}`}><p className="text-3xl font-extrabold text-[#1B2A4A]">{v ?? "–"}</p><p className="text-sm text-slate-600">{l}</p></div>
          ))}
        </div>
        <div className="grid gap-6">
          <Table title="Dossiers ouverts par service et par mois" data={dossiers} labels={SERVICE_LABELS} testid="impact-dossiers" />
          <Table title="Demandes reçues par type et par mois" data={requests} labels={TYPES} testid="impact-requests" />
        </div>
      </div>
    </DirectionOnly>
  );
}

export function Backups() {
  const call = useAdminApi();
  const qc = useQueryClient();
  const { getToken } = useAuth();
  const { me } = useOutletContext();
  const enabled = me.role === "admin";
  const { data = [] } = useQuery({ enabled, queryKey: ["admin", "backups"], queryFn: () => call("get", "/admin/backups") });
  const { data: box } = useQuery({ enabled, queryKey: ["admin", "outbox"], queryFn: () => call("get", "/admin/email-outbox") });
  const create = useMutation({ mutationFn: () => call("post", "/admin/backups"), onSuccess: () => { toast.success("Sauvegarde créée"); qc.invalidateQueries({ queryKey: ["admin", "backups"] }); }, onError: () => toast.error("Échec de la sauvegarde") });
  const download = async (b) => {
    const res = await api.get(`/admin/backups/${b.id}`, { responseType: "blob", headers: { Authorization: `Bearer ${await getToken()}` } });
    const url = URL.createObjectURL(res.data);
    Object.assign(document.createElement("a"), { href: url, download: b.filename }).click();
    URL.revokeObjectURL(url);
  };
  return (
    <DirectionOnly>
      <div data-testid="admin-backups">
        <AdminTitle title="Sauvegardes" text="Copie complète de la base chaque dimanche à 3 h (heure de Toronto). Gardez une copie hors ligne avant toute migration.">
          <button className={primaryBtn} onClick={() => create.mutate()} disabled={create.isPending} data-testid="backup-now-btn"><DatabaseBackup className="w-4 h-4" />{create.isPending ? "Sauvegarde…" : "Sauvegarder maintenant"}</button>
        </AdminTitle>
        <Card title="Historique" testid="backups-list">
          <ul className="divide-y divide-slate-100 text-sm">
            {data.map((b) => (
              <li key={b.id} className="py-3 flex flex-wrap items-center gap-3" data-testid={`backup-${b.id}`}>
                <span className="font-semibold text-[#1B2A4A]">{b.filename}</span>
                <span className="text-slate-400">{(b.size / 1024).toFixed(0)} Ko · {Object.keys(b.collections || {}).length} collections · {fmt(b.created_at)} · {b.by === "cron" ? "automatique" : b.by}</span>
                <button onClick={() => download(b)} className="ml-auto font-bold underline" data-testid={`backup-download-${b.id}`}>Télécharger</button>
              </li>
            ))}
          </ul>
          {!data.length && <p className="text-sm text-slate-500">Aucune sauvegarde pour l'instant.</p>}
        </Card>
        <div className="mt-6">
          <Card title="Courriels simulés (mode test)" testid="email-outbox">
            <p className={`mb-3 inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold ${box?.dry_run ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"}`} data-testid="email-mode"><MailCheck className="w-4 h-4" />{box?.dry_run ? "Mode test : aucun courriel réel n'est envoyé" : "Envoi réel des courriels activé"}</p>
            <ul className="divide-y divide-slate-100 text-sm">{(box?.emails || []).slice(0, 30).map((e, i) => <li key={i} className="py-2"><span className="font-semibold">{e.subject}</span> <span className="text-slate-400">→ {e.to.join(", ")} · {fmt(e.at)}</span></li>)}</ul>
          </Card>
        </div>
      </div>
    </DirectionOnly>
  );
}
