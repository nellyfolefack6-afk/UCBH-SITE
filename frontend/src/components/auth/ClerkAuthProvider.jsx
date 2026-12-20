import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ClerkProvider } from "@clerk/react";
import { API } from "../../lib/api";
import { useLang } from "../../lib/i18n";

const appearance = {
  variables: {
    colorPrimary: "#1B2A4A",
    colorPrimaryForeground: "#FFFFFF",
    colorBackground: "#FFFFFF",
    colorForeground: "#1E293B",
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    borderRadius: "0.75rem",
  },
};


export default function ClerkAuthProvider({ children }) {
  const navigate = useNavigate();
  const [config, setConfig] = useState(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async (attempt = 0) => {
      try {
        const cfg = await (await fetch(`${API}/clerk/config`, { signal: AbortSignal.timeout(6000) })).json();
        if (cfg.enabled && cfg.publishable_key) return cancelled || setConfig(cfg);
      } catch {}
      if (cancelled) return;
      if (attempt >= 2) return setUnavailable(true);
      setTimeout(() => load(attempt + 1), 1500);
    };
    load();
    return () => { cancelled = true; };
  }, []);

  if (unavailable) return <PrivateUnavailable />;
  if (!config) return <div className="min-h-screen grid place-items-center text-slate-500" data-testid="private-loading">…</div>;
  return (
    <ClerkProvider
      publishableKey={config.publishable_key}
      proxyUrl={config.proxy_url || undefined}
      appearance={appearance}
      routerPush={(to) => navigate(to)}
      routerReplace={(to) => navigate(to, { replace: true })}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/admin"
      signUpFallbackRedirectUrl="/admin"
      afterSignOutUrl="/"
    >
      {children}
    </ClerkProvider>
  );
}

function PrivateUnavailable() {
  const { tr } = useLang();
  return (
    <div className="min-h-screen grid place-items-center bg-[#F7F4EC] px-6" data-testid="private-unavailable">
      <div className="max-w-md text-center">
        <h1 className="text-2xl font-extrabold text-[#1B2A4A]">{tr("Espace sécurisé momentanément indisponible", "Secure area temporarily unavailable")}</h1>
        <p className="mt-3 text-slate-600">{tr("La connexion au serveur de La Centrale n'est pas possible pour l'instant. Aucune donnée n'est affichée. Réessayez dans quelques minutes.", "The La Centrale server cannot be reached right now. No data is shown. Please try again in a few minutes.")}</p>
        <div className="mt-6 flex justify-center gap-3">
          <button onClick={() => window.location.reload()} className="px-5 py-2.5 rounded-full bg-[#1B2A4A] text-white font-bold" data-testid="private-retry-btn">{tr("Réessayer", "Try again")}</button>
          <Link to="/" className="px-5 py-2.5 rounded-full border border-[#1B2A4A] text-[#1B2A4A] font-bold" data-testid="private-home-link">{tr("Retour au site", "Back to the site")}</Link>
        </div>
      </div>
    </div>
  );
}
