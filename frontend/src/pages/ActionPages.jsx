import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CalendarCheck, HandHeart, Building2, Mail, Phone, MapPin, Heart, Loader2, Lock, CheckCircle2, XCircle } from "lucide-react";
import { api, errorMessage } from "../lib/api";
import { useLang } from "../lib/i18n";
import { PageHero } from "../components/site/PageBits";
import { RequestForm } from "../components/site/RequestForm";
import { CONTACT, DONATION_IMPACT } from "../content/site";

const money = (cents, lang) => new Intl.NumberFormat(lang === "en" ? "en-CA" : "fr-CA", { style: "currency", currency: "CAD" }).format((cents || 0) / 100);

export function ContactPage() {
  const { tr } = useLang();
  const [params, setParams] = useSearchParams();
  const tab = ["appointment", "volunteer", "partner"].includes(params.get("type")) ? params.get("type") : "appointment";
  const tabs = [
    { id: "appointment", icon: CalendarCheck, label: tr("Rendez-vous", "Appointment") },
    { id: "volunteer", icon: HandHeart, label: tr("Bénévole", "Volunteer") },
    { id: "partner", icon: Building2, label: tr("Partenaire", "Partner") },
  ];
  return (
    <>
      <PageHero eyebrow={tr("Nous joindre", "Contact")} title={tr("Parlons-en, simplement", "Let's talk, simply")}
        text={tr("Choisissez le motif de votre demande. Nous répondons rapidement, en français ou en anglais.", "Choose the reason for your request. We answer quickly, in French or English.")} />
      <section className="container-x py-16 grid gap-10 lg:grid-cols-12">
        <aside className="lg:col-span-4 space-y-4">
          {[{ icon: Mail, label: CONTACT.email, href: `mailto:${CONTACT.email}` }, { icon: Phone, label: CONTACT.phone, href: `tel:${CONTACT.tel}` }, { icon: MapPin, label: CONTACT.city }].map((c, i) => (
            <a key={c.label} href={c.href} className="flex items-center gap-4 rounded-2xl bg-white border border-slate-200 p-5 hover:border-[#1B2A4A]/30 transition-colors duration-200" data-testid={`contact-info-${i}`}>
              <span className="grid place-items-center w-11 h-11 rounded-xl bg-[#F3EEDF] text-[#1B2A4A]"><c.icon className="w-5 h-5" /></span>
              <span className="font-semibold text-[#1B2A4A] break-all">{c.label}</span>
            </a>
          ))}
          <p className="text-sm text-slate-500 px-1">{tr("En situation d'urgence, composez le 911.", "In an emergency, call 911.")}</p>
        </aside>
        <div className="lg:col-span-8">
          <div className="flex flex-wrap gap-2" role="tablist">
            {tabs.map((t) => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} data-testid={`contact-tab-${t.id}`} onClick={() => setParams({ type: t.id })}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold border transition-colors duration-200 ${tab === t.id ? "bg-[#1B2A4A] text-white border-[#1B2A4A]" : "bg-white text-[#1B2A4A] border-slate-300 hover:border-[#1B2A4A]"}`}>
                <t.icon className="w-4 h-4" />{t.label}
              </button>
            ))}
          </div>
          <div className="mt-6 rounded-3xl bg-white border border-slate-200 p-6 sm:p-10"><RequestForm key={tab} type={tab} /></div>
        </div>
      </section>
    </>
  );
}

export function DonatePage() {
  const { lang, tr, t } = useLang();
  const [choice, setChoice] = useState("don_50");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const presets = [25, 50, 100, 250];

  const donate = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/payments/checkout", { lookup_key: choice, origin_url: window.location.origin, lang });
      window.location.href = data.checkout_url;
    } catch (err) {
      setError(errorMessage(err, tr));
      setLoading(false);
    }
  };

  return (
    <>
      <PageHero eyebrow={tr("Faire un don", "Donate")} title={tr("Chaque don répare un lien de plus", "Every donation mends one more bond")}
        text={tr("Votre générosité permet à l'UCBH d'accueillir, d'écouter et d'accompagner gratuitement les familles de London.", "Your generosity lets UCBH welcome, listen to and support families in London, free of charge.")} />
      <section className="container-x py-16 grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-3xl bg-white border border-slate-200 p-6 sm:p-10" data-testid="donation-picker">
          <h2 className="text-xl font-bold text-[#1B2A4A]">{tr("Choisissez un montant (CAD)", "Choose an amount (CAD)")}</h2>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {presets.map((a) => (
              <button key={a} data-testid={`donation-preset-${a}`} onClick={() => setChoice(`don_${a}`)} aria-pressed={choice === `don_${a}`}
                className={`text-left rounded-2xl border-2 p-5 transition-[border-color,background-color] duration-200 ${choice === `don_${a}` ? "border-[#1B2A4A] bg-[#F3EEDF]" : "border-slate-200 hover:border-slate-400"}`}>
                <span className="block text-2xl font-extrabold text-[#1B2A4A]">{a} $</span>
                <span className="block mt-1 text-sm text-slate-600">{t(DONATION_IMPACT[a])}</span>
              </button>
            ))}
            <button data-testid="donation-custom" onClick={() => setChoice("don_libre")} aria-pressed={choice === "don_libre"}
              className={`sm:col-span-2 text-left rounded-2xl border-2 p-5 transition-[border-color,background-color] duration-200 ${choice === "don_libre" ? "border-[#1B2A4A] bg-[#F3EEDF]" : "border-slate-200 hover:border-slate-400"}`}>
              <span className="block text-lg font-extrabold text-[#1B2A4A]">{tr("Montant libre", "Custom amount")}</span>
              <span className="block mt-1 text-sm text-slate-600">{tr("Vous saisirez le montant de votre choix (minimum 5 $) sur la page de paiement sécurisée.", "You'll enter the amount of your choice (minimum $5) on the secure payment page.")}</span>
            </button>
          </div>
          {error && <p className="mt-5 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3" data-testid="donation-error">{error}</p>}
          <button onClick={donate} disabled={loading} data-testid="donation-submit-btn"
            className="mt-8 w-full inline-flex items-center justify-center gap-2 px-7 py-4 rounded-full bg-[#E5A93C] text-[#1B2A4A] font-extrabold hover:bg-[#d99a2b] disabled:opacity-60 transition-colors duration-200">
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Heart className="w-5 h-5" />}{tr("Donner par carte", "Donate by card")}
          </button>
          <p className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-500"><Lock className="w-3.5 h-3.5" />{tr("Paiement sécurisé par Stripe. Vous recevrez un courriel de remerciement (ce n'est pas un reçu fiscal officiel).", "Secure payment by Stripe. You'll receive a thank-you email (not an official tax receipt).")}</p>
        </div>
        <aside className="lg:col-span-5 space-y-5">
          <div className="rounded-3xl bg-[#1B2A4A] text-white p-8 grain">
            <p className="serif italic text-xl leading-relaxed">« {tr("Vous n'êtes pas seuls. Nous vous donnons les outils pour avancer ensemble.", "You are not alone. We give you the tools to move forward together.")} »</p>
            <p className="mt-4 text-sm text-white/60">PARENTALIS</p>
          </div>
          <div className="rounded-3xl bg-white border border-slate-200 p-8">
            <h3 className="font-bold text-[#1B2A4A]">{tr("Donner autrement", "Other ways to give")}</h3>
            <p className="mt-2 text-sm text-slate-600">{tr("Du temps plutôt que de l'argent ? Devenez bénévole au Café des Générations, au jardin M.A.Y.A ou dans nos ateliers.", "Time rather than money? Volunteer at the Café des Générations, the M.A.Y.A garden or our workshops.")}</p>
            <Link to="/contact?type=volunteer" data-testid="donate-volunteer-link" className="mt-4 inline-block text-sm font-bold text-[#1B2A4A] underline">{tr("Devenir bénévole", "Become a volunteer")}</Link>
          </div>
        </aside>
      </section>
    </>
  );
}

export function PaymentSuccess() {
  const { tr } = useLang();
  const [params] = useSearchParams();
  const sessionId = params.get("session_id");
  const [state, setState] = useState({ status: "checking" });

  useEffect(() => {
    if (!sessionId) { setState({ status: "error" }); return undefined; }
    let tries = 0;
    let timer;
    const poll = async () => {
      try {
        const { data } = await api.get(`/payments/status/${sessionId}`);
        if (data.payment_status === "paid") return setState({ status: "paid", amount: data.amount_cents });
        if (["expired", "failed"].includes(data.payment_status)) return setState({ status: "error" });
      } catch {
        return setState({ status: "error" });
      }
      if (++tries < 8) timer = setTimeout(poll, 2000);
      else setState({ status: "pending" });
    };
    poll();
    return () => clearTimeout(timer);
  }, [sessionId]);

  return (
    <section className="container-x py-24 max-w-xl text-center" data-testid="payment-result">
      {state.status === "checking" && <><Loader2 className="w-12 h-12 mx-auto animate-spin text-[#1B2A4A]" /><p className="mt-6 text-lg text-slate-600">{tr("Confirmation de votre don...", "Confirming your donation...")}</p></>}
      {state.status === "paid" && (
        <div data-testid="payment-success">
          <CheckCircle2 className="w-16 h-16 mx-auto text-emerald-600" />
          <h1 className="mt-6 text-4xl font-extrabold text-[#1B2A4A]">{tr("Merci du fond du cœur !", "Thank you from the bottom of our hearts!")}</h1>
          <p className="mt-4 text-lg text-slate-600">{tr(`Votre don de ${money(state.amount, "fr")} a bien été reçu. Un courriel de remerciement vous a été envoyé.`, `Your ${money(state.amount, "en")} donation has been received. A thank-you email is on its way.`)}</p>
        </div>
      )}
      {state.status === "pending" && <p className="text-lg text-slate-600" data-testid="payment-pending">{tr("Votre paiement est en cours de traitement. Vous recevrez un courriel dès sa confirmation.", "Your payment is being processed. You'll receive an email once it's confirmed.")}</p>}
      {state.status === "error" && <><XCircle className="w-14 h-14 mx-auto text-rose-600" /><p className="mt-6 text-lg text-slate-600" data-testid="payment-error">{tr("Nous n'avons pas pu confirmer ce paiement.", "We couldn't confirm this payment.")}</p></>}
      <Link to="/" className="mt-10 inline-flex px-6 py-3 rounded-full bg-[#1B2A4A] text-white font-bold" data-testid="payment-home-link">{tr("Retour à l'accueil", "Back to home")}</Link>
    </section>
  );
}

export function PaymentCancel() {
  const { tr } = useLang();
  return (
    <section className="container-x py-24 max-w-xl text-center" data-testid="payment-cancel">
      <h1 className="text-3xl font-extrabold text-[#1B2A4A]">{tr("Don annulé", "Donation cancelled")}</h1>
      <p className="mt-4 text-slate-600">{tr("Aucun montant n'a été prélevé. Vous pouvez réessayer quand vous voulez.", "No amount was charged. You can try again whenever you like.")}</p>
      <Link to="/don" className="mt-8 inline-flex px-6 py-3 rounded-full bg-[#1B2A4A] text-white font-bold" data-testid="payment-retry-link">{tr("Revenir aux dons", "Back to donations")}</Link>
    </section>
  );
}

export function NotFound() {
  const { tr } = useLang();
  return (
    <section className="container-x py-24 text-center">
      <h1 className="text-4xl font-extrabold text-[#1B2A4A]">{tr("Page introuvable", "Page not found")}</h1>
      <Link to="/" className="mt-8 inline-flex px-6 py-3 rounded-full bg-[#1B2A4A] text-white font-bold">{tr("Retour à l'accueil", "Back to home")}</Link>
    </section>
  );
}
