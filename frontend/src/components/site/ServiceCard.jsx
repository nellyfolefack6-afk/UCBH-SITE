import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { Icon } from "./Icon";
import { useLang } from "../../lib/i18n";

export function ServiceCard({ s, large = false }) {
  const { t, tr } = useLang();
  return (
    <Link
      to={`/services/${s.slug}`}
      data-testid={`service-card-${s.slug}`}
      className="group relative flex flex-col h-full rounded-3xl bg-white border border-slate-200 p-7 sm:p-8 overflow-hidden transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_-20px_rgba(27,42,74,0.35)]"
      style={{ "--c": s.color }}
    >
      <span className="absolute inset-x-0 top-0 h-1.5 z-10" style={{ background: s.color }} />
      {s.image && (
        <div className="-mx-7 -mt-7 sm:-mx-8 sm:-mt-8 mb-6 aspect-[16/9] overflow-hidden" style={{ background: s.light }}>
          <img src={s.image} alt={t(s.name)} loading="lazy" className={`w-full h-full transition-transform duration-500 group-hover:scale-[1.03] ${s.cardFit === "contain" ? "object-contain" : "object-cover"}`} data-testid={`service-card-image-${s.slug}`} />
        </div>
      )}
      <div className="flex items-start justify-between">
        <span className="grid place-items-center w-12 h-12 rounded-2xl" style={{ background: s.light, color: s.color }}>
          <Icon name={s.icon} className="w-6 h-6" />
        </span>
        <ArrowUpRight className="w-5 h-5 text-slate-300 transition-[color,transform] duration-300 group-hover:text-[var(--c)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </div>
      {s.subtitle && <p className="mt-6 text-xs font-bold uppercase tracking-[0.16em]" style={{ color: s.text }}>{t(s.subtitle)}</p>}
      <h3 className={`${s.subtitle ? "mt-1" : "mt-6"} font-bold text-[#1B2A4A] ${large ? "text-2xl" : "text-xl"}`}>{t(s.name)}</h3>
      <p className="mt-3 text-slate-600 leading-relaxed flex-1">{t(s.short)}</p>
      <span className="mt-6 text-sm font-bold" style={{ color: s.text }}>{tr("Découvrir", "Discover")}</span>
    </Link>
  );
}
