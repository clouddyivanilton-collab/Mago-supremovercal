import type { FilmeResultado, RespostaFilme } from "../client/src/lib/types";
import { localizarConteudo, traduzirGeneroPt } from "./localizacao";

const UA = "MagoSupremo/1.0";
const cache = new Map<string, { at: number; value: RespostaFilme }>();

async function json(url: string) {
  const resposta = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
  return resposta.json() as Promise<any>;
}

function proxy(url: string | null | undefined) { return url ? `/api/poster?u=${encodeURIComponent(url)}` : null; }
function duracao(runtime: unknown) {
  if (typeof runtime !== "string") return null;
  const minutos = Number(runtime.match(/\d+/)?.[0] ?? 0);
  if (!minutos) return null;
  return minutos >= 60 ? `${Math.floor(minutos / 60)}h ${minutos % 60}min` : `${minutos} min`;
}
function normalizar(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

async function detalhes(id: string, fallback?: any): Promise<FilmeResultado | null> {
  const resposta = await json(`https://v3-cinemeta.strem.io/meta/series/${encodeURIComponent(id)}.json`);
  const meta = resposta?.meta;
  if (!meta) return null;
  const videos = Array.isArray(meta.videos) ? meta.videos : [];
  const temporadasDoCatalogo = new Set(
    videos
      .map((video: any) => Number(video?.season))
      .filter((season: number) => Number.isFinite(season) && season > 0),
  );
  const temporadas = Number(meta.seasonCount ?? meta.seasons ?? temporadasDoCatalogo.size ?? 0) || null;
  const episodios = Number(meta.episodeCount ?? (videos.length || 0)) || null;
  const tituloOriginal = String(meta.name ?? fallback?.name ?? id);
  const localizado = await localizarConteudo(tituloOriginal, meta.description ?? "Sinopse indisponível.");
  const semelhantes = await Promise.all(
    (meta.links ?? []).filter((item: any) => item?.name).slice(0, 3).map(async (item: any) => ({
      titulo: (await localizarConteudo(String(item.name), "Sinopse indisponível.")).titulo,
      ano: item.year ?? null,
      poster: proxy(item.poster ?? null),
      pagina: item.id,
    })),
  );
  return {
    id: meta.imdb_id ?? id,
    titulo: localizado.titulo,
    tituloOriginal: localizado.titulo !== tituloOriginal ? tituloOriginal : null,
    ano: meta.year ?? fallback?.releaseInfo?.slice?.(0, 4) ?? null,
    duracao: duracao(meta.runtime),
    nota: meta.imdbRating ? String(meta.imdbRating) : null,
    generos: (meta.genres ?? []).map(traduzirGeneroPt).slice(0, 4),
    sinopse: localizado.sinopse,
    poster: proxy(meta.poster ?? `https://images.metahub.space/poster/medium/${id}/img`),
    backdrop: proxy(meta.background),
    cenas: meta.background ? [proxy(meta.background)].filter(Boolean) as string[] : [],
    trailer: meta.trailers?.[0]?.source ?? null,
    elenco: (meta.cast ?? meta.actors ?? []).map((item: any) => typeof item === "string" ? item : item?.name).filter(Boolean).slice(0, 8),
    elencoDetalhado: (meta.cast ?? []).slice(0, 9).map((item: any) => ({
      nome: typeof item === "string" ? item : item?.name,
      personagem: item?.character ?? null,
      foto: proxy(item?.image ?? item?.profile ?? null),
    })).filter((item: any) => item.nome),
    semelhantes,
    pagina: id,
    fonte: "Cinemeta",
    temporadas,
    episodios,
  };
}

export async function buscarSerie(query: string): Promise<RespostaFilme> {
  const termo = query.trim();
  const chave = normalizar(termo);
  const hit = cache.get(chave);
  if (hit && Date.now() - hit.at < 6 * 60 * 60 * 1000) return hit.value;
  try {
    const catalogo = await json(`https://v3-cinemeta.strem.io/catalog/series/top/search=${encodeURIComponent(termo)}.json`);
    const metas: any[] = catalogo?.metas ?? [];
    if (!metas.length) return { encontrado: false, filme: null, alternativas: [] };
    const alvo = metas.find(item => normalizar(item.name ?? "") === chave) ?? metas[0];
    const serie = await detalhes(alvo.id, alvo);
    if (!serie) return { encontrado: false, filme: null, alternativas: [] };
    const alternativas = await Promise.all(metas.slice(1, 6).map(async item => ({
      pagina: item.id,
      titulo: (await localizarConteudo(String(item.name ?? item.id), "Sinopse indisponível.")).titulo,
      ano: item.releaseInfo?.slice?.(0, 4) ?? null,
      poster: proxy(item.poster ?? `https://images.metahub.space/poster/small/${item.id}/img`),
    })));
    const valor: RespostaFilme = {
      encontrado: true,
      filme: serie,
      alternativas,
    };
    cache.set(chave, { at: Date.now(), value: valor });
    return valor;
  } catch {
    return { encontrado: false, filme: null, alternativas: [] };
  }
}

export async function seriePorPagina(pagina: string) {
  return detalhes(pagina);
}
