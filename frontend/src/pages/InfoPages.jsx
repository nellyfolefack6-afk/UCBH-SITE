import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "../components/ui/accordion";
import { api } from "../lib/api";
import { useLang } from "../lib/i18n";
import { PageHero } from "../components/site/PageBits";
import { Reveal, SectionHeading } from "../components/site/Reveal";
import { Icon } from "../components/site/Icon";
import { VALUES, AUDIENCES, CAP, FAQ, FUNDERS, COLLABS, CONTACT } from "../content/site";
import { IMG } from "../content/services";

export function AboutPage() {
  const { t, tr } = useLang();
  return (
    <>
      <PageHero eyebrow={tr("Qui sommes-nous", "About us")} title={tr("Brisé mais pas perdu", "Broken, but never lost")}
        text={tr("Personne ne devrait traverser seul les moments où la vie se fragilise.", "No one should go through life's fragile moments alone.")} />
      <section className="container-x py-20 grid gap-12 lg:grid-cols-12 items-center">
        <div className="lg:col-span-7 space-y-5 text-base md:text-lg text-slate-700 leading-relaxed">
          <p>{tr("L'UCBH est née d'une conviction simple : derrière chaque statistique d'exclusion, il y a une personne qui a besoin d'être écoutée, comprise et accompagnée. Nous intervenons là où les trajectoires se fragilisent, quand le travail, la famille ou l'inclusion sociale vacillent, et nous restons présents avant, pendant et après.",
            "UCBH was born from a simple conviction: behind every exclusion statistic, there is a person who needs to be heard, understood and supported. We step in where life paths become fragile, when work, family or social inclusion falter, and we stay present before, during and after.")}</p>
          <p>{tr("Notre mission : accompagner les personnes en rupture afin de prévenir les crises, soutenir les transitions et favoriser une inclusion durable. Nous croyons que les cultures d'origine sont des forces, et que le but de l'accompagnement est qu'il devienne un jour inutile.",
            "Our mission: support people facing a breakdown in order to prevent crises, support transitions and foster lasting inclusion. We believe cultures of origin are strengths, and that the goal of support is that one day it is no longer needed.")}</p>
          <p className="font-semibold text-[#1B2A4A]">{tr("Nous ne remplaçons aucun service existant : nous comblons les écarts entre eux.", "We don't replace any existing service: we fill the gaps between them.")}</p>
        </div>
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-[2rem] bg-white border border-slate-200 p-6"><img src="/brand/ucbh-logo.svg" alt="Logo UCBH : Unité Communautaire pour le Bien-être Holistique" className="block w-full h-auto" data-testid="about-logo" /></div>
          <div className="rounded-[2rem] overflow-hidden"><img src={IMG.meeting} alt="" loading="lazy" className="block w-full h-auto" /></div>
        </div>
      </section>
      <section className="bg-white border-y border-slate-200">
        <div className="container-x py-20">
          <SectionHeading eyebrow={tr("Nos valeurs", "Our values")} title={tr("Ce qui guide chaque accompagnement", "What guides every accompaniment")} />
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {VALUES.map((v, i) => (
              <Reveal key={i} delay={i * 0.05}><div className="h-full rounded-3xl bg-[#FAF9F5] border border-slate-200 p-6"><Icon name={v.icon} className="w-6 h-6 text-[#B7791F]" /><h3 className="mt-4 font-bold text-[#1B2A4A]">{t(v.title)}</h3><p className="mt-2 text-sm text-slate-600 leading-relaxed">{t(v.text)}</p></div></Reveal>
            ))}
          </div>
        </div>
      </section>
      <section className="container-x py-20">
        <SectionHeading eyebrow={tr("Le parcours CAP", "The CAP journey")} title={tr("Cinq étapes, à votre rythme", "Five steps, at your pace")} />
        <ol className="mt-10 grid gap-4 sm:grid-cols-5">
          {CAP.map((c, i) => (
            <li key={i} className="border-t-4 border-[#E5A93C] pt-5"><span className="text-sm font-bold text-[#B7791F]">0{i + 1}</span><h3 className="mt-1 text-lg font-bold text-[#1B2A4A]">{t(c.title)}</h3><p className="mt-2 text-sm text-slate-600">{t(c.text)}</p></li>
          ))}
        </ol>
      </section>
      <section className="bg-[#F3EEDF] grain">
        <div className="container-x py-20">
          <SectionHeading eyebrow={tr("Pour qui", "For whom")} title={tr("Toute personne qui traverse une période de fragilité", "Anyone going through a fragile period")} />
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {AUDIENCES.map((a, i) => (
              <div key={i} className="rounded-3xl bg-white p-6 border border-[#E9E1C9] flex gap-4"><Icon name={a.icon} className="w-6 h-6 shrink-0 text-[#1B2A4A]" /><div><h3 className="font-bold text-[#1B2A4A]">{t(a.title)}</h3><p className="mt-1 text-sm text-slate-600">{t(a.text)}</p></div></div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

export function PartnersPage() {
  const { t, tr } = useLang();
  const List = ({ items }) => (
    <ul className="mt-6 grid gap-4 sm:grid-cols-3">
      {items.map((p, i) => (
        <li key={i} className="rounded-3xl bg-white border border-slate-200 p-7">{p.logo && <div className="h-24 mb-4 rounded-2xl bg-black flex items-center justify-center p-3 overflow-hidden"><img src={p.logo} alt={`Logo ${p.name}`} loading="lazy" className="max-h-[72px] w-auto max-w-full object-contain" /></div>}<p className="font-bold text-[#1B2A4A] text-lg">{typeof p.name === "string" ? p.name : t(p.name)}</p><p className="mt-1 text-sm text-slate-500">{t(p.note)}</p></li>
      ))}
    </ul>
  );
  return (
    <>
      <PageHero eyebrow={tr("Partenaires", "Partners")} title={tr("Construire ensemble", "Building together")}
        text={tr("L'UCBH travaille en complémentarité avec les organismes, employeurs et bailleurs de fonds de la région et de la province.", "UCBH works hand in hand with organizations, employers and funders across the region and the province.")} />
      <section className="container-x py-20 space-y-16">
        <div><h2 className="text-2xl font-bold text-[#1B2A4A]">{tr("Ils soutiennent nos projets", "They support our projects")}</h2><List items={FUNDERS} /></div>
        <div><h2 className="text-2xl font-bold text-[#1B2A4A]">{tr("Nos collaborations", "Our collaborations")}</h2><List items={COLLABS} /></div>
        <div className="rounded-3xl bg-[#1B2A4A] p-10 sm:p-14 text-white flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div><h2 className="text-2xl font-bold">{tr("Votre organisme partage nos valeurs ?", "Does your organization share our values?")}</h2><p className="mt-2 text-white/70">{tr("Référencement, milieux d'immersion SILFA, financement, ateliers : parlons-en.", "Referrals, SILFA immersion settings, funding, workshops: let's talk.")}</p></div>
          <Link to="/contact?type=partner" data-testid="partners-cta" className="inline-flex items-center gap-2 px-7 py-4 rounded-full bg-[#E5A93C] text-[#1B2A4A] font-bold shrink-0">{tr("Devenir partenaire", "Become a partner")} <ArrowRight className="w-4 h-4" /></Link>
        </div>
      </section>
    </>
  );
}

export function FaqPage() {
  const { t, tr } = useLang();
  return (
    <>
      <PageHero eyebrow="FAQ" title={tr("Vos questions, nos réponses", "Your questions, our answers")} />
      <section className="container-x py-20 max-w-3xl">
        <Accordion type="single" collapsible className="space-y-3">
          {FAQ.map((f, i) => (
            <AccordionItem key={i} value={`q${i}`} className="rounded-2xl bg-white border border-slate-200 px-6" data-testid={`faq-item-${i}`}>
              <AccordionTrigger className="text-left font-bold text-[#1B2A4A] hover:no-underline">{t(f.q)}</AccordionTrigger>
              <AccordionContent className="text-slate-600 leading-relaxed text-base">{t(f.a)}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
        <p className="mt-10 text-slate-600">{tr("Vous ne trouvez pas votre réponse ?", "Can't find your answer?")} <Link to="/contact" className="font-bold text-[#1B2A4A] underline">{tr("Écrivez-nous", "Write to us")}</Link> · <a href={`tel:${CONTACT.tel}`} className="font-bold text-[#1B2A4A]">{CONTACT.phone}</a></p>
      </section>
    </>
  );
}

export function JobsPage() {
  const { tr, pick } = useLang();
  const { data: jobs = [], isLoading, isError: jobsOffline } = useQuery({ queryKey: ["jobs"], queryFn: async () => (await api.get("/jobs")).data });
  const kind = { emploi: tr("Emploi", "Job"), etudiant: tr("Emploi étudiant", "Student job"), benevolat: tr("Bénévolat", "Volunteer"), stage: tr("Stage", "Internship"), consultant: tr("Consultant·e", "Consultant") };
  return (
    <>
      <PageHero eyebrow={tr("Emplois", "Careers")} title={tr("Rejoindre l'équipe UCBH", "Join the UCBH team")}
        text={tr("Emplois, emplois étudiants, stages et bénévolat : contribuez à une mission qui a du sens.", "Jobs, student jobs, internships and volunteering: contribute to a meaningful mission.")} />
      <section className="container-x py-20 max-w-4xl">
        {jobsOffline && <p className="mb-6 rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900" data-testid="jobs-offline-notice">{tr("La liste des offres est momentanément indisponible. Écrivez-nous à ucbh.equipe@gmail.com pour connaître les postes ouverts.", "The list of openings is temporarily unavailable. Write to ucbh.equipe@gmail.com to learn about open positions.")}</p>}
        {!isLoading && jobs.length > 0 && (
          <div className="space-y-5 mb-14">
            {jobs.map((j) => (
              <article key={j.id} className="rounded-3xl bg-white border border-slate-200 p-8" data-testid={`job-card-${j.id}`}>
                <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#B7791F]">{kind[j.kind]}</span>
                <h2 className="mt-2 text-xl font-bold text-[#1B2A4A]">{pick(j, "title")}</h2>
                <p className="mt-3 text-slate-600 leading-relaxed whitespace-pre-line">{pick(j, "description")}</p>
                {j.deadline && <p className="mt-4 text-sm text-slate-500">{tr("Date limite", "Deadline")} : {j.deadline}</p>}
                <a href={`mailto:${CONTACT.email}?subject=${encodeURIComponent(pick(j, "title"))}`} className="mt-5 inline-flex px-6 py-3 rounded-full bg-[#1B2A4A] text-white font-bold text-sm" data-testid={`job-apply-${j.id}`}>{tr("Postuler par courriel", "Apply by email")}</a>
              </article>
            ))}
          </div>
        )}
        <div className="rounded-3xl bg-[#F3EEDF] p-8 sm:p-10" data-testid="jobs-spontaneous">
          <h2 className="text-xl font-bold text-[#1B2A4A]">{jobs.length ? tr("Candidature spontanée", "Spontaneous application") : tr("Aucune offre ouverte pour le moment", "No open positions right now")}</h2>
          <p className="mt-2 text-slate-700">{tr("Envoyez votre CV et quelques mots sur vous : nous gardons les candidatures pour les prochains postes. Vous pouvez aussi nous rejoindre comme bénévole dès maintenant.", "Send your resume and a few words about yourself: we keep applications for upcoming positions. You can also join us as a volunteer right now.")}</p>
          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <a href={`mailto:${CONTACT.email}`} className="inline-flex justify-center px-6 py-3 rounded-full bg-[#1B2A4A] text-white font-bold text-sm">{CONTACT.email}</a>
            <Link to="/contact?type=volunteer" data-testid="jobs-volunteer-link" className="inline-flex justify-center px-6 py-3 rounded-full border-2 border-[#1B2A4A]/20 font-bold text-sm text-[#1B2A4A]">{tr("Devenir bénévole", "Become a volunteer")}</Link>
          </div>
        </div>
      </section>
    </>
  );
}
