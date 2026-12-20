import { Link } from "react-router-dom";
import { ArrowRight, ArrowDown, FileCheck2, CalendarCheck, Check } from "lucide-react";
import { useLang } from "../lib/i18n";
import { serviceBySlug } from "../content/services";
import { Reveal } from "../components/site/Reveal";
import { Icon } from "../components/site/Icon";
import { RequestForm } from "../components/site/RequestForm";

const GOLD = "#B7791F";

function Hero({ s }) {
  const { t, tr } = useLang();
  const btn = "inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full font-bold transition-[background-color,border-color,opacity] duration-200";
  return (
    <section style={{ background: s.light }} className="grain">
      <div className="container-x pt-12 pb-16 lg:pb-24 grid gap-12 lg:grid-cols-12 items-center">
        <Reveal className="lg:col-span-7">
          <span className="eyebrow" style={{ color: s.text }}><Icon name="DoorOpen" className="w-4 h-4" />SIAS · {t(s.subtitle)}</span>
          <h1 className="mt-4 text-4xl sm:text-5xl lg:text-6xl font-extrabold text-[#1B2A4A] leading-[1.06]" data-testid="sias-heading">{t(s.title)}</h1>
          <p className="mt-5 serif italic text-xl sm:text-2xl" style={{ color: s.text }}>{t(s.lead)}</p>
          {s.intro.map((p, i) => <p key={i} className="mt-5 text-base md:text-lg text-slate-700 leading-relaxed">{t(p)}</p>)}
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#accompagnement" data-testid="sias-support-btn" className={`${btn} text-white hover:opacity-90`} style={{ background: GOLD }}>{tr("Demander un accompagnement", "Ask for support")} <ArrowRight className="w-4 h-4" /></a>
            <Link to="/contact" data-testid="sias-appointment-btn" className={`${btn} bg-[#1B2A4A] text-white hover:bg-[#0F1A30]`}><CalendarCheck className="w-4 h-4" />{tr("Prendre rendez-vous", "Book an appointment")}</Link>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link to="/services/silfa" data-testid="sias-silfa-btn" className={`${btn} border-2 border-[#0284C7]/25 text-[#0369A1] hover:border-[#0284C7]/60 py-2.5`}>{tr("Découvrir SILFA", "Discover SILFA")}</Link>
            <Link to="/services/clic-et-vie" data-testid="sias-clic-btn" className={`${btn} border-2 border-[#0D9488]/25 text-[#0F766E] hover:border-[#0D9488]/60 py-2.5`}>{tr("Découvrir Clic & Vie", "Discover Clic & Vie")}</Link>
            <Link to="/documents" data-testid="sias-documents-btn" className={`${btn} border-2 border-[#1B2A4A]/15 text-[#1B2A4A] hover:border-[#1B2A4A]/40 py-2.5`}><FileCheck2 className="w-4 h-4" />{tr("Connaître les documents à préparer", "See which documents to bring")}</Link>
          </div>
        </Reveal>
        <Reveal className="lg:col-span-5" delay={0.1}>
          <div className="rounded-[2rem] overflow-hidden shadow-[0_30px_60px_-30px_rgba(27,42,74,0.45)]"><img src={s.image} alt={t(s.name)} className="block w-full h-auto" /></div>
        </Reveal>
      </div>
    </section>
  );
}

