import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../ui/dialog";
import { errorMessage } from "../../lib/api";
import { submitRequest } from "../../lib/centrale";
import { useLang, formatDate } from "../../lib/i18n";
import { Field, TextInput, TextArea, SelectInput, SubmitButton, SuccessCard, ConsentBox } from "./RequestForm";

export function RegisterDialog({ workshop, sessionId = "", open, onOpenChange }) {
  const { lang, tr, pick } = useLang();
  const [form, setForm] = useState({ name: "", email: "", phone: "", message: "", session_id: sessionId });
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const change = (o) => {
    if (!o) { setDone(false); setError(""); }
    onOpenChange(o);
  };
  const firstSession = workshop?.sessions?.[0]?.id || "";
  const [lastWorkshop, setLastWorkshop] = useState(null);
  if (workshop && workshop.id !== lastWorkshop) {
    setLastWorkshop(workshop.id);
    setForm((f) => ({ ...f, session_id: sessionId || firstSession }));
  }

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const s = (workshop.sessions || []).find((x) => x.id === form.session_id);
      const data = await submitRequest({ ...form, type: "registration", workshop_id: workshop.id, lang },
        { workshopTitle: workshop.title_fr, sessionLabel: s ? `${formatDate(s.starts_at, "fr")} · ${s.location_fr || ""}` : "", sessionDate: s?.starts_at?.slice(0, 16) || "" });
      setDone(data.waitlisted ? "waitlist" : true);
    } catch (err) {
      setError(errorMessage(err, tr));
    } finally {
      setLoading(false);
    }
  };

  if (!workshop) return null;
  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto bg-[#FAF9F5]" data-testid="register-dialog">
        <DialogHeader>
          <DialogTitle className="text-xl text-[#1B2A4A]">{pick(workshop, "title")}</DialogTitle>
          <DialogDescription>{tr("Inscription gratuite. Vous recevrez un courriel de confirmation.", "Free registration. You will receive a confirmation email.")}</DialogDescription>
        </DialogHeader>
        {done === "waitlist" ? (
          <SuccessCard testId="register-waitlist" title={tr("Vous êtes sur la liste d'attente", "You are on the waiting list")}
            text={tr("Cette séance est complète. Nous vous écrirons dès qu'une place se libère.", "This session is full. We will write to you as soon as a seat frees up.")} />
        ) : done ? (
          <SuccessCard testId="register-success" title={tr("Inscription reçue !", "Registration received!")}
            text={tr("Un courriel de confirmation vous a été envoyé. À bientôt !", "A confirmation email has been sent to you. See you soon!")} />
        ) : (
          <form onSubmit={submit} className="grid gap-4" data-testid="register-form">
            <Field label={tr("Date", "Date")}>
              <SelectInput value={form.session_id} onChange={set("session_id")} data-testid="register-session-select">
                <option value="">{tr("Me prévenir des prochaines dates", "Notify me of upcoming dates")}</option>
                {(workshop.sessions || []).map((s) => (
                  <option key={s.id} value={s.id}>{formatDate(s.starts_at, lang)} · {pick(s, "location")}{s.seats_left !== undefined ? ` · ${s.seats_left > 0 ? tr(`${s.seats_left} place(s) restante(s)`, `${s.seats_left} seat(s) left`) : tr("complet, liste d'attente", "full, waiting list")}` : ""}</option>
                ))}
              </SelectInput>
              {(() => { const cur = (workshop.sessions || []).find((x) => x.id === form.session_id); return cur?.seats_left !== undefined && (
                <p className={`mt-1 text-xs font-semibold ${cur.seats_left > 0 ? "text-emerald-700" : "text-amber-700"}`} data-testid="register-seat-status">
                  {cur.seats_left > 0 ? tr(`${cur.seats_left} place(s) restante(s)`, `${cur.seats_left} seat(s) left`) : tr("Séance complète : vous serez inscrit(e) sur la liste d'attente.", "Session full: you will be added to the waiting list.")}
                </p>); })()}
            </Field>
            <Field label={tr("Nom complet", "Full name")} required>
              <TextInput required minLength={2} value={form.name} onChange={set("name")} data-testid="register-name-input" />
            </Field>
            <Field label={tr("Courriel", "Email")} required>
              <TextInput type="email" required value={form.email} onChange={set("email")} data-testid="register-email-input" />
            </Field>
            <Field label={tr("Téléphone", "Phone")}>
              <TextInput type="tel" value={form.phone} onChange={set("phone")} data-testid="register-phone-input" />
            </Field>
            <Field label={tr("Une question ou un besoin particulier ?", "Any question or special need?")}>
              <TextArea rows={3} value={form.message} onChange={set("message")} data-testid="register-message-input" />
            </Field>
            {error && <p data-testid="register-error" className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">{error}</p>}
            <ConsentBox testId="register-consent-checkbox" />
            <SubmitButton loading={loading} testId="register-submit-btn">{tr("Confirmer mon inscription", "Confirm my registration")}</SubmitButton>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
