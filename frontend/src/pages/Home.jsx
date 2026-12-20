import { Link } from "react-router-dom";
import { ArrowRight, Phone } from "lucide-react";
import { useLang } from "../lib/i18n";
import { SERVICES, IMG } from "../content/services";
import { NEEDS, CAP, CONTACT } from "../content/site";
import { ServiceCard } from "../components/site/ServiceCard";
import { Reveal, SectionHeading } from "../components/site/Reveal";
import { Icon } from "../components/site/Icon";
import { WorkshopGrid } from "../components/site/Workshops";
import { GetInvolved } from "../components/site/PageBits";

function Hero() {
  const { tr } = useLang();
  return (
    <section className="relative overflow-hidden">
      <div className="container-x pt-12 pb-20 lg:pt-20 lg:pb-28 grid gap-12 lg:grid-cols-12 items-center">
        <Reveal className="lg:col-span-7">
          <p className="serif italic text-lg text-[#B7791F]" data-testid="hero-motto">« {tr("Brisé mais pas perdu", "You may arrive broken, but never lost")} »</p>
          <h1 data-testid="hero-heading" className="mt-5 text-4xl sm:text-5xl lg:text-6xl font-extrabold text-[#1B2A4A] leading-[1.06]">
            {tr("Soutenir pour intégrer.", "Support to integrate.")}<br />
            <span className="text-[#B7791F]">{tr("Inclure pour s'épanouir.", "Include to flourish.")}</span>
          </h1>
          <p className="mt-7 max-w-xl text-base md:text-lg text-slate-700 leading-relaxed">
            {tr("L'UCBH accompagne les personnes et les familles en rupture, au travail, dans leur famille ou dans leur inclusion sociale, pour retrouver stabilité et un chemin qui fonctionne. À London, en Ontario, en français et en anglais.",
              "UCBH walks alongside people and families going through a breakdown, at work, in their family or in their social inclusion, to regain stability and a path that works. In London, Ontario, in French and English.")}
          </p>
          <div className="mt-9 flex flex-col sm:flex-row gap-3">
            <Link to="/contact" data-testid="hero-appointment-btn" className="inline-flex items-center justify-center gap-2 px-7 py-4 rounded-full bg-[#1B2A4A] text-white font-bold hover:bg-[#0F1A30] transition-colors duration-200">
              {tr("Prendre rendez-vous", "Book an appointment")} <ArrowRight className="w-4 h-4" />
            </Link>
            <a href="#besoin" data-testid="hero-needs-btn" className="inline-flex items-center justify-center gap-2 px-7 py-4 rounded-full border-2 border-[#1B2A4A]/15 text-[#1B2A4A] font-bold hover:border-[#1B2A4A]/40 transition-colors duration-200">
              {tr("Trouver le bon service", "Find the right service")}
            </a>
          </div>
          <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-600">
            <span className="font-semibold text-[#1B2A4A]">{tr("Nous accompagnons", "We walk alongside you")}</span>
            {[tr("Avant", "Before"), tr("Pendant", "During"), tr("Après", "After")].map((w, i) => (
              <span key={w} className="flex items-center gap-2"><span className="w-2 h-2 rounded-full" style={{ background: ["#E11D74", "#7C3AED", "#15803D"][i] }} />{w}</span>
            ))}
          </div>
        </Reveal>
        <Reveal className="lg:col-span-5 relative" delay={0.15}>
          <div className="relative rounded-[2rem] overflow-hidden shadow-[0_30px_60px_-30px_rgba(27,42,74,0.5)]">
            <img src={IMG.family} alt={tr("Des mains réunies au centre d'un cercle de personnes", "Hands joined in the centre of a circle of people")} className="block w-full h-auto" data-testid="home-hero-image" />
          </div>
          <div className="absolute -left-4 sm:-left-8 bottom-8 max-w-[240px] rounded-2xl bg-white/90 backdrop-blur-xl border border-white p-5 shadow-xl">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#B7791F]">{tr("Gratuit et confidentiel", "Free and confidential")}</p>
            <a href={`tel:${CONTACT.tel}`} className="mt-2 flex items-center gap-2 font-bold text-[#1B2A4A]"><Phone className="w-4 h-4" />{CONTACT.phone}</a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function NeedsPicker() {
  const { t, tr } = useLang();
  return (
    <section id="besoin" className="bg-white border-y border-slate-200 scroll-mt-20">
      <div className="container-x py-20 lg:py-28">
        <SectionHeading eyebrow={tr("Par où commencer", "Where to start")} title={tr("Quel est votre besoin aujourd'hui ?", "What do you need today?")}
          text={tr("Commencez par votre situation : nous vous guidons vers le bon accompagnement.", "Start from your situation: we will guide you to the right support.")} />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {NEEDS.map((n, i) => (
            <Reveal key={n.to} delay={i * 0.05}>
              <Link to={n.to} data-testid={`need-tile-${i}`} className="group flex items-start gap-4 h-full rounded-2xl border border-slate-200 bg-[#FAF9F5] p-6 hover:bg-white hover:border-[color:var(--c)] transition-[background-color,border-color] duration-300" style={{ "--c": n.color }}>
                <span className="shrink-0 grid place-items-center w-11 h-11 rounded-xl text-white" style={{ background: n.color }}><Icon name={n.icon} className="w-5 h-5" /></span>
                <span className="flex-1">
                  <span className="block font-bold text-[#1B2A4A] leading-snug">{t(n.label)}</span>
                  <span className="block mt-1 text-sm text-slate-500">{t(n.hint)}</span>
                </span>
                <ArrowRight className="w-5 h-5 mt-1 text-slate-300 transition-[transform,color] duration-300 group-hover:translate-x-1 group-hover:text-[var(--c)]" />
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ServicesSection() {
  const { t, tr } = useLang();
  const sias = SERVICES.find((s) => s.kind === "sias");
  const services = SERVICES.filter((s) => s.kind === "service");
  const programs = SERVICES.filter((s) => s.kind === "program");
  return (
    <section className="container-x py-20 lg:py-28" data-testid="services-section">
      <SectionHeading eyebrow={tr("Nos services", "Our services")} title={tr("Une porte d'entrée, quatre services spécialisés", "One front door, four specialized services")}
        text={tr("Chaque service a sa couleur, mais tous partagent la même conviction : personne ne devrait traverser seul les moments où la vie se fragilise.", "Each service has its own colour, but all share the same conviction: no one should go through life's fragile moments alone.")} />
      <Reveal>
        <Link to="/services/sias" data-testid="service-card-sias" className="group mt-12 grid gap-6 lg:grid-cols-12 items-center rounded-[2rem] bg-[#FDF6E7] border border-[#E9D3A5] p-7 sm:p-10 transition-[box-shadow,transform] duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_-20px_rgba(183,121,31,0.45)]">
          <div className="lg:col-span-8">
            <span className="eyebrow text-[#8A5A12]"><Icon name="DoorOpen" className="w-4 h-4" />{tr("Porte d'entrée", "Front door")} · {t(sias.subtitle)}</span>
            <h3 className="mt-3 text-2xl sm:text-3xl font-extrabold text-[#1B2A4A]">SIAS : {t(sias.lead)}</h3>
            <p className="mt-3 text-slate-700 leading-relaxed max-w-2xl">{tr("Vous n'avez pas besoin de connaître nos programmes avant de nous contacter. Le SIAS vous accueille, comprend votre situation et vous oriente vers le bon accompagnement.", "You don't need to know our programs before contacting us. SIAS welcomes you, understands your situation and guides you to the right support.")}</p>
          </div>
          <span className="lg:col-span-4 lg:justify-self-end inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#B7791F] text-white font-bold w-fit">{tr("Commencer avec le SIAS", "Start with SIAS")} <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" /></span>
        </Link>
      </Reveal>
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        {services.map((s, i) => <Reveal key={s.slug} delay={i * 0.06}><ServiceCard s={s} large /></Reveal>)}
      </div>
      <div className="mt-16 grid gap-6 lg:grid-cols-3 items-stretch">
        <div className="lg:pr-6">
          <span className="eyebrow text-[#B7791F]">{tr("Dispositifs du SIAS", "SIAS programs")}</span>
          <h3 className="mt-3 text-2xl font-bold text-[#1B2A4A]">{tr("La langue et le numérique, dans tous nos parcours", "Language and digital skills, in all our journeys")}</h3>
          <p className="mt-3 text-slate-600 leading-relaxed">{tr("Gérés par le SIAS, SILFA et Clic & Vie peuvent aussi s'ajouter à PASSERELLE et aux autres programmes.", "Run by SIAS, SILFA and Clic & Vie can also be added to PASSERELLE and the other programs.")}</p>
        </div>
        {programs.map((s) => <ServiceCard key={s.slug} s={s} />)}
      </div>
    </section>
  );
}

function CapTeaser() {
  const { t, tr } = useLang();
  return (
    <section className="bg-[#F3EEDF] grain">
      <div className="container-x py-20 lg:py-28 grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <SectionHeading eyebrow={tr("Notre approche", "Our approach")} title={tr("Le parcours CAP : de l'arrivée à la contribution", "The CAP journey: from arrival to contribution")}
            text={tr("Notre rôle n'est pas de faire entrer une personne dans un programme, mais de suivre son mouvement.", "Our role is not to fit people into a program, but to follow their movement.")} />
          <Link to="/qui-sommes-nous" data-testid="cap-learn-more" className="mt-8 inline-flex items-center gap-2 font-bold text-[#1B2A4A] link-underline">{tr("Qui sommes-nous", "About us")} <ArrowRight className="w-4 h-4" /></Link>
        </div>
        <ol className="lg:col-span-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {CAP.map((c, i) => (
            <Reveal key={i} delay={i * 0.07}>
              <li className="h-full rounded-2xl bg-white p-6 border border-[#E9E1C9]">
                <span className="text-3xl font-extrabold text-[#E5A93C]">0{i + 1}</span>
                <h3 className="mt-3 font-bold text-[#1B2A4A]">{t(c.title)}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{t(c.text)}</p>
              </li>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

export default function Home() {
  const { tr } = useLang();
  return (
    <>
      <Hero />
      <NeedsPicker />
      <ServicesSection />
      <CapTeaser />
      <section className="container-x py-20 lg:py-28">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <SectionHeading eyebrow={tr("Ateliers", "Workshops")} title={tr("Apprendre les règles du jeu, ensemble", "Learning the rules of the game, together")} />
          <Link to="/ateliers" data-testid="home-all-workshops" className="inline-flex items-center gap-2 font-bold text-[#1B2A4A] link-underline">{tr("Tous les ateliers", "All workshops")} <ArrowRight className="w-4 h-4" /></Link>
        </div>
        <div className="mt-12"><WorkshopGrid limit={3} /></div>
      </section>
      <section className="bg-[#1B2A4A] grain">
        <div className="container-x py-20 lg:py-24">
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white max-w-2xl">{tr("Il y a toujours une porte ouverte", "There is always an open door")}</h2>
          <div className="mt-10"><GetInvolved /></div>
        </div>
      </section>
    </>
  );
}
