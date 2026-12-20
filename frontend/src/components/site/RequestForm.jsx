import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Loader2 } from "lucide-react";
import { errorMessage, PHONE, EMAIL } from "../../lib/api";
import { submitRequest, prefetchCentraleToken, formsAvailable } from "../../lib/centrale";
import { useLang } from "../../lib/i18n";
import { SERVICES } from "../../content/services";

const inputCls = "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-[#1B2A4A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1B2A4A]/30 focus:border-[#1B2A4A] transition-[border-color,box-shadow]";

export function Field({ label, children, required }) {
  return (
    <label className="block">
      <span className="block text-sm font-semibold text-[#1B2A4A] mb-1.5">{label}{required && <span className="text-rose-600"> *</span>}</span>
      {children}
    </label>
  );
}

export const TextInput = (props) => <input className={inputCls} {...props} />;
export const TextArea = (props) => <textarea rows={4} className={inputCls} {...props} />;
export const SelectInput = ({ children, ...props }) => <select className={inputCls} {...props}>{children}</select>;

export function SuccessCard({ title, text, onReset, testId = "form-success" }) {
  const { tr } = useLang();
  return (
    <div data-testid={testId} className="rounded-3xl border border-emerald-200 bg-emerald-50 p-8 text-center">
      <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
      <h3 className="mt-4 text-xl font-bold text-[#1B2A4A]">{title}</h3>
      <p className="mt-2 text-slate-600">{text}</p>
      {onReset && <button data-testid="form-reset-btn" onClick={onReset} className="mt-6 text-sm font-bold text-[#1B2A4A] underline">{tr("Envoyer une autre demande", "Send another request")}</button>}
    </div>
  );
}

export function ConsentBox({ testId = "consent-checkbox", className = "" }) {
  const { tr } = useLang();
  useEffect(() => { prefetchCentraleToken(); }, []);
  const { data: online } = useQuery({ queryKey: ["forms-available"], queryFn: formsAvailable, staleTime: 60_000, retry: 0 });
  return (
    <>
      {online === false && (
        <p role="status" className={`rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 ${className}`} data-testid="form-unavailable-notice">
          {tr(`Les formulaires en ligne sont temporairement indisponibles. Pour toute demande, appelez le ${PHONE} ou écrivez à ${EMAIL}.`, `Online forms are temporarily unavailable. For any request, call ${PHONE} or write to ${EMAIL}.`)}
        </p>
      )}
      <label className={`flex items-start gap-3 text-sm text-slate-700 ${className}`}>
        <input type="checkbox" required className="mt-1 w-4 h-4" data-testid={testId} />
        <span>{tr("J'accepte que l'UCBH utilise ces renseignements uniquement pour répondre à ma demande.", "I agree that UCBH may use this information only to respond to my request.")}</span>
      </label>
    </>
  );
}

