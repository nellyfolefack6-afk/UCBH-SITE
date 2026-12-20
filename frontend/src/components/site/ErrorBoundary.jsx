import { Component } from "react";

export class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err) { console.error(err); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="min-h-screen grid place-items-center px-6 text-center" data-testid="app-error">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1B2A4A]">UCBH London</h1>
          <p className="mt-3 text-slate-600">Cette page n'a pas pu s'afficher. / This page could not be displayed.</p>
          <p className="mt-1 text-slate-600">(226) 985-8816 · ucbh.equipe@gmail.com</p>
          <a href="/" className="mt-6 inline-flex px-5 py-2.5 rounded-full bg-[#1B2A4A] text-white font-bold" data-testid="app-error-home">Accueil / Home</a>
        </div>
      </div>
    );
  }
}
