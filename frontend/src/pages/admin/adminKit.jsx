import { useCallback } from "react";
import { useAuth } from "@clerk/react";
import { api } from "../../lib/api";
import { SERVICES } from "../../content/services";

export function useAdminApi() {
  const { getToken } = useAuth();
  return useCallback(async (method, url, data) => {
    const token = await getToken();
    return (await api.request({ method, url, data, headers: { Authorization: `Bearer ${token}` } })).data;
  }, [getToken]);
}

export const STATUS = {
  nouvelle: { label: "Nouvelle", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  en_cours: { label: "En cours", cls: "bg-sky-50 text-sky-800 border-sky-200" },
  traitee: { label: "Traitée", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
};

export function StatusPill({ status }) {
  const s = STATUS[status] || STATUS.nouvelle;
  return <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-xs font-bold ${s.cls}`}>{s.label}</span>;
}

export const fmt = (iso) => (iso ? new Date(iso).toLocaleString("fr-CA", { dateStyle: "medium", timeStyle: "short" }) : "");

export const money = (cents, lang = "fr") => new Intl.NumberFormat(lang === "en" ? "en-CA" : "fr-CA", { style: "currency", currency: "CAD" }).format((cents || 0) / 100);

export function AdminTitle({ title, text, children }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1B2A4A]">{title}</h1>
        {text && <p className="mt-1 text-slate-600">{text}</p>}
      </div>
      {children}
    </div>
  );
}

export const serviceName = (slug) => (slug === "ateliers" ? "Un atelier" : SERVICES.find((s) => s.slug === slug)?.name.fr || slug);
