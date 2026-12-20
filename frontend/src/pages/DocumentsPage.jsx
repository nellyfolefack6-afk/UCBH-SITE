import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CheckSquare, ArrowRight } from "lucide-react";
import { api } from "../lib/api";
import FALLBACK from "../content/documents.fallback.json";
import { useLang } from "../lib/i18n";
import { serviceBySlug } from "../content/services";
import { AXES } from "../content/teva";
import { Reveal, SectionHeading } from "../components/site/Reveal";

export default function DocumentsPage() {
  const { t, tr, pick } = useLang();
  const q = useQuery({ queryKey: ["documents"], queryFn: async () => (await api.get("/documents")).data });
  const { data = [], isLoading } = q.isError ? { data: FALLBACK } : q;
  return (
    <div className="container-x py-16 lg:py-24" data-testid="documents-page">
      <SectionHeading eyebrow={tr("Bien préparer sa rencontre", "Prepare your meeting")} title={tr("Les documents à préparer", "Documents to bring")}
        text={tr("Rien n'est obligatoire : venez même sans documents. Ces listes vous aident simplement à gagner du temps.", "Nothing is mandatory: come even without documents. These lists simply help you save time.")} />
      {isLoading && <p className="mt-10 text-slate-500">{tr("Chargement…", "Loading…")}</p>}
      <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {data.map((d, i) => {
          const axis = AXES[d.service];
          const s = axis ? { slug: `passerelle/teva/${axis.slug}`, color: axis.color, text: axis.text, name: { fr: axis.name, en: axis.name } } : d.service && serviceBySlug(d.service);
          const color = s?.color || "#1B2A4A";
          const items = (pick(d, "items") || "").split("\n").filter(Boolean);
          return (
            <Reveal key={d.id} delay={i * 0.04}>
              <article id={`doc-${d.service || d.id}`} className="h-full rounded-3xl bg-white border border-slate-200 p-7 relative overflow-hidden scroll-mt-24" data-testid={`documents-card-${d.service || d.id}`}>
                <span className="absolute inset-x-0 top-0 h-1.5" style={{ background: color }} />
                <h2 className="text-xl font-bold text-[#1B2A4A]">{pick(d, "title")}</h2>
                <ul className="mt-5 space-y-3">{items.map((x) => <li key={x} className="flex gap-3 text-slate-700 leading-snug"><CheckSquare className="w-5 h-5 shrink-0" style={{ color }} />{x}</li>)}</ul>
                {s && <Link to={`/services/${s.slug}`} className="mt-6 inline-flex items-center gap-2 text-sm font-bold" style={{ color: s.text }}>{t(s.name)} <ArrowRight className="w-4 h-4" /></Link>}
              </article>
            </Reveal>
          );
        })}
      </div>
      <div className="mt-14 rounded-3xl bg-[#FDF6E7] border border-[#E9D3A5] p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <p className="text-lg font-semibold text-[#1B2A4A]">{tr("Un doute sur ce qu'il faut apporter ? Le SIAS vous guide.", "Not sure what to bring? SIAS will guide you.")}</p>
        <Link to="/services/sias#accompagnement" data-testid="documents-sias-btn" className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#B7791F] text-white font-bold">{tr("Demander un accompagnement", "Ask for support")} <ArrowRight className="w-4 h-4" /></Link>
      </div>
    </div>
  );
}
