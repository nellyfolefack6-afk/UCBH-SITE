import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { errorMessage } from "../../lib/api";
import { submitRequest, declicSessions } from "../../lib/centrale";
import { useLang, formatDate } from "../../lib/i18n";
import { Field, TextInput, TextArea, SelectInput, SuccessCard, SubmitButton, ConsentBox } from "./RequestForm";
import { RELAIS } from "../../content/teva";

function useSubmit(type) {
  const { lang, tr } = useLang();
  const [state, setState] = useState({ loading: false, done: false, error: "" });
  const qc = useQueryClient();
  const submit = async (payload, ctx) => {
    setState({ loading: true, done: false, error: "" });
    try {
      const data = await submitRequest({ ...payload, type, lang }, ctx);
      setState({ loading: false, done: data.waitlisted ? "waitlist" : true, error: "" });
      qc.invalidateQueries({ queryKey: ["declic-sessions"] });
    } catch (err) {
      setState({ loading: false, done: false, error: errorMessage(err, tr) });
    }
  };
  return [state, submit, () => setState({ loading: false, done: false, error: "" })];
}

function Contact({ form, set, tr, prefix }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label={tr("Courriel", "Email")} required><TextInput type="email" required value={form.email} onChange={set("email")} data-testid={`${prefix}-email-input`} /></Field>
      <Field label={tr("Téléphone", "Phone")}><TextInput value={form.phone} onChange={set("phone")} data-testid={`${prefix}-phone-input`} /></Field>
    </div>
  );
}

const useForm = (init) => {
  const [form, setForm] = useState(init);
  return [form, (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value })), () => setForm(init)];
};

const Err = ({ msg }) => msg ? <p className="text-sm text-rose-600" data-testid="form-error">{msg}</p> : null;
const success = (tr) => [tr("Demande reçue", "Request received"), tr("Merci ! Le SIAS vous contactera rapidement pour la suite.", "Thank you! SIAS will contact you shortly.")];

export function DeclicForm() {
  const { tr, lang, pick } = useLang();
  const [form, set, reset] = useForm({ name: "", email: "", phone: "", child_name: "", grade: "", availability: "", message: "", session_id: "" });
  const [st, submit, again] = useSubmit("declic");
  const { data: sessions = [] } = useQuery({ queryKey: ["declic-sessions"], queryFn: declicSessions });
  const cur = sessions.find((x) => x.id === form.session_id);
  if (st.done === "waitlist") return <SuccessCard title={tr("Liste d'attente", "Waiting list")} text={tr("Cette séance est complète. Votre enfant est sur la liste d'attente ; le SIAS vous écrira dès qu'une place se libère.", "This session is full. Your child is on the waiting list; SIAS will write to you as soon as a seat frees up.")} onReset={() => { reset(); again(); }} testId="declic-waitlist" />;
  if (st.done) { const [t1, t2] = success(tr); return <SuccessCard title={t1} text={t2} onReset={() => { reset(); again(); }} testId="declic-success" />; }
  return (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); submit(cur?.centrale ? { ...form, session_id: "" } : form, cur ? { sessionLabel: `${formatDate(cur.starts_at, "fr")} · ${cur.location_fr || ""}`, sessionDate: cur.starts_at.slice(0, 16), activityId: cur.centrale ? cur.id : undefined } : {}); }} data-testid="declic-form">
      <Field label={tr("Nom du parent ou tuteur", "Parent or guardian name")} required><TextInput required minLength={2} value={form.name} onChange={set("name")} data-testid="declic-name-input" /></Field>
      <Contact form={form} set={set} tr={tr} prefix="declic" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={tr("Prénom de l'enfant", "Child's first name")} required><TextInput required value={form.child_name} onChange={set("child_name")} data-testid="declic-child-input" /></Field>
        <Field label={tr("Année scolaire", "Grade")} required>
          <SelectInput required value={form.grade} onChange={set("grade")} data-testid="declic-grade-select">
            <option value="">{tr("Choisir", "Choose")}</option>
            {[1, 2, 3, 4, 5, 6, 7].map((g) => <option key={g} value={`${g}`}>{tr(`${g}${g === 1 ? "re" : "e"} année`, `Grade ${g}`)}</option>)}
          </SelectInput>
        </Field>
      </div>
      {sessions.length > 0 && (
        <Field label={tr("Séance DÉCLIC", "DÉCLIC session")}>
          <SelectInput value={form.session_id} onChange={set("session_id")} data-testid="declic-session-select">
            <option value="">{tr("Pas de date précise, me recontacter", "No specific date, contact me")}</option>
            {sessions.map((x) => <option key={x.id} value={x.id}>{formatDate(x.starts_at, lang)} · {pick(x, "location")}</option>)}
          </SelectInput>
          {cur?.seats_left !== undefined && <p className={`mt-1 text-xs font-semibold ${cur.seats_left > 0 ? "text-emerald-700" : "text-amber-700"}`} data-testid="declic-seat-status">{cur.seats_left > 0 ? tr(`${cur.seats_left} place(s) restante(s)`, `${cur.seats_left} seat(s) left`) : tr("Séance complète : inscription sur liste d'attente.", "Session full: waiting list.")}</p>}
        </Field>
      )}
      <Field label={tr("Périodes souhaitées (congés, fins de semaine…)", "Preferred periods (breaks, weekends…)")}><TextInput value={form.availability} onChange={set("availability")} data-testid="declic-availability-input" /></Field>
      <Field label={tr("Message", "Message")}><TextArea value={form.message} onChange={set("message")} data-testid="declic-message-input" /></Field>
      <Err msg={st.error} />
      <ConsentBox testId="declic-consent-checkbox" />
      <SubmitButton loading={st.loading} testId="declic-submit-btn">{tr("Inscrire mon enfant", "Register my child")}</SubmitButton>
    </form>
  );
}

