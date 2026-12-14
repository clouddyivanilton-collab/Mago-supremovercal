import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { ALTURA_BASE, LARGURA_BASE, desenharPlacaEmCanvas, obterLogoMarca, prepararFontes, type MarcaConfig, type PlacaConfig } from "@/lib/plaque";

type Props = {
  config: PlacaConfig;
  className?: string;
  /** Rounds the canvas; keep true for cards, false for the main preview. */
  arredondar?: boolean;
  marca?: MarcaConfig | null;
};

export default function PlaquePreview({ config, className, arredondar = true, marca }: Props) {
  const logo = obterLogoMarca(marca);
  const logoTamanho = marca?.logoTamanho ?? 18;
  const logoPosicao = marca?.logoPosicao ?? "inferior-direita";
  const holder = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [fontesOk, setFontesOk] = useState(false);

  useEffect(() => {
    let ativo = true;
    prepararFontes().then(() => {
      if (ativo) setFontesOk(true);
    });
    return () => {
      ativo = false;
    };
  }, []);

  useEffect(() => {
    if (!fontesOk) return;
    const desenhar = () => {
      const largura = holder.current?.clientWidth ?? 0;
      if (largura > 0 && canvas.current) desenharPlacaEmCanvas(canvas.current, config, largura);
    };
    desenhar();
    const observer = new ResizeObserver(desenhar);
    if (holder.current) observer.observe(holder.current);
    return () => observer.disconnect();
  }, [config, fontesOk]);

  return (
    <div
      ref={holder}
      className={cn(
        "relative w-full overflow-hidden",
        config.fundo === "transparente" ? "checkerboard" : "bg-[#010611]",
        arredondar && "rounded-xl",
        className
      )}
      style={{ aspectRatio: `${LARGURA_BASE} / ${ALTURA_BASE}` }}
    >
      <canvas ref={canvas} className="block h-full w-full" aria-label={`Prévia da placa: ${config.texto}`} />
      {logo && (
        <img
          src={logo}
          alt={marca?.logoData ? "Logomarca do revendedor" : "Logo oficial do MAGO SUPREMO"}
          className="pointer-events-none absolute max-w-[38%] object-contain drop-shadow-[0_3px_9px_rgba(0,0,0,0.75)]"
          style={{
            width: `${Math.min(38, Math.max(10, logoTamanho * 1.35))}%`,
            top: logoPosicao.includes("inferior") ? "auto" : logoPosicao === "centro" ? "50%" : "5%",
            bottom: logoPosicao.includes("inferior") ? "5%" : "auto",
            left: logoPosicao.includes("direita") ? "auto" : logoPosicao === "centro" ? "50%" : "5%",
            right: logoPosicao.includes("direita") ? "5%" : "auto",
            transform: logoPosicao === "centro" ? "translate(-50%, -50%)" : undefined,
          }}
        />
      )}
    </div>
  );
}
