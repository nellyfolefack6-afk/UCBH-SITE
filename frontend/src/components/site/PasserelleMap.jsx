import { Link } from "react-router-dom";
import { ArrowDown, ArrowRight } from "lucide-react";
import { useLang } from "../../lib/i18n";
import { PASSERELLE_MAP } from "../../content/teva";

export function PasserelleMap() {
  const { t, tr } = useLang();
  return (
    <section className="container-x pb-20" data-testid="passerelle-map">
      <div className="rounded-[2rem] bg-[#FFF7ED] border border-orange-200 p-6 sm:p-10">
        <span className="eyebrow text-[#C2410C]">{tr("Architecture du programme", "Program structure")}</span>
        <div className="mt-6 flex flex-col items-center gap-2">
          <div className="rounded-2xl bg-[#EA580C] text-white font-extrabold text-lg px-10 py-3">PASSERELLE</div>
          <ArrowDown className="w-5 h-5 text-orange-300" />
        </div>
        <div className="mt-2 grid gap-4 md:grid-cols-3">
          {PASSERELLE_MAP.map((p) => {
            const inner = (
              <>
                <p className="text-xl font-extrabold text-[#1B2A4A]">{p.name}</p>
                <p className="text-sm text-slate-600">{t(p.text)}</p>
                {p.children && <div className="mt-3 flex gap-2">{p.children.map((c, i) => <span key={c} className={`px-3 py-1 rounded-full text-xs font-bold text-white ${i === 0 ? "bg-[#CA8A04]" : "bg-[#EA580C]"}`}>{c}</span>)}<span className="px-3 py-1 rounded-full text-xs font-bold border border-[#1B2A4A]/30 text-[#1B2A4A]">+ RELAIS</span></div>}
                {p.to && <span className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-[#C2410C]">{tr("Découvrir", "Discover")} <ArrowRight className="w-4 h-4" /></span>}
              </>
            );
            const cls = "rounded-2xl bg-white border border-orange-200 p-5 h-full block";
            return p.to
              ? <Link key={p.key} to={p.to} className={`${cls} hover:shadow-md transition-shadow duration-200`} data-testid={`passerelle-map-${p.key}`}>{inner}</Link>
              : <div key={p.key} className={cls} data-testid={`passerelle-map-${p.key}`}>{inner}</div>;
          })}
        </div>
      </div>
    </section>
  );
}
