import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, MapPin, ArrowRight } from "lucide-react";
import { api } from "../../lib/api";
import FALLBACK from "../../content/workshops.fallback.json";
import { useLang, formatDate } from "../../lib/i18n";
import { Icon } from "./Icon";
import { RegisterDialog } from "./RegisterDialog";

export const useWorkshops = () => {
  const q = useQuery({ queryKey: ["workshops"], queryFn: async () => (await api.get("/workshops")).data });
  return q.isError ? { ...q, data: FALLBACK, offline: true } : q;
};

export function WorkshopCard({ w, onRegister, featured }) {
  const { tr, pick, lang } = useLang();
  const next = w.sessions?.[0];
  return (
    <article data-testid={`workshop-card-${w.id}`}
      className={`group flex flex-col rounded-3xl border p-7 transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_-22px_rgba(27,42,74,0.4)] ${featured ? "bg-[#1B2A4A] border-[#1B2A4A] text-white" : "bg-white border-slate-200"}`}>
      <div className="flex items-center justify-between">
        <span className={`grid place-items-center w-12 h-12 rounded-2xl ${featured ? "bg-[#E5A93C] text-[#1B2A4A]" : "bg-[#F3EEDF] text-[#B7791F]"}`}>
          <Icon name={w.icon} className="w-6 h-6" />
        </span>
        {featured && <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#E5A93C]">{tr("Nouveau", "New")}</span>}
      </div>
      <h3 className={`mt-6 text-xl font-bold ${featured ? "text-white" : "text-[#1B2A4A]"}`}>{pick(w, "title")}</h3>
      <p className={`mt-3 leading-relaxed ${featured ? "text-white/75" : "text-slate-600"}`}>{pick(w, "summary")}</p>
      <details className="mt-4 group/d">
        <summary data-testid={`workshop-details-${w.id}`} className={`cursor-pointer text-sm font-semibold list-none ${featured ? "text-[#E5A93C]" : "text-[#B7791F]"}`}>{tr("Voir la fiche complète", "See the full sheet")}</summary>
        <p className={`mt-3 text-sm leading-relaxed ${featured ? "text-white/80" : "text-slate-600"}`}>{pick(w, "description")}</p>
      </details>
      <div className="flex-1" />
      <div className={`mt-6 pt-5 border-t text-sm ${featured ? "border-white/15 text-white/80" : "border-slate-100 text-slate-600"}`}>
        {next ? (
          <div className="space-y-1">
            <p className="flex items-center gap-2"><CalendarDays className="w-4 h-4" />{formatDate(next.starts_at, lang)}</p>
            <p className="flex items-center gap-2"><MapPin className="w-4 h-4" />{pick(next, "location")}</p>
          </div>
        ) : (
          <p>{tr("Prochaines dates bientôt annoncées", "Next dates coming soon")}</p>
        )}
      </div>
      <button onClick={() => onRegister(w)} data-testid={`workshop-register-btn-${w.id}`}
        className={`mt-5 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full font-bold text-sm transition-colors duration-200 ${featured ? "bg-[#E5A93C] text-[#1B2A4A] hover:bg-[#f0b850]" : "bg-[#1B2A4A] text-white hover:bg-[#0F1A30]"}`}>
        {next ? tr("M'inscrire", "Register") : tr("Être prévenu·e", "Get notified")} <ArrowRight className="w-4 h-4" />
      </button>
    </article>
  );
}

export function WorkshopGrid({ limit }) {
  const { data, isLoading, offline } = useWorkshops();
  const { tr } = useLang();
  const [selected, setSelected] = useState(null);
  const list = limit ? (data || []).slice(0, limit) : data || [];
  if (isLoading) return <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((i) => <div key={i} className="h-80 rounded-3xl bg-slate-100 animate-pulse" />)}</div>;
  return (
    <>
      {offline && <p className="mb-6 rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900" data-testid="workshops-offline-notice">{tr("Les prochaines dates s'afficheront dès que le service d'inscription sera de nouveau disponible. Appelez le (226) 985-8816 pour vous inscrire.", "Upcoming dates will appear as soon as registration is available again. Call (226) 985-8816 to register.")}</p>}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3" data-testid="workshop-grid">
        {list.map((w, i) => <WorkshopCard key={w.id} w={w} featured={i === 0} onRegister={setSelected} />)}
      </div>
      <RegisterDialog workshop={selected} open={!!selected} onOpenChange={(o) => !o && setSelected(null)} />
    </>
  );
}
