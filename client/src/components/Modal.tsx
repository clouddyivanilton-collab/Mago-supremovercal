import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  aberto: boolean;
  onFechar: () => void;
  titulo?: ReactNode;
  children: ReactNode;
  className?: string;
};

export default function Modal({ aberto, onFechar, titulo, children, className }: Props) {
  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") onFechar();
    };
    document.addEventListener("keydown", aoTeclar);
    const overflowOriginal = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", aoTeclar);
      document.body.style.overflow = overflowOriginal;
    };
  }, [aberto, onFechar]);

  if (!aberto) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
      onClick={onFechar}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={cn("neon-card w-full max-w-md overflow-hidden", className)}
        onClick={evento => evento.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[rgba(0,87,255,0.25)] px-5 py-4">
          <div className="font-display text-sm uppercase tracking-[0.16em] text-[#00E5FF]">{titulo}</div>
          <button
            type="button"
            onClick={onFechar}
            className="rounded-lg border border-[rgba(0,87,255,0.35)] p-1.5 text-[#B0C4DE] transition hover:border-[#00E5FF] hover:text-[#00E5FF]"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5 py-5">{children}</div>
      </div>
    </div>,
    document.body
  );
}
