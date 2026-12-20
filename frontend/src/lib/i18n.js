import { createContext, useCallback, useContext, useEffect, useState } from "react";

const LangContext = createContext(null);

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(() => localStorage.getItem("ucbh-lang") || "fr");
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const setLang = useCallback((l) => {
    localStorage.setItem("ucbh-lang", l);
    setLangState(l);
  }, []);
  const tr = useCallback((fr, en) => (lang === "en" ? en : fr), [lang]);
  const t = useCallback((obj) => (obj ? obj[lang] ?? obj.fr : ""), [lang]);
  const pick = useCallback((doc, field) => (doc ? doc[`${field}_${lang}`] || doc[`${field}_fr`] || "" : ""), [lang]);
  return <LangContext.Provider value={{ lang, setLang, tr, t, pick }}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);

export function formatDate(iso, lang, withTime = true) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(lang === "en" ? "en-CA" : "fr-CA", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}