function Missions({ s }) {
  const { t, tr } = useLang();
  return (
    <section className="container-x py-20 lg:py-28">
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <span className="eyebrow" style={{ color: s.text }}>{tr("Six missions", "Six missions")}</span>
          <h2 className="mt-3 text-2xl sm:text-3xl font-bold text-[#1B2A4A]">{tr("Ce que fait le SIAS pour vous", "What SIAS does for you")}</h2>
          <p className="mt-4 text-slate-600 leading-relaxed">{t(s.definition)}</p>
        </div>
        <ol className="lg:col-span-8 grid gap-4 sm:grid-cols-2">
          {s.missions.map((m, i) => (
            <Reveal key={i} delay={i * 0.05}>
              <li className="h-full rounded-3xl bg-white border border-slate-200 p-6 flex gap-4" data-testid={`sias-mission-${i}`}>
                <span className="shrink-0 grid place-items-center w-11 h-11 rounded-xl" style={{ background: s.light, color: GOLD }}><Icon name={m.icon} className="w-5 h-5" /></span>
                <div>
                  <h3 className="font-bold text-[#1B2A4A]"><span className="text-slate-400 mr-2">0{i + 1}</span>{t(m.title)}</h3>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">{t(m.text)}</p>
                </div>
              </li>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Pill({ slug, label }) {
  const { t } = useLang();
  const s = slug && serviceBySlug(slug);
  const cls = "flex items-center justify-between gap-2 rounded-xl bg-white border px-4 py-3 text-sm font-semibold text-[#1B2A4A]";
  if (!s) return <span className={cls}>{label}</span>;
  return (
    <Link to={`/services/${slug}`} className={`${cls} hover:shadow-md transition-shadow duration-200`} style={{ borderColor: s.color + "55" }} data-testid={`sias-map-${slug}`}>
      <span className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full" style={{ background: s.color }} />{t(s.name)}</span>
      <ArrowRight className="w-4 h-4 text-slate-300" />
    </Link>
  );
}

function Pathway() {
  const { tr } = useLang();
  const box = "rounded-2xl px-5 py-4 text-center font-bold";
  const cols = [
    { title: tr("Accompagnement direct", "Direct support"), items: [["silfa"], ["clic-et-vie"]] },
    { title: tr("Orientation interne", "Internal referral"), items: [["parentalis"], ["passerelle"], ["prevention"], ["dici-ailleurs"]] },
    { title: tr("Orientation externe", "External referral"), items: [[null, tr("Partenaires communautaires", "Community partners")]] },
  ];
  return (
    <section className="bg-[#1B2A4A] grain" data-testid="sias-pathway">
      <div className="container-x py-20 lg:py-24">
        <span className="eyebrow text-[#E5A93C]">{tr("Votre parcours", "Your pathway")}</span>
        <h2 className="mt-3 text-2xl sm:text-3xl font-bold text-white max-w-2xl">{tr("Une seule porte d'entrée, le bon chemin pour chacun", "One front door, the right path for everyone")}</h2>
        <div className="mt-12 flex flex-col items-center gap-3">
          <div className={`${box} bg-white/10 text-white border border-white/20`}>{tr("Personne ou famille", "Person or family")}</div>
          <ArrowDown className="w-5 h-5 text-white/40" />
          <div className={`${box} bg-[#E5A93C] text-[#1B2A4A] text-lg px-10`}>SIAS</div>
          <ArrowDown className="w-5 h-5 text-white/40" />
          <div className={`${box} bg-white/10 text-white border border-white/20`}>{tr("Accueil et identification des besoins", "Welcome and needs assessment")}</div>
          <ArrowDown className="w-5 h-5 text-white/40" />
        </div>
        <div className="mt-3 grid gap-5 md:grid-cols-3">
          {cols.map((c) => (
            <div key={c.title} className="rounded-3xl bg-white/[0.06] border border-white/15 p-5">
              <h3 className="text-sm font-bold uppercase tracking-[0.16em] text-[#E5A93C]">{c.title}</h3>
              <div className="mt-4 grid gap-2">{c.items.map(([slug, label]) => <Pill key={slug || label} slug={slug} label={label} />)}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Programs() {
  const { t, tr } = useLang();
  return (
    <section className="container-x py-20 lg:py-28">
      <span className="eyebrow" style={{ color: GOLD }}>{tr("Dispositifs gérés par le SIAS", "Programs run by SIAS")}</span>
      <h2 className="mt-3 text-2xl sm:text-3xl font-bold text-[#1B2A4A]">{tr("La langue et le numérique, pour avancer partout", "Language and digital skills, to move forward everywhere")}</h2>
      <p className="mt-3 text-slate-600 max-w-2xl">{tr("Ces deux dispositifs sont aussi mobilisables dans PASSERELLE et les autres programmes, selon vos besoins.", "Both programs can also be used within PASSERELLE and the other programs, depending on your needs.")}</p>
      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        {["silfa", "clic-et-vie"].map((slug) => {
          const s = serviceBySlug(slug);
          return (
            <Reveal key={slug}>
              <article className="h-full rounded-3xl bg-white border border-slate-200 p-8 relative overflow-hidden" data-testid={`sias-program-${slug}`}>
                <span className="absolute inset-x-0 top-0 h-1.5" style={{ background: s.color }} />
                <span className="grid place-items-center w-12 h-12 rounded-2xl" style={{ background: s.light, color: s.color }}><Icon name={s.icon} className="w-6 h-6" /></span>
                <h3 className="mt-5 text-2xl font-bold text-[#1B2A4A]">{t(s.name)}</h3>
                <p className="text-sm font-semibold" style={{ color: s.text }}>{t(s.subtitle).split(" · ")[1]}</p>
                <ul className="mt-5 space-y-2">{t(s.siasList).map((x) => <li key={x} className="flex gap-2 text-slate-700"><Check className="w-4 h-4 mt-1 shrink-0" style={{ color: s.color }} />{x}</li>)}</ul>
                <Link to={`/services/${slug}`} className="mt-6 inline-flex items-center gap-2 font-bold" style={{ color: s.text }}>{tr("Découvrir", "Discover")} {t(s.name)} <ArrowRight className="w-4 h-4" /></Link>
              </article>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

export default function SiasPage() {
  const { t } = useLang();
  const s = serviceBySlug("sias");
  return (
    <div data-testid="service-page-sias">
      <Hero s={s} />
      <Missions s={s} />
      <Pathway />
      <Programs />
      <section className="container-x pb-20">
        <blockquote className="serif italic text-2xl sm:text-3xl leading-snug text-[#1B2A4A] max-w-3xl border-l-4 pl-6" style={{ borderColor: GOLD }}>« {t(s.quote)} »</blockquote>
      </section>
      <section id="accompagnement" className="bg-white border-t border-slate-200 scroll-mt-20">
        <div className="container-x py-20 grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#1B2A4A]">{t(s.cta.title)}</h2>
            <p className="mt-4 text-slate-600 leading-relaxed">{t(s.cta.text)}</p>
          </div>
          <div className="lg:col-span-8 rounded-3xl bg-[#FAF9F5] border border-slate-200 p-6 sm:p-10"><RequestForm type="appointment" defaultService="sias" /></div>
        </div>
      </section>
    </div>
  );
}