export function JeexForm() {
  const { tr } = useLang();
  const [form, set, reset] = useForm({ name: "", email: "", phone: "", grade: "", situation: "", message: "" });
  const [st, submit, again] = useSubmit("jeex");
  if (st.done) { const [t1, t2] = success(tr); return <SuccessCard title={t1} text={t2} onReset={() => { reset(); again(); }} testId="jeex-success" />; }
  return (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); submit(form); }} data-testid="jeex-form">
      <Field label={tr("Nom complet", "Full name")} required><TextInput required minLength={2} value={form.name} onChange={set("name")} data-testid="jeex-name-input" /></Field>
      <Contact form={form} set={set} tr={tr} prefix="jeex" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={tr("Âge ou année scolaire", "Age or grade")}><TextInput value={form.grade} onChange={set("grade")} data-testid="jeex-grade-input" /></Field>
        <Field label={tr("Situation actuelle", "Current situation")}>
          <SelectInput value={form.situation} onChange={set("situation")} data-testid="jeex-situation-select">
            <option value="">{tr("Choisir", "Choose")}</option>
            <option value="scolarise">{tr("Scolarisé", "In school")}</option>
            <option value="descolarise">{tr("Déscolarisé", "Out of school")}</option>
            <option value="en_emploi">{tr("En emploi", "Employed")}</option>
            <option value="reorientation">{tr("En réorientation", "Changing direction")}</option>
          </SelectInput>
        </Field>
      </div>
      <Field label={tr("Ce que vous aimeriez explorer", "What you'd like to explore")}><TextArea value={form.message} onChange={set("message")} data-testid="jeex-message-input" /></Field>
      <Err msg={st.error} />
      <ConsentBox testId="jeex-consent-checkbox" />
      <SubmitButton loading={st.loading} testId="jeex-submit-btn">{tr("Demander un accompagnement", "Ask for support")}</SubmitButton>
    </form>
  );
}

export function RelaisForm() {
  const { tr, t } = useLang();
  const [params] = useSearchParams();
  const initKind = RELAIS.actions.some((a) => a.kind === params.get("objet")) ? params.get("objet") : "relais";
  const [form, set, reset] = useForm({ name: "", email: "", phone: "", organization: "", role: "", relais_kind: initKind, consent_confirmed: false, student_info: "", message: "" });
  const [st, submit, again] = useSubmit("relais");
  if (st.done) return <SuccessCard title={tr("Demande transmise", "Request sent")} text={tr("Merci. Le SIAS communiquera avec vous pour la suite. Aucun renseignement sur l'élève n'est transmis sans autorisation.", "Thank you. SIAS will contact you. No student information is shared without authorization.")} onReset={() => { reset(); again(); }} testId="relais-success" />;
  const forStudent = form.relais_kind === "relais";
  return (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); submit({ ...form, student_info: forStudent && form.consent_confirmed ? form.student_info : "" }); }} data-testid="relais-form">
      <Field label={tr("Objet de la demande", "Request type")} required>
        <SelectInput value={form.relais_kind} onChange={set("relais_kind")} data-testid="relais-kind-select">
          {RELAIS.actions.map((a) => <option key={a.kind} value={a.kind}>{t(a.label)}</option>)}
        </SelectInput>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={tr("Nom du professionnel", "Professional's name")} required><TextInput required minLength={2} value={form.name} onChange={set("name")} data-testid="relais-name-input" /></Field>
        <Field label={tr("Fonction", "Role")}><TextInput placeholder={tr("Enseignant, direction, TES…", "Teacher, principal, counsellor…")} value={form.role} onChange={set("role")} data-testid="relais-role-input" /></Field>
      </div>
      <Field label={tr("Établissement scolaire", "School")} required><TextInput required minLength={2} value={form.organization} onChange={set("organization")} data-testid="relais-school-input" /></Field>
      <Contact form={form} set={set} tr={tr} prefix="relais" />
      {forStudent && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 grid gap-3">
          <label className="flex items-start gap-3 text-sm text-[#1B2A4A]">
            <input type="checkbox" checked={form.consent_confirmed} onChange={set("consent_confirmed")} className="mt-1 w-4 h-4" data-testid="relais-consent-checkbox" />
            <span><ShieldCheck className="w-4 h-4 inline mr-1 text-amber-700" />{tr("Je confirme que les autorisations nécessaires (parents ou tuteurs, ou élève majeur) ont été obtenues avant toute transmission de renseignements personnels sur l'élève.", "I confirm that the necessary authorizations (parents or guardians, or the adult student) have been obtained before sharing any personal information about the student.")}</span>
          </label>
          {form.consent_confirmed ? (
            <Field label={tr("Renseignements sur l'élève (année, besoins, disponibilités)", "Student information (grade, needs, availability)")}><TextArea value={form.student_info} onChange={set("student_info")} data-testid="relais-student-input" /></Field>
          ) : <p className="text-xs text-amber-900" data-testid="relais-no-consent-note">{tr("Sans cette confirmation, ne transmettez aucun renseignement permettant d'identifier l'élève. Le SIAS vous recontactera.", "Without this confirmation, do not share any information that could identify the student. SIAS will contact you.")}</p>}
        </div>
      )}
      <Field label={tr("Message (sans renseignement personnel sur l'élève)", "Message (no personal student information)")}><TextArea value={form.message} onChange={set("message")} data-testid="relais-message-input" /></Field>
      <Err msg={st.error} />
      <ConsentBox testId="relais-general-consent-checkbox" />
      <SubmitButton loading={st.loading} testId="relais-submit-btn">{tr("Envoyer la demande", "Send request")}</SubmitButton>
    </form>
  );
}
