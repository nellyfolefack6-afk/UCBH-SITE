import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAdminApi } from "./adminKit";

export const LEVELS = {
  administrative: { label: "Administrative", hint: "Visible par toute personne attribuée au dossier et par la direction", cls: "bg-slate-100 text-slate-700 border-slate-200" },
  professionnelle: { label: "Professionnelle", hint: "Visible par les intervenants attribués au dossier pour ce service", cls: "bg-sky-50 text-sky-800 border-sky-200" },
  hautement_confidentielle: { label: "Hautement confidentielle", hint: "Visible par vous seul, et par les personnes à qui vous la partagez", cls: "bg-rose-50 text-rose-800 border-rose-200" },
};

export const SERVICE_LABELS = {
  sias: "SIAS", parentalis: "PARENTALIS", prevention: "Prévention sociale et juridique", "dici-ailleurs": "D'ici & D'Ailleurs",
  passerelle: "PASSERELLE", silfa: "SILFA", "clic-et-vie": "Clic & Vie",
};

export const ERRORS = {
  "No information-sharing consent recorded on this file": "Aucun consentement au partage n'est enregistré dans ce dossier.",
  "This member is not attached to that service": "Cette personne n'est pas rattachée à ce service.",
  "Already assigned": "Cette personne est déjà attribuée pour ce service.",
  "Only SIAS or direction can open a file": "Seuls le SIAS et la direction peuvent ouvrir un dossier.",
  "A file already exists for this request": "Un dossier existe déjà pour cette demande.",
  "Recipient is not an authorized professional (no service attached)": "Cette personne n'est rattachée à aucun service.",
};

export const errMsg = (e) => ERRORS[e?.response?.data?.detail] || (e?.response?.status === 403 ? "Action non autorisée" : "Échec de l'opération");

export function useDossierAction(dossierId) {
  const call = useAdminApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ method, url, body }) => call(method, url, body),
    onSuccess: (_, v) => { if (v.ok) toast.success(v.ok); qc.invalidateQueries({ queryKey: ["admin", "dossier", dossierId] }); qc.invalidateQueries({ queryKey: ["admin", "dossiers"] }); v.after?.(); },
    onError: (e) => toast.error(errMsg(e)),
  });
}

export const field = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2A4A]/30";
export const primaryBtn = "inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-[#1B2A4A] text-white text-sm font-bold disabled:opacity-50";
export const ghostBtn = "inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-full border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50";

export function Card({ title, children, action, testid }) {
  return (
    <section className="rounded-2xl bg-white border border-slate-200 p-5" data-testid={testid}>
      <div className="flex items-center justify-between gap-3 mb-4"><h2 className="font-bold text-[#1B2A4A]">{title}</h2>{action}</div>
      {children}
    </section>
  );
}
