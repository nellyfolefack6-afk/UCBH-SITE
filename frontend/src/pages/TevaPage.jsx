import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowRight, ArrowLeft, Users } from "lucide-react";
import { useLang } from "../lib/i18n";
import { TEVA, AXES, RELAIS } from "../content/teva";
import { Reveal } from "../components/site/Reveal";
import { DeclicForm, JeexForm, RelaisForm } from "../components/site/TevaForms";

const ORANGE = "#EA580C";
const btn = "inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full font-bold text-sm transition-[opacity,background-color,border-color] duration-200";

function Back({ to, label }) {
  return <Link to={to} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-[#1B2A4A]"><ArrowLeft className="w-4 h-4" />{label}</Link>;
}

function AxisCard({ a }) {
  const { t } = useLang();
  return (
    <article className="h-full flex flex-col rounded-[2rem] bg-white border border-slate-200 overflow-hidden relative" data-testid={`teva-card-${a.slug}`}>
      <span className="absolute inset-x-0 top-0 h-1.5 z-10" style={{ background: a.color }} />
      <img src={a.image} alt={`${a.name} : ${t(a.subtitle)}`} loading="lazy" className="block w-full h-auto" />
      <div className="p-7 sm:p-8 flex flex-col flex-1">
        <span className="text-xs font-bold uppercase tracking-[0.16em]" style={{ color: a.text }}>{t(a.audience)}</span>
        <h3 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#1B2A4A]">{a.name} <span className="font-semibold text-lg" style={{ color: a.text }}>· {t(a.subtitle)}</span></h3>
        {a.acronym && <p className="mt-2 text-sm italic text-slate-500">{t(a.acronym)}</p>}
        <p className="mt-4 text-slate-700 leading-relaxed">{t(a.text)}</p>
        <p className="mt-4 serif italic text-lg" style={{ color: a.text }}>{t(a.motto)}</p>
        <div className="mt-auto pt-6 flex flex-wrap gap-3">
          <Link to={`/services/passerelle/teva/${a.slug}`} className={`${btn} border-2 text-[#1B2A4A]`} style={{ borderColor: a.color + "55" }} data-testid={`teva-${a.slug}-discover-btn`}>{t(a.discover)}</Link>
          <Link to={`/services/passerelle/teva/${a.slug}#formulaire`} className={`${btn} text-white hover:opacity-90`} style={{ background: a.color }} data-testid={`teva-${a.slug}-action-btn`}>{t(a.action)} <ArrowRight className="w-4 h-4" /></Link>
        </div>
      </div>
    </article>
  );
}

function RelaisBand() {
  const { t, tr } = useLang();
  return (
    <section className="bg-[#1B2A4A] grain" data-testid="relais-band">
      <div className="container-x py-16 lg:py-20 grid gap-10 lg:grid-cols-12 items-center">
        <div className="lg:col-span-7">
          <span className="eyebrow text-[#FDBA74]"><Users className="w-4 h-4" />{RELAIS.name} · {t(RELAIS.subtitle)}</span>
          <h2 className="mt-3 text-2xl sm:text-3xl font-bold text-white">{t(RELAIS.motto)}</h2>
          {RELAIS.text.map((p, i) => <p key={i} className="mt-4 text-white/80 leading-relaxed">{t(p)}</p>)}
        </div>
        <div className="lg:col-span-5 grid gap-3">
          {RELAIS.actions.map((a, i) => (
            <Link key={a.kind} to={`/services/passerelle/teva/relais?objet=${a.kind}#formulaire`} data-testid={`relais-${a.kind}-btn`}
              className={`flex items-center justify-between gap-3 rounded-2xl px-6 py-4 font-bold transition-colors duration-200 ${i === 0 ? "bg-[#EA580C] text-white hover:bg-[#C2410C]" : "bg-white/10 text-white border border-white/20 hover:bg-white/20"}`}>
              {t(a.label)}<ArrowRight className="w-4 h-4 shrink-0" />
            </Link>
          ))}
          <p className="text-xs text-white/50">{tr("Formulaire réservé aux professionnels des établissements scolaires.", "Form reserved for school professionals.")}</p>
        </div>
      </div>
    </section>
  );
}

export default function TevaPage() {
  const { t, tr } = useLang();
  return (
    <div data-testid="teva-page">
      <section className="bg-[#FFF7ED] grain">
        <div className="container-x pt-10 pb-16 lg:pb-20">
          <Back to="/services/passerelle" label="PASSERELLE" />
          <div className="mt-6 grid gap-10 lg:grid-cols-12 items-center">
          <Reveal className="lg:col-span-7">
            <span className="eyebrow text-[#C2410C]">PASSERELLE · {tr("Parcours", "Pathway")} TEVA</span>
            <h1 className="mt-4 text-4xl sm:text-5xl lg:text-6xl font-extrabold text-[#1B2A4A] leading-[1.06]" data-testid="teva-heading">TEVA <span className="block text-2xl sm:text-3xl lg:text-4xl font-bold text-[#C2410C] mt-2">{t(TEVA.subtitle)}</span></h1>
            <p className="mt-5 serif italic text-xl sm:text-2xl text-[#C2410C]">{t(TEVA.tagline)}</p>
            {TEVA.intro.map((p, i) => <p key={i} className="mt-4 text-base md:text-lg text-slate-700 leading-relaxed">{t(p)}</p>)}
            <a href="#parcours" className={`${btn} mt-8 text-white hover:opacity-90 px-7 py-3.5 text-base`} style={{ background: ORANGE }} data-testid="teva-discover-btn">{tr("Découvrir nos parcours", "Discover our pathways")} <ArrowRight className="w-4 h-4" /></a>
          </Reveal>
          <Reveal className="lg:col-span-5" delay={0.1}>
            <div className="rounded-[2rem] overflow-hidden shadow-[0_30px_60px_-30px_rgba(27,42,74,0.45)]"><img src="/images/passerelle-pont.jpg" alt={tr("Une personne traverse un pont : la passerelle vers l'avenir", "A person crossing a bridge: the path to the future")} className="block w-full h-auto" /></div>
          </Reveal>
          </div>
        </div>
      </section>
      <section id="parcours" className="container-x py-20 scroll-mt-20">
        <h2 className="text-2xl sm:text-3xl font-bold text-[#1B2A4A]">{tr("Nos deux axes d'accompagnement", "Our two areas of support")}</h2>
        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          {Object.values(AXES).map((a, i) => <Reveal key={a.slug} delay={i * 0.08}><AxisCard a={a} /></Reveal>)}
        </div>
      </section>
      <RelaisBand />
    </div>
  );
}

export function TevaAxisPage() {
  const { axis } = useParams();
  const { t, tr } = useLang();
  if (axis === "relais") {
    return (
      <div data-testid="teva-axis-relais">
        <RelaisBand />
        <section id="formulaire" className="container-x py-16 scroll-mt-20 grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Back to="/services/passerelle/teva" label="TEVA" />
            <h2 className="mt-4 text-2xl font-bold text-[#1B2A4A]">{tr("Demande professionnelle RELAIS", "RELAIS professional request")}</h2>
            <p className="mt-3 text-slate-600">{tr("Votre demande est transmise au SIAS, qui coordonne la suite.", "Your request goes to SIAS, which coordinates next steps.")}</p>
          </div>
          <div className="lg:col-span-8 rounded-3xl bg-white border border-slate-200 p-6 sm:p-10"><RelaisForm /></div>
        </section>
      </div>
    );
  }
  const a = AXES[axis];
  if (!a) return <Navigate to="/services/passerelle/teva" replace />;
  return (
    <div data-testid={`teva-axis-${a.slug}`}>
      <section style={{ background: a.light }}>
        <div className="container-x pt-10 pb-16 grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6">
            <Back to="/services/passerelle/teva" label="TEVA" />
            <span className="mt-6 block text-xs font-bold uppercase tracking-[0.16em]" style={{ color: a.text }}>TEVA · {t(a.audience)}</span>
            <h1 className="mt-3 text-4xl sm:text-5xl font-extrabold text-[#1B2A4A]" data-testid="teva-axis-heading">{a.name}</h1>
            <p className="mt-2 text-xl font-bold" style={{ color: a.text }}>{t(a.subtitle)}</p>
            {a.acronym && <p className="mt-2 italic text-slate-500">{t(a.acronym)}</p>}
            <p className="mt-5 text-lg text-slate-700 leading-relaxed">{t(a.text)}</p>
            <p className="mt-5 serif italic text-2xl" style={{ color: a.text }}>{t(a.motto)}</p>
            <a href="#formulaire" className={`${btn} mt-8 text-white px-7 py-3.5 text-base`} style={{ background: a.color }} data-testid="teva-axis-cta">{t(a.action)} <ArrowRight className="w-4 h-4" /></a>
          </div>
          <div className="lg:col-span-6 rounded-[2rem] overflow-hidden shadow-[0_30px_60px_-30px_rgba(27,42,74,0.45)]"><img src={a.image} alt={a.name} className="block w-full h-auto" /></div>
        </div>
      </section>
      <section id="formulaire" className="container-x py-16 scroll-mt-20 grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <h2 className="text-2xl font-bold text-[#1B2A4A]">{t(a.action)}</h2>
          <p className="mt-3 text-slate-600">{tr("Votre demande est transmise au SIAS, qui vous recontacte pour la suite, en toute confidentialité.", "Your request goes to SIAS, which will contact you confidentially.")}</p>
        </div>
        <div className="lg:col-span-8 rounded-3xl bg-white border border-slate-200 p-6 sm:p-10">{a.slug === "declic" ? <DeclicForm /> : <JeexForm />}</div>
      </section>
    </div>
  );
}
