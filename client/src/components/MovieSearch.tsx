import { useEffect, useState } from "react";
import { Clock, Download, Film, Loader2, Play, Search, Share2, Sparkles, Star, Video } from "lucide-react";
import Modal from "./Modal";
import NarratedTrailer from "./NarratedTrailer";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { corNeonDoPoster, type CorId, type DadosFilme, type PlacaConfig } from "@/lib/plaque";
import type { MarcaConfig } from "@/lib/plaque";
import type { FilmeResultado, RespostaFilme } from "@/lib/types";
import { baixarModeloPromocional, gerarModelosPromocionais } from "@/lib/promotionalArtwork";

type Props = {
  aoCriarPlaca: (config: PlacaConfig, filme: DadosFilme) => void;
  marca?: MarcaConfig | null;
  tipo?: "filme" | "serie";
};

const SUGESTOES = ["Matrix", "Cidade de Deus", "O Poderoso Chefão", "Divertida Mente", "Interestelar"];

function dadosDaPlaca(filme: FilmeResultado): DadosFilme {
  return {
    titulo: filme.titulo,
    sinopse: filme.sinopse,
    poster: filme.poster,
    ano: filme.ano,
    nota: filme.nota,
    duracao: filme.duracao,
    generos: filme.generos,
    trailer: filme.trailer,
  };
}

