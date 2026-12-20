import { motion } from "framer-motion";

export function Reveal({ children, delay = 0, className = "", y = 18 }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function SectionHeading({ eyebrow, title, text, color = "#B7791F", className = "" }) {
  return (
    <div className={`max-w-2xl ${className}`}>
      {eyebrow && <span className="eyebrow" style={{ color }}>{eyebrow}</span>}
      <h2 className="mt-3 text-2xl sm:text-3xl lg:text-4xl font-bold text-[#1B2A4A] leading-snug">{title}</h2>
      {text && <p className="mt-4 text-base md:text-lg text-slate-600 leading-relaxed">{text}</p>}
    </div>
  );
}
