import { SignIn, SignUp } from "@clerk/react";
import { Logo } from "../components/site/Navbar";
import { IMG } from "../content/services";

function AuthShell({ children }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[#FAF9F5]">
      <div className="hidden lg:flex relative flex-col justify-between p-12 bg-[#1B2A4A] text-white overflow-hidden">
        <img src={IMG.cafe} alt="" className="absolute inset-0 w-full h-full object-cover opacity-25" />
        <div className="relative"><Logo light /></div>
        <div className="relative">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#E5A93C]">Espace équipe</p>
          <p className="serif italic mt-4 text-3xl leading-snug">« Brisé mais pas perdu »</p>
          <p className="mt-4 text-white/70 max-w-sm">Suivi des demandes, ateliers, événements et emplois de l'UCBH.</p>
        </div>
      </div>
      <div className="flex flex-col items-center justify-center p-5 py-12 gap-8">
        <div className="lg:hidden"><Logo /></div>
        {children}
      </div>
    </div>
  );
}

export function SignInPage() {
  return <AuthShell><SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" withSignUp /></AuthShell>;
}

export function SignUpPage() {
  return <AuthShell><SignUp routing="path" path="/sign-up" signInUrl="/sign-in" /></AuthShell>;
}