export default function MovieSearch({ aoCriarPlaca, marca, tipo = "filme" }: Props) {
  const ehSerie = tipo === "serie";
  const [termo, setTermo] = useState("");
  const [resultado, setResultado] = useState<RespostaFilme | null>(null);
  const [buscou, setBuscou] = useState(false);
  const [trailerAberto, setTrailerAberto] = useState(false);
  const [corSugerida, setCorSugerida] = useState<CorId>("amarelo");
  const [carregandoAlternativa, setCarregandoAlternativa] = useState<string | null>(null);
  const [modelos, setModelos] = useState<Blob[]>([]);
  const [modeloUrls, setModeloUrls] = useState<string[]>([]);
  const [gerandoModelos, setGerandoModelos] = useState(false);
  const utils = trpc.useUtils();

  const busca = trpc.filmes.buscar.useMutation({
    onSuccess: dados => {
      setResultado(dados);
      setBuscou(true);
    },
    onError: () => {
      setResultado(null);
      setBuscou(true);
    },
  });
  const buscaSerie = trpc.series.buscar.useMutation({
    onSuccess: dados => {
      setResultado(dados);
      setBuscou(true);
    },
    onError: () => {
      setResultado(null);
      setBuscou(true);
    },
  });
  const emBusca = busca.isPending || buscaSerie.isPending;

  const filme = resultado?.filme ?? null;

  useEffect(() => {
    if (!filme) return;
    let ativo = true;
    corNeonDoPoster(filme.poster).then(cor => {
      if (ativo) setCorSugerida(cor ?? "amarelo");
    });
    return () => {
      ativo = false;
    };
  }, [filme]);

  useEffect(() => () => modeloUrls.forEach(url => URL.revokeObjectURL(url)), [modeloUrls]);

  const pesquisar = (valor?: string) => {
    const texto = (valor ?? termo).trim();
    if (!texto) return;
    setTermo(texto);
    setResultado(null);
    setBuscou(false);
    if (ehSerie) buscaSerie.mutate({ query: texto });
    else busca.mutate({ query: texto });
  };

  const abrirAlternativa = async (pagina: string) => {
    setCarregandoAlternativa(pagina);
    try {
      const novo = ehSerie ? await utils.series.porPagina.fetch({ pagina }) : await utils.filmes.porPagina.fetch({ pagina });
      if (novo) {
        setResultado({ encontrado: true, filme: novo, alternativas: resultado?.alternativas ?? [] });
      }
    } catch {
      // silencioso: mantém o resultado atual
    } finally {
      setCarregandoAlternativa(null);
    }
  };

  const criarPlaca = () => {
    if (!filme) return;
    const config: PlacaConfig = {
      texto: filme.titulo.toUpperCase(),
      fonte: "monoton",
      cor: corSugerida,
      tamanho: filme.titulo.length > 18 ? "medio" : "grande",
      fundo: "preto",
    };
    aoCriarPlaca(config, dadosDaPlaca(filme));
  };

  const baixarModelos = async () => {
    if (!filme) return;
    setGerandoModelos(true);
    try {
      const novos = await gerarModelosPromocionais({ ...filme, tipo: ehSerie ? "serie" : "filme" }, marca);
      modeloUrls.forEach(url => URL.revokeObjectURL(url));
      setModelos(novos);
      setModeloUrls(novos.map(blob => URL.createObjectURL(blob)));
      toast.success("Cinco modelos verticais gerados");
    } catch {
      toast.error("Não foi possível gerar os modelos promocionais");
    } finally {
      setGerandoModelos(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="neon-card p-5 sm:p-6">
          <h2 className="font-display mb-1 flex items-center gap-2 text-sm uppercase tracking-[0.18em] text-[#00E5FF]">
          <Film className="h-4 w-4" /> Pesquisa de {ehSerie ? "séries" : "filmes"}
        </h2>
        <p className="mb-4 text-sm text-[#B0C4DE]">Digite o nome da {ehSerie ? "série" : "filme"} e receba pôster, sinopse em português, trailer oficial e placa neon.</p>

        <form
          onSubmit={evento => {
            evento.preventDefault();
            pesquisar();
          }}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F86A3]" />
            <input
              value={termo}
              onChange={evento => setTermo(evento.target.value)}
              placeholder={`Digite o nome da ${ehSerie ? "série" : "filme"}`}
              className="neon-input pl-10"
              aria-label="Digite o nome do filme"
            />
          </div>
          <button type="submit" disabled={emBusca || !termo.trim()} className="btn-neon btn-yellow sm:px-6">
            {emBusca ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            {emBusca ? "Buscando" : "Pesquisar"}
          </button>
        </form>

        {!buscou && !emBusca && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs uppercase tracking-[0.14em] text-[#6F86A3]">Sugestões:</span>
            {SUGESTOES.map(sugestao => (
              <button
                key={sugestao}
                type="button"
                onClick={() => pesquisar(sugestao)}
                className="rounded-full border border-[rgba(0,87,255,0.3)] px-3 py-1 text-xs text-[#B0C4DE] transition hover:border-[#00E5FF] hover:text-[#00E5FF]"
              >
                {sugestao}
              </button>
            ))}
          </div>
        )}
      </section>

      {emBusca && (
        <div className="neon-card animate-pulse p-6">
          <div className="flex gap-5">
            <div className="h-52 w-36 rounded-xl bg-[rgba(0,87,255,0.15)]" />
            <div className="flex-1 space-y-3">
              <div className="h-6 w-2/3 rounded bg-[rgba(0,87,255,0.15)]" />
              <div className="h-4 w-1/2 rounded bg-[rgba(0,87,255,0.1)]" />
              <div className="h-3 w-full rounded bg-[rgba(0,87,255,0.1)]" />
              <div className="h-3 w-11/12 rounded bg-[rgba(0,87,255,0.1)]" />
              <div className="h-3 w-4/5 rounded bg-[rgba(0,87,255,0.1)]" />
            </div>
          </div>
        </div>
      )}

      {buscou && !emBusca && !filme && (
        <div className="neon-card flex flex-col items-center gap-3 p-10 text-center">
          <Film className="h-10 w-10 text-[#0057FF]" />
          <p className="font-display text-sm uppercase tracking-[0.16em] text-[#9AD9FF]">{ehSerie ? "Série" : "Filme"} não encontrado, tente outro nome</p>
          <p className="max-w-md text-sm text-[#B0C4DE]">
            Confira a grafia ou tente o título original em inglês. Exemplo: "O Senhor dos Anéis" ou "The Lord of the Rings".
          </p>
        </div>
      )}

      {filme && !emBusca && (
        <article className="overflow-hidden rounded-2xl border border-[rgba(0,87,255,0.55)] bg-[#0A1E3C] shadow-[0_0_34px_rgba(0,40,80,.28)]">
          <div className="relative aspect-[16/9] max-h-[520px] w-full overflow-hidden bg-[#020A1A]">
            {filme.poster ? (
              <img src={filme.poster} alt={`Pôster de ${filme.titulo}`} className="h-full w-full object-contain" />
            ) : (
              <div className="flex h-full items-center justify-center"><Film className="h-16 w-16 text-[#6F86A3]" /></div>
            )}
            <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#0A1E3C] to-transparent" />
          </div>

          <div className="space-y-6 px-5 pb-6 pt-2 sm:px-8 sm:pb-8">
            <header>
              <h3 className="font-display text-3xl font-black leading-tight text-[#00E5FF] drop-shadow-[0_0_12px_rgba(0,229,255,.35)] sm:text-5xl">{filme.titulo}</h3>
              <p className="mt-3 text-base font-semibold text-white sm:text-lg">
                {ehSerie
                  ? `${filme.ano ?? ""} • ${filme.temporadas ?? "—"} Temporada${filme.temporadas === 1 ? "" : "s"} • ${filme.episodios ?? "—"} Episódios • ${filme.generos.slice(0, 2).join(" • ") || "Drama"}`
                  : `${filme.ano ?? ""} • ${filme.duracao ?? "Duração indisponível"} • ${filme.generos.slice(0, 3).join(" • ") || "Filme"}`}
              </p>
              <p className="mt-3 flex items-center gap-2 text-lg font-bold text-[#00E5FF]"><Star className="h-5 w-5 fill-[#00E5FF]" /> {filme.nota ?? "—"} IMDb</p>
            </header>

            <section>
              <h4 className="font-display text-lg font-bold uppercase tracking-[0.16em] text-[#00E5FF]">Elenco</h4>
              <p className="mt-2 text-base leading-relaxed text-white">{filme.elenco?.length ? filme.elenco.join(", ") : "Elenco principal indisponível na fonte consultada."}</p>
            </section>

            <section>
              <h4 className="font-display text-lg font-bold uppercase tracking-[0.16em] text-[#00E5FF]">Sinopse</h4>
              <p className="mt-2 whitespace-pre-line text-base leading-8 text-white">{filme.sinopse}</p>
            </section>

            <div className="grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={baixarModelos} disabled={gerandoModelos} className="btn-neon btn-yellow min-h-12 text-sm sm:col-span-2">
                {gerandoModelos ? <Loader2 className="h-5 w-5 animate-spin" /> : <Download className="h-5 w-5" />} {gerandoModelos ? "Gerando cinco modelos..." : "Gerar cinco banners automaticamente"}
              </button>
              <button type="button" onClick={() => document.getElementById("trailer-narrado")?.scrollIntoView({ behavior: "smooth", block: "center" })} className="btn-neon btn-purple min-h-12 text-sm">
                <Video className="h-5 w-5" /> Gerar trailer narrado automaticamente
              </button>
              <button type="button" onClick={() => setTrailerAberto(true)} disabled={!filme.trailer} className="btn-neon btn-ghost min-h-12 text-sm">
                <Play className="h-5 w-5" /> {filme.trailer ? "Assistir trailer" : "Trailer indisponível"}
              </button>
              <button type="button" onClick={criarPlaca} className="btn-neon btn-ghost min-h-12 text-sm">
                <Sparkles className="h-5 w-5" /> Criar placa
              </button>
              <button type="button" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`${filme.titulo}\n\n${filme.sinopse}\n\nMAGO SUPREMO`)}`, "_blank", "noopener,noreferrer")} className="btn-neon btn-whatsapp min-h-12 text-sm">
                <Share2 className="h-5 w-5" /> Compartilhar no WhatsApp
              </button>
            </div>

            {modelos.length === 5 && (
              <section className="border-t border-[rgba(0,87,255,0.25)] pt-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div><h4 className="font-display text-sm uppercase tracking-[0.16em] text-[#00E5FF]">Modelos verticais 9:16</h4><p className="mt-1 text-xs text-[#B0C4DE]">Estrutura inspirada no vídeo de referência: capa, lançamento, elenco, avaliações e relacionados.</p></div>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {modelos.map((blob, indice) => <div key={indice} className="space-y-2"><img src={modeloUrls[indice]} alt={`Modelo ${indice + 1}`} className="aspect-[9/16] w-full rounded-lg border border-[rgba(0,229,255,.35)] object-cover" /><button type="button" onClick={() => baixarModeloPromocional(blob, filme.titulo, (indice + 1) as 1 | 2 | 3 | 4 | 5)} className="btn-neon btn-ghost btn-sm w-full">Baixar {indice + 1}</button></div>)}
                </div>
              </section>
            )}

            {resultado?.alternativas?.length ? (
              <div className="border-t border-[rgba(0,87,255,0.25)] pt-5">
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#B0C4DE]">Outros resultados</p>
                <div className="flex gap-2 overflow-x-auto scroll-thin pb-1">
                  {resultado.alternativas.map(alternativa => (
                    <button key={alternativa.pagina} type="button" onClick={() => abrirAlternativa(alternativa.pagina)} className="flex w-24 shrink-0 flex-col gap-1 rounded-lg border border-[rgba(0,87,255,0.25)] p-1.5 text-left transition hover:border-[#00E5FF]">
                      {alternativa.poster ? <img src={alternativa.poster} alt="" className="h-32 w-full rounded object-cover" /> : <div className="flex h-32 w-full items-center justify-center rounded bg-[rgba(0,87,255,0.1)]"><Film className="h-5 w-5 text-[#6F86A3]" /></div>}
                      <span className="line-clamp-2 text-[0.65rem] leading-tight text-[#FFFFFF]">{alternativa.titulo}</span>
                      {alternativa.ano && <span className="text-[0.6rem] text-[#6F86A3]">{alternativa.ano}</span>}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </article>
      )}

      {filme && !emBusca && <NarratedTrailer filme={filme} marca={marca} tipo={ehSerie ? "serie" : "filme"} />}

      <Modal aberto={trailerAberto} onFechar={() => setTrailerAberto(false)} titulo={`Trailer · ${filme?.titulo ?? ""}`} className="max-w-3xl">
        {filme?.trailer ? (
          <div className="aspect-video w-full overflow-hidden rounded-xl border border-[rgba(0,87,255,0.3)] bg-black">
            <iframe
              key={filme.trailer}
              src={`https://www.youtube-nocookie.com/embed/${filme.trailer}?autoplay=1&rel=0&modestbranding=1`}
              title={`Trailer de ${filme.titulo}`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className="h-full w-full"
            />
          </div>
        ) : (
          <p className="text-sm text-[#B0C4DE]">Trailer oficial não disponível para este filme.</p>
        )}
      </Modal>
    </div>
  );
}
