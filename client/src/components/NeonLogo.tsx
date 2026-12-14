import { cn } from "@/lib/utils";

export function Coroa({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 42"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="3.2"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
      style={{ filter: "drop-shadow(0 0 5px #00E5FF) drop-shadow(0 0 14px rgba(0,184,255,.7))" }}
    >
      <path d="M6 9 L16 25 L32 11 L48 25 L58 9 L54 35 L10 35 Z" />
      <circle cx="32" cy="39.5" r="1.8" fill="currentColor" stroke="none" />
      <circle cx="6" cy="9" r="2" fill="#0057FF" stroke="none" />
      <circle cx="58" cy="9" r="2" fill="#0057FF" stroke="none" />
    </svg>
  );
}

type Props = {
  tamanho?: "sm" | "md" | "lg" | "xl";
  comSlogan?: boolean;
  className?: string;
  centralizado?: boolean;
};

const ESCALAS = {
  sm: { coroa: "h-4 w-6", fonte: "clamp(1rem, 4.2vw, 1.4rem)", slogan: "0.42rem" },
  md: { coroa: "h-6 w-9", fonte: "clamp(1.25rem, 5vw, 1.85rem)", slogan: "0.5rem" },
  lg: { coroa: "h-9 w-14", fonte: "clamp(1.55rem, 7.2vw, 3rem)", slogan: "0.6rem" },
  xl: { coroa: "h-12 w-20", fonte: "clamp(1.75rem, 6.6vw, 4.25rem)", slogan: "0.72rem" },
} as const;

export default function NeonLogo({ tamanho = "md", comSlogan = true, className, centralizado = false }: Props) {
  const escala = ESCALAS[tamanho];
  return (
    <div className={cn("flex max-w-full flex-col leading-none", centralizado ? "items-center text-center" : "items-start", className)}>
      <Coroa className={cn("text-[#00E5FF] animate-float-slow", escala.coroa)} />
      <span
        className="neon-wordmark mt-1 uppercase leading-[1.05]"
        style={{ fontSize: escala.fonte }}
      >
        Mago Supremo
      </span>
      {comSlogan && (
        <span
          className="font-display mt-2 uppercase text-[#B0C4DE]"
          style={{ fontSize: escala.slogan, letterSpacing: "0.3em", textShadow: "0 0 10px rgba(0,87,255,.8)" }}
        >
          Placas Luminosas Neon
        </span>
      )}
    </div>
  );
}
