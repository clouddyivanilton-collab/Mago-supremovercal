import { useEffect, useMemo, useState } from "react";
import { Download, Film, Save, Share2, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import PlaquePreview from "./PlaquePreview";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import {
  CORES,
  FONTES,
  FUNDOS,
  TAMANHOS,
  baixarBlob,
  configPadrao,
  gerarPngPlaca,
  gerarPngPlacaComSinopse,
  slug,
  type DadosFilme,
  type MarcaConfig,
  type PlacaConfig,
} from "@/lib/plaque";

export type AberturaPlaca = {
  chave: number;
  config: PlacaConfig;
  filme: DadosFilme | null;
};

type Props = {
  abertura: AberturaPlaca | null;
  marca?: MarcaConfig | null;
  aoSalvar?: () => void;
};

const PREVIEW_FUNDO: Record<string, string> = {
  preto: "#010611",
  roxo: "linear-gradient(135deg,#083B78,#020A1A)",
  tijolos:
    "repeating-linear-gradient(0deg,#0B3570 0 8px,#082A59 8px 14px), repeating-linear-gradient(90deg,transparent 0 24px,#061B39 24px 28px)",
  transparente: "",
};

export default function Generator({ abertura, marca, aoSalvar }: Props) {
  const [config, setConfig] = useState<PlacaConfig>(configPadrao);
  const [filme, setFilme] = useState<DadosFilme | null>(null);
  const [baixando, setBaixando] = useState(false);
  const [baixandoSinopse, setBaixandoSinopse] = useState(false);
  const utils = trpc.useUtils();

  useEffect(() => {
    if (!abertura) return;
    setConfig(abertura.config);
    setFilme(abertura.filme);
  }, [abertura]);

  const salvar = trpc.placas.salvar.useMutation({
    onSuccess: async () => {
      toast.success("Placa salva na sua coleção");
      await utils.placas.listar.invalidate();
      aoSalvar?.();
    },
    onError: erro => toast.error(erro.message || "Não foi possível salvar"),
  });

  const atualizar = <K extends keyof PlacaConfig>(chave: K, valor: PlacaConfig[K]) =>
    setConfig(atual => ({ ...atual, [chave]: valor }));

  const textoValido = config.texto.trim().length > 0;

  const baixarPng = async () => {
    if (!textoValido) {
      toast.error("Digite o texto da placa");
      return;
    }
    setBaixando(true);
    try {
      const blob = await gerarPngPlaca(config, 2, marca);
      baixarBlob(blob, `placa-${slug(config.texto)}.png`);
      toast.success("Imagem baixada em alta qualidade");
    } catch {
      toast.error("Não foi possível gerar a imagem");
    } finally {
      setBaixando(false);
    }
  };

  const baixarComSinopse = async () => {
    if (!filme) return;
    setBaixandoSinopse(true);
    try {
      const blob = await gerarPngPlacaComSinopse(config, filme, 1.6, marca);
      baixarBlob(blob, `placa-filme-${slug(filme.titulo)}.png`);
      toast.success("Placa + sinopse baixadas");
    } catch {
      toast.error("Não foi possível gerar a imagem");
    } finally {
      setBaixandoSinopse(false);
    }
  };

  const compartilharWhatsapp = () => {
    const linhas = filme
      ? [
          `*${filme.titulo}*${filme.ano ? ` (${filme.ano})` : ""}`,
          filme.nota ? `Nota IMDb: ${filme.nota}` : "",
          filme.duracao ? `Duração: ${filme.duracao}` : "",
          "",
          filme.sinopse,
          "",
          filme.trailer ? `Trailer: https://www.youtube.com/watch?v=${filme.trailer}` : "",
          "",
          `Placa neon: ${config.texto.replace(/\n/g, " / ")}`,
          "Criado no MAGO SUPREMO",
        ]
      : [`*${config.texto.replace(/\n/g, " / ")}*`, "", "Placa neon criada no MAGO SUPREMO"];
    const texto = linhas.filter(linha => linha !== undefined).join("\n").replace(/\n{3,}/g, "\n\n");
    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, "_blank", "noopener,noreferrer");
  };

  const previsualizacaoConfig = useMemo(() => config, [config]);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      {/* ---------------- Controls ---------------- */}
      <section className="neon-card p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#00E5FF]" />
          <h2 className="font-display text-sm uppercase tracking-[0.18em] text-[#00E5FF]">Monte sua placa</h2>
        </div>

        {filme && (
          <div className="mb-5 flex items-center gap-3 rounded-xl border border-[rgba(0,229,255,0.35)] bg-[rgba(0,229,255,0.06)] p-3">
            {filme.poster ? (
              <img src={filme.poster} alt="" className="h-14 w-10 rounded object-cover" />
            ) : (
              <Film className="h-6 w-6 text-[#00E5FF]" />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[#00E5FF]">Placa do filme: {filme.titulo}</p>
              <p className="text-xs text-[#B0C4DE]">Sinopse abaixo da placa e no botão de download</p>
            </div>
            <button
              type="button"
              onClick={() => setFilme(null)}
              className="rounded-lg p-1.5 text-[#B0C4DE] hover:text-[#00E5FF]"
              aria-label="Remover filme da placa"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="space-y-6">
          <div>
            <label htmlFor="texto-placa" className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-[0.16em] text-[#B0C4DE]">
              <span>Texto da placa</span>
              <span className="text-[0.65rem] font-normal normal-case tracking-normal text-[#6F86A3]">
                {config.texto.length}/300
              </span>
            </label>
            <textarea
              id="texto-placa"
              value={config.texto}
              onChange={evento => atualizar("texto", evento.target.value.slice(0, 300))}
              rows={3}
              maxLength={300}
              placeholder="Digite o texto que vai brilhar"
              className="neon-input resize-none"
            />
            <p className="mt-1.5 text-xs text-[#6F86A3]">Pressione Enter para separar em duas linhas.</p>
          </div>

          <div>
            <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.16em] text-[#B0C4DE]">Fonte neon</span>
            <div className="grid grid-cols-2 gap-2">
              {FONTES.map(fonte => {
                const ativa = config.fonte === fonte.id;
                return (
                  <button
                    key={fonte.id}
                    type="button"
                    onClick={() => atualizar("fonte", fonte.id)}
                    aria-pressed={ativa}
                    className={cn(
                      "group rounded-xl border px-3 py-2.5 text-left transition",
                      ativa
                        ? "border-[#00E5FF] bg-[rgba(0,229,255,0.08)] shadow-[0_0_18px_rgba(0,229,255,0.25)]"
                        : "border-[rgba(0,87,255,0.25)] bg-[rgba(2,10,26,0.6)] hover:border-[rgba(0,229,255,0.5)]"
                    )}
                  >
                    <span
                      className="block truncate text-lg leading-tight text-[#E2FBFF]"
                      style={{ fontFamily: `"${fonte.familia}", sans-serif`, textShadow: ativa ? "0 0 10px rgba(0,229,255,.7)" : "none" }}
                    >
                      Abc
                    </span>
                    <span className={cn("text-[0.68rem] uppercase tracking-wide", ativa ? "text-[#00E5FF]" : "text-[#6F86A3]")}>
                      {fonte.nome}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.16em] text-[#B0C4DE]">Cor do neon</span>
            <div className="grid grid-cols-4 gap-2">
              {CORES.map(cor => {
                const ativa = config.cor === cor.id;
                return (
                  <button
                    key={cor.id}
                    type="button"
                    onClick={() => atualizar("cor", cor.id)}
                    aria-pressed={ativa}
                    aria-label={cor.nome}
                    className={cn(
                      "flex flex-col items-center gap-1.5 rounded-xl border px-1 py-2 transition",
                      ativa ? "border-[#00E5FF] bg-[rgba(0,229,255,0.08)]" : "border-[rgba(0,87,255,0.2)] hover:border-[rgba(0,229,255,0.4)]"
                    )}
                  >
                    <span
                      className="h-6 w-6 rounded-full"
                      style={{ background: cor.cor, boxShadow: `0 0 10px ${cor.cor}, 0 0 22px ${cor.brilho}` }}
                    />
                    <span className={cn("text-[0.6rem] uppercase tracking-wide", ativa ? "text-[#00E5FF]" : "text-[#6F86A3]")}>
                      {cor.nome}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.16em] text-[#B0C4DE]">Tamanho</span>
              <div className="flex flex-wrap gap-2">
                {TAMANHOS.map(tamanho => (
                  <button
                    key={tamanho.id}
                    type="button"
                    onClick={() => atualizar("tamanho", tamanho.id)}
                    aria-pressed={config.tamanho === tamanho.id}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-xs transition",
                      config.tamanho === tamanho.id
                        ? "border-[#00E5FF] bg-[rgba(0,229,255,0.1)] text-[#00E5FF]"
                        : "border-[rgba(0,87,255,0.25)] text-[#B0C4DE] hover:border-[rgba(0,229,255,0.4)]"
                    )}
                  >
                    {tamanho.nome}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.16em] text-[#B0C4DE]">Fundo</span>
              <div className="grid grid-cols-2 gap-2">
                {FUNDOS.map(fundo => {
                  const ativo = config.fundo === fundo.id;
                  return (
                    <button
                      key={fundo.id}
                      type="button"
                      onClick={() => atualizar("fundo", fundo.id)}
                      aria-pressed={ativo}
                      className={cn(
                        "flex items-center gap-2 rounded-lg border px-2 py-1.5 text-[0.7rem] transition",
                        ativo ? "border-[#00E5FF] text-[#00E5FF]" : "border-[rgba(0,87,255,0.25)] text-[#B0C4DE] hover:border-[rgba(0,229,255,0.4)]"
                      )}
                    >
                      <span
                        className={cn("h-5 w-5 shrink-0 rounded border border-white/20", fundo.id === "transparente" && "checkerboard")}
                        style={fundo.id === "transparente" ? undefined : { background: PREVIEW_FUNDO[fundo.id] }}
                      />
                      {fundo.nome}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- Preview ---------------- */}
      <section className="space-y-4 lg:sticky lg:top-4 lg:self-start">
        <div className="neon-card overflow-hidden p-3 sm:p-4">
          <div className="mb-3 flex items-center justify-between px-1">
            <span className="font-display text-[0.7rem] uppercase tracking-[0.2em] text-[#B0C4DE]">Prévia em tempo real</span>
            <span className="neon-badge neon-badge-yellow text-[0.6rem]">ao vivo</span>
          </div>
          <PlaquePreview config={previsualizacaoConfig} marca={marca} className="border border-[rgba(0,87,255,0.25)]" />
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={baixarPng} disabled={baixando || !textoValido} className="btn-neon btn-yellow">
              <Download className="h-4 w-4" />
              {baixando ? "Gerando..." : "Baixar imagem"}
            </button>
            <button
              type="button"
              onClick={() =>
                salvar.mutate({
                  texto: config.texto.trim(),
                  fonte: config.fonte,
                  cor: config.cor,
                  tamanho: config.tamanho,
                  fundo: config.fundo,
                  filme: filme?.titulo ?? null,
                  sinopse: filme?.sinopse ?? null,
                  poster: filme?.poster ?? null,
                })
              }
              disabled={salvar.isPending || !textoValido}
              className="btn-neon btn-purple"
            >
              <Save className="h-4 w-4" />
              {salvar.isPending ? "Salvando..." : "Salvar minha placa"}
            </button>
          </div>
        </div>

        {filme && (
          <div className="neon-card p-5">
            <h3 className="font-display mb-2 text-xs uppercase tracking-[0.2em] text-[#00E5FF]">Sinopse de {filme.titulo}</h3>
            <p className="max-h-56 overflow-y-auto scroll-thin whitespace-pre-line pr-1 text-sm leading-relaxed text-[#B0C4DE]">
              {filme.sinopse}
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <button type="button" onClick={baixarComSinopse} disabled={baixandoSinopse} className="btn-neon btn-yellow">
                <Download className="h-4 w-4" />
                {baixandoSinopse ? "Gerando..." : "Baixar placa + sinopse"}
              </button>
              <button type="button" onClick={compartilharWhatsapp} className="btn-neon btn-whatsapp">
                <Share2 className="h-4 w-4" /> WhatsApp
              </button>
            </div>
          </div>
        )}

        {!filme && (
          <button type="button" onClick={compartilharWhatsapp} className="btn-neon btn-ghost w-full">
            <Share2 className="h-4 w-4" /> Compartilhar no WhatsApp
          </button>
        )}
      </section>
    </div>
  );
}