export function SubmitButton({ loading, children, testId }) {
  return (
    <button type="submit" disabled={loading} data-testid={testId}
      className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-7 py-3.5 rounded-full bg-[#1B2A4A] text-white font-bold hover:bg-[#0F1A30] disabled:opacity-60 transition-colors duration-200">
      {loading && <Loader2 className="w-4 h-4 animate-spin" />}{children}
    </button>
  );
}

const EMPTY = { name: "", email: "", phone: "", service: "", language: "", availability: "", organization: "", message: "" };

export function RequestForm({ type = "appointment", defaultService = "" }) {
  const { lang, tr, t } = useLang();
  const [form, setForm] = useState({ ...EMPTY, service: defaultService });
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await submitRequest({ ...form, type, lang });
      setDone(true);
    } catch (err) {
      setError(errorMessage(err, tr));
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return <SuccessCard testId={`${type}-form-success`}
      title={tr("Merci, votre demande est bien reçue", "Thank you, your request has been received")}
      text={tr("Notre équipe vous répond rapidement, en français ou en anglais.", "Our team will get back to you shortly, in French or English.")}
      onReset={() => { setForm({ ...EMPTY, service: defaultService }); setDone(false); }} />;
  }

  return (
    <form onSubmit={submit} data-testid={`${type}-form`} className="grid gap-5 sm:grid-cols-2">
      <Field label={tr("Nom complet", "Full name")} required>
        <TextInput required minLength={2} value={form.name} onChange={set("name")} data-testid={`${type}-name-input`} autoComplete="name" />
      </Field>
      {type === "partner" ? (
        <Field label={tr("Organisme", "Organization")}>
          <TextInput value={form.organization} onChange={set("organization")} data-testid="partner-organization-input" />
        </Field>
      ) : (
        <Field label={tr("Téléphone", "Phone")}>
          <TextInput type="tel" value={form.phone} onChange={set("phone")} data-testid={`${type}-phone-input`} autoComplete="tel" />
        </Field>
      )}
      <div className={type === "partner" ? "" : "sm:col-span-2"}>
        <Field label={tr("Courriel", "Email")} required>
          <TextInput type="email" required value={form.email} onChange={set("email")} data-testid={`${type}-email-input`} autoComplete="email" />
        </Field>
      </div>
      {type === "partner" && (
        <Field label={tr("Téléphone", "Phone")}>
          <TextInput type="tel" value={form.phone} onChange={set("phone")} data-testid="partner-phone-input" />
        </Field>
      )}
      {type === "appointment" && (
        <>
          <Field label={tr("Service souhaité", "Service")}>
            <SelectInput value={form.service} onChange={set("service")} data-testid="appointment-service-select">
              <option value="">{tr("Je ne sais pas encore", "I'm not sure yet")}</option>
              {SERVICES.map((s) => <option key={s.slug} value={s.slug}>{t(s.name)}</option>)}
              <option value="ateliers">{tr("Un atelier", "A workshop")}</option>
            </SelectInput>
          </Field>
          <Field label={tr("Langue préférée", "Preferred language")}>
            <SelectInput value={form.language} onChange={set("language")} data-testid="appointment-language-select">
              <option value="">{tr("Indifférent", "No preference")}</option>
              <option value="fr">Français</option>
              <option value="en">English</option>
              <option value="es">Español (PARENTALIS)</option>
              <option value="ar">العربية (PARENTALIS)</option>
            </SelectInput>
          </Field>
        </>
      )}
      {type !== "partner" && (
        <div className="sm:col-span-2">
          <Field label={tr("Vos disponibilités", "Your availability")}>
            <TextInput value={form.availability} onChange={set("availability")} data-testid={`${type}-availability-input`}
              placeholder={tr("Ex. : mardi matin, en soirée après 18 h", "E.g. Tuesday morning, evenings after 6 pm")} />
          </Field>
        </div>
      )}
      <div className="sm:col-span-2">
        <Field label={type === "volunteer" ? tr("Ce que vous aimeriez faire", "What you would like to do") : type === "partner" ? tr("Votre projet de collaboration", "Your collaboration idea") : tr("Votre message", "Your message")}>
          <TextArea value={form.message} onChange={set("message")} data-testid={`${type}-message-input`}
            placeholder={type === "volunteer" ? tr("Accueil, ateliers, traduction, événements, jardin...", "Welcome desk, workshops, translation, events, garden...") : tr("Quelques mots sur votre situation (facultatif)", "A few words about your situation (optional)")} />
        </Field>
      </div>
      {error && <p data-testid={`${type}-form-error`} className="sm:col-span-2 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">{error}</p>}
      <ConsentBox testId={`${type}-consent-checkbox`} className="sm:col-span-2" />
      <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center gap-4">
        <SubmitButton loading={loading} testId={`${type}-submit-btn`}>
          {type === "appointment" ? tr("Demander un rendez-vous", "Request an appointment") : type === "volunteer" ? tr("Proposer mon aide", "Offer my help") : tr("Envoyer", "Send")}
        </SubmitButton>
        <p className="text-xs text-slate-500">{tr("Confidentiel. Vos informations servent uniquement à vous répondre.", "Confidential. Your information is only used to reply to you.")}</p>
      </div>
    </form>
  );
}
