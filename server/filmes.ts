/**
 * Movie lookup for the FILMES tab.
 *
 * Primary source is the Portuguese Wikipedia (full synopsis + poster in pt-BR),
 * enriched with IMDb data from the public Cinemeta endpoint (rating, runtime,
 * genres, official trailer). When a TMDB_API_KEY is configured the TMDB API is
 * used first, since it already returns everything localized in pt-BR.
 */

import { localizarConteudo } from "./localizacao";

const UA = "MagoSupremo/1.0 (neon plaque app; contato: suporte@magosupremo.app)";

export type AlternativaFilme = {
  pagina: string;
  titulo: string;
  ano: string | null;
  poster: string | null;
};

export type FilmeResultado = {
  id: string;
  titulo: string;
  tituloOriginal: string | null;
  ano: string | null;
  duracao: string | null;
  nota: string | null;
  generos: string[];
  sinopse: string;
  poster: string | null;
  backdrop: string | null;
  cenas?: string[];
  trailer: string | null;
  elenco?: string[];
  elencoDetalhado?: { nome: string; personagem?: string | null; foto?: string | null }[];
  avaliacoes?: { nome: string; data?: string | null; nota?: string | number | null; texto?: string | null }[];
  semelhantes?: { titulo: string; ano: string | null; poster: string | null; pagina?: string }[];
  pagina: string;
  fonte: string;
};

export type RespostaFilme = {
  encontrado: boolean;
  filme: FilmeResultado | null;
  alternativas: AlternativaFilme[];
};

const cache = new Map<string, { at: number; value: unknown }>();
const CACHE_TTL = 1000 * 60 * 60 * 6;

async function comCache<T>(chave: string, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(chave);
  if (hit && Date.now() - hit.at < CACHE_TTL) return hit.value as T;
  const value = await fn();
  cache.set(chave, { at: Date.now(), value });
  if (cache.size > 300) {
    const maisAntiga = [...cache.entries()].sort((a, b) => a[1].at - b[1].at)[0];
    if (maisAntiga) cache.delete(maisAntiga[0]);
  }
  return value;
}

function proxied(url: string | null | undefined): string | null {
  if (!url) return null;
  return `/api/poster?u=${encodeURIComponent(url)}`;
}

function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

async function pegarJson(url: string, timeoutMs = 12000): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} em ${url}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/* ------------------------------------------------------------------ */
/* Text helpers for Wikipedia wikitext                                 */
/* ------------------------------------------------------------------ */

function limparWiki(texto: string): string {
  let t = texto;
  t = t.replace(/<!--[\s\S]*?-->/g, "");
  t = t.replace(/<ref[^>]*\/>/gi, "");
  t = t.replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "");
  for (let i = 0; i < 6; i += 1) {
    const antes = t;
    t = t.replace(/\{\{[^{}]*\}\}/g, "");
    if (antes === t) break;
  }
  t = t.replace(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/g, "$1");
  t = t.replace(/\[https?:\/\/[^\s\]]+\s+([^\]]+)\]/g, "$1");
  t = t.replace(/\[https?:\/\/[^\s\]]+\]/g, "");
  t = t.replace(/'''/g, "").replace(/''/g, "");
  t = t.replace(/<\/?[a-z][^>]*>/gi, "");
  t = t.replace(/^\s*[*#:;]+\s*/gm, "");
  t = t.replace(/[ \t]+/g, " ");
  t = t.replace(/\n{3,}/g, "\n\n");
  return t.trim();
}

function extrairSecao(wikitext: string, nomes: string[]): string | null {
  const linhas = wikitext.split("\n");
  const partes: string[] = [];
  let capturando = false;
  let nivel = 0;
  for (const linha of linhas) {
    const titulo = linha.match(/^(={2,6})\s*(.+?)\s*\1\s*$/);
    if (titulo) {
      if (capturando && titulo[1].length <= nivel) break;
      if (!capturando && nomes.some(n => normalizar(titulo[2]).includes(n))) {
        capturando = true;
        nivel = titulo[1].length;
        continue;
      }
    }
    if (capturando) partes.push(linha);
  }
  if (!partes.length) return null;
  const texto = limparWiki(partes.join("\n"));
  return texto.length > 60 ? texto : null;
}

function formatarDuracao(minutos: number | null): string | null {
  if (!minutos || Number.isNaN(minutos)) return null;
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (h <= 0) return `${m} min`;
  return m > 0 ? `${h}h ${m}min` : `${h}h`;
}

function duracaoDeTexto(texto: string | null): string | null {
  if (!texto) return null;
  const horas = texto.match(/(\d+)\s*h(?:oras?)?/i);
  const minutos = texto.match(/(\d+)\s*min/i);
  if (horas || minutos) return formatarDuracao(Number(horas?.[1] ?? 0) * 60 + Number(minutos?.[1] ?? 0));
  return null;
}

const GENEROS_PT: Record<string, string> = {
  action: "Ação",
  adventure: "Aventura",
  animation: "Animação",
  biography: "Biografia",
  comedy: "Comédia",
  crime: "Crime",
  documentary: "Documentário",
  drama: "Drama",
  family: "Família",
  fantasy: "Fantasia",
  history: "História",
  horror: "Terror",
  music: "Música",
  musical: "Musical",
  mystery: "Mistério",
  romance: "Romance",
  "sci-fi": "Ficção científica",
  "science fiction": "Ficção científica",
  "sci fi": "Ficção científica",
  sport: "Esporte",
  thriller: "Suspense",
  war: "Guerra",
  western: "Faroeste",
  short: "Curta-metragem",
  "film-noir": "Noir",
  news: "Notícias",
  "tv movie": "Filme de TV",
};

function traduzirGenero(genero: string): string {
  return GENEROS_PT[genero.trim().toLowerCase()] ?? genero;
}

/* ------------------------------------------------------------------ */
/* Wikipedia (pt) provider                                             */
/* ------------------------------------------------------------------ */

type CandidatoWiki = {
  titulo: string;
  descricao: string;
  ano: string | null;
  poster: string | null;
  extract: string;
};

async function buscarCandidatosWiki(query: string): Promise<CandidatoWiki[]> {
  const url = new URL("https://pt.wikipedia.org/w/api.php");
  url.search = new URLSearchParams({
    action: "query",
    list: "search",
    srsearch: query,
    srlimit: "8",
    srnamespace: "0",
    format: "json",
  }).toString();

  const dados = await pegarJson(url.toString());
  const resultados: { title: string }[] = dados?.query?.search ?? [];
  const candidatos: CandidatoWiki[] = [];

  for (const item of resultados.slice(0, 6)) {
    try {
      const resumo = await pegarJson(
        `https://pt.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(item.title.replace(/ /g, "_"))}`
      );
      if (!resumo || resumo.type === "disambiguation") continue;
      const descricao: string = resumo.description ?? "";
      const extract: string = resumo.extract ?? "";
      const pareceFilme = /filme/i.test(descricao) || / é (um|uma) filme/i.test(extract) || /filme de/i.test(extract.slice(0, 400));
      if (!pareceFilme) continue;
      const ano = (descricao.match(/\b(19|20)\d{2}\b/) ?? extract.match(/filme[^.]{0,60}?\b(19|20)\d{2}\b/))?.[0] ?? null;
      candidatos.push({
        titulo: resumo.title ?? item.title,
        descricao,
        ano,
        poster: proxied(resumo.originalimage?.source ?? resumo.thumbnail?.source),
        extract,
      });
    } catch {
      // ignora candidatos com falha de rede
    }
  }

  return candidatos;
}

async function detalhesWiki(candidato: CandidatoWiki): Promise<FilmeResultado> {
  const tituloPagina = limparTitulo(candidato.titulo);
  const paginaUrl = new URL("https://pt.wikipedia.org/w/api.php");
  paginaUrl.search = new URLSearchParams({
    action: "parse",
    page: candidato.titulo,
    prop: "wikitext",
    format: "json",
    formatversion: "2",
    redirects: "1",
  }).toString();

  let wikitext = "";
  try {
    const dados = await pegarJson(paginaUrl.toString());
    wikitext = dados?.parse?.wikitext ?? "";
  } catch {
    wikitext = "";
  }

  const texto = await textoPlano(candidato.titulo);
  const tituloPt = tituloEmPortugues(wikitext, (texto || candidato.extract).slice(0, 1600)) ?? tituloPagina;

  let imdb = wikitext.match(/tt\d{7,8}/)?.[0] ?? null;
  if (!imdb) {
    const campoImdb = wikitext.match(/\|\s*imdb_id\s*=\s*(\d{7,8})/i)?.[1];
    if (campoImdb) imdb = `tt${campoImdb}`;
  }
  if (!imdb) imdb = await imdbPorTitulo(tituloPagina);

  let meta: any = null;
  if (imdb) {
    try {
      const dados = await pegarJson(`https://v3-cinemeta.strem.io/meta/movie/${imdb}.json`);
      meta = dados?.meta ?? null;
    } catch {
      meta = null;
    }
  }

  const sinopseSecao = extrairSecao(texto || wikitext, ["sinopse", "enredo", "trama", "historia"]);

  const sinopse = (sinopseSecao ?? candidato.extract ?? "").slice(0, 2600).trim();

  const generos = meta?.genres?.length
    ? (meta.genres as string[]).map(traduzirGenero).slice(0, 4)
    : (() => {
        const generoWiki = wikitext.match(/\|\s*g[êe]nero\s*=\s*([^\n|]+)/i)?.[1];
        return generoWiki ? limparWiki(generoWiki).replace(/[\[\]]/g, "").split(/,\s*|\s+e\s+/).map(item => item.trim()).filter(Boolean).slice(0, 4) : [];
      })();

  const ano = anoDoArtigo(wikitext, candidato) ?? meta?.year ?? null;
  const duracao = duracaoDeTexto(meta?.runtime ?? null) ?? duracaoDeTexto(wikitext.match(/\|\s*dura[çc][ãa]o\s*=\s*([^\n]+)/i)?.[1] ?? null);
  const elencoTexto = wikitext.match(/\|\s*(?:elenco|elenco_principal|protagonistas)\s*=\s*([^\n]+)/i)?.[1] ?? "";
  const elenco = elencoTexto ? limparWiki(elencoTexto).split(/,|;|\n/).map(item => item.trim()).filter(Boolean).slice(0, 8) : [];

  return {
    id: imdb ?? candidato.titulo,
    titulo: tituloPt,
    tituloOriginal: meta?.name && normalizar(meta.name) !== normalizar(tituloPt) ? meta.name : null,
    ano,
    duracao,
    nota: meta?.imdbRating ?? null,
    generos,
    sinopse: sinopse || "Sinopse indisponível.",
    poster: candidato.poster ?? proxied(meta?.poster ?? null),
    backdrop: proxied(meta?.background ?? null),
    cenas: meta?.background ? [proxied(meta.background)].filter(Boolean) as string[] : [],
    trailer: meta?.trailers?.[0]?.source ?? null,
    elenco: (meta?.cast ?? meta?.actors ?? elenco).map((item: any) => typeof item === "string" ? item : item?.name).filter(Boolean).slice(0, 8),
    elencoDetalhado: (meta?.cast ?? []).slice(0, 9).map((item: any) => ({
      nome: typeof item === "string" ? item : item?.name,
      personagem: item?.character ?? null,
      foto: proxied(item?.image ?? item?.profile ?? null),
    })).filter((item: any) => item.nome),
    pagina: candidato.titulo,
    fonte: "Wikipédia (pt)",
  };
}

/** "Cidade de Deus (filme)" -> "Cidade de Deus" */
function limparTitulo(titulo: string): string {
  return titulo.replace(/\s*\((?:filme|longa|filme de)[^)]*\)\s*$/i, "").trim() || titulo;
}

/** Brazilian/Portuguese title from the infobox or the lead sentence. */
function tituloEmPortugues(wikitext: string, extract: string): string | null {
  // Citations ("|título=Box Office Mojo" inside <ref>) must not be read as titles.
  const cabecalho = wikitext.replace(/<ref[\s\S]*?<\/ref>/gi, "").slice(0, 6000);
  const campo = (nome: string): string | null => {
    const bruto = cabecalho.match(new RegExp(`\\|\\s*${nome}\\s*=\\s*([^\\n|]+)`, "i"))?.[1];
    const limpo = bruto ? limparWiki(bruto).replace(/^["'“”]+|["'“”]+$/g, "").trim() : "";
    return limpo.length > 1 && limpo.length < 90 ? limpo : null;
  };

  const doLead = (marcador: string) =>
    extract.match(new RegExp(`\\b(?:${marcador}):\\s*([^;)]+)`, "i"))?.[1]?.trim() ?? null;

  return (
    doLead("bra|br") ??
    campo("t[íi]tulo-(?:brasil|bra|br)") ??
    doLead("prt|por") ??
    campo("t[íi]tulo-(?:prt|pt|por)") ??
    campo("t[íi]tulo") ??
    campo("nome")
  );
}

/** Release year from the infobox date template or the lead sentence. */
function anoDoArtigo(wikitext: string, candidato: CandidatoWiki): string | null {
  const lancamento = wikitext.match(/\|\s*lan[çc]amento\s*=\s*([^\n]+)/i)?.[1] ?? "";
  const doInfobox = lancamento.match(/\b(19|20)\d{2}\b/)?.[0];
  if (doInfobox) return doInfobox;
  const campoAno = wikitext.match(/\|\s*ano\s*=\s*((?:19|20)\d{2})/i)?.[1];
  if (campoAno) return campoAno;
  const doTexto = candidato.extract.match(/\b(19|20)\d{2}\b/)?.[0];
  return doTexto ?? candidato.ano;
}

const cacheImdb = new Map<string, string | null>();

const cacheTextoPlano = new Map<string, string>();

/** Full article as plain text (no wiki markup, no image captions). */
async function textoPlano(titulo: string): Promise<string> {
  const emCache = cacheTextoPlano.get(titulo);
  if (emCache !== undefined) return emCache;
  try {
    const url = new URL("https://pt.wikipedia.org/w/api.php");
    url.search = new URLSearchParams({
      action: "query",
      prop: "extracts",
      explaintext: "1",
      exsectionformat: "wiki",
      redirects: "1",
      titles: titulo,
      format: "json",
      formatversion: "2",
    }).toString();
    const dados = await pegarJson(url.toString());
    const texto: string = dados?.query?.pages?.[0]?.extract ?? "";
    cacheTextoPlano.set(titulo, texto);
    return texto;
  } catch {
    cacheTextoPlano.set(titulo, "");
    return "";
  }
}

/** Finds an IMDb id when the article has no imdb_id field (Wikidata-driven infobox). */
async function imdbPorTitulo(titulo: string): Promise<string | null> {
  const chave = normalizar(titulo);
  if (cacheImdb.has(chave)) return cacheImdb.get(chave) ?? null;
  try {
    const dados = await pegarJson(
      `https://v3-cinemeta.strem.io/catalog/movie/top/search=${encodeURIComponent(titulo)}.json`
    );
    const metas: any[] = dados?.metas ?? [];
    const alvo = normalizar(titulo);
    const escolhido =
      metas.find(m => normalizar(m.name ?? "") === alvo) ??
      metas.find(m => normalizar(m.name ?? "").includes(alvo) || alvo.includes(normalizar(m.name ?? ""))) ??
      metas[0] ??
      null;
    const id: string | null = escolhido?.id ?? null;
    cacheImdb.set(chave, id);
    return id;
  } catch {
    cacheImdb.set(chave, null);
    return null;
  }
}

async function buscarNaWiki(query: string): Promise<RespostaFilme> {
  let candidatos = await buscarCandidatosWiki(query);
  if (!candidatos.length) candidatos = await buscarCandidatosWiki(`${query} filme`);
  if (!candidatos.length) return { encontrado: false, filme: null, alternativas: [] };

  const alvo = normalizar(query);
  const melhor =
    candidatos.find(c => normalizar(c.titulo) === alvo) ??
    candidatos.find(c => normalizar(c.titulo).startsWith(alvo) || alvo.startsWith(normalizar(c.titulo))) ??
    candidatos[0];

  const filme = await detalhesWiki(melhor);
  const alternativas = await Promise.all(candidatos
    .filter(c => c.titulo !== melhor.titulo)
    .slice(0, 5)
    .map(async c => ({
      pagina: c.titulo,
      titulo: (await localizarConteudo(limparTitulo(c.titulo), "Sinopse indisponível.")).titulo,
      ano: c.ano,
      poster: c.poster,
    })));

  return {
    encontrado: true,
    filme,
    alternativas,
  };
}

/* ------------------------------------------------------------------ */
/* Cinemeta (IMDb) fallback                                            */
/* ------------------------------------------------------------------ */

async function buscarNoImdb(query: string): Promise<RespostaFilme> {
  const dados = await pegarJson(
    `https://v3-cinemeta.strem.io/catalog/movie/top/search=${encodeURIComponent(query)}.json`
  );
  const metas: any[] = dados?.metas ?? [];
  if (!metas.length) return { encontrado: false, filme: null, alternativas: [] };

  const filme = await filmeDoImdb(metas[0].id);
  if (!filme) return { encontrado: false, filme: null, alternativas: [] };

  const alternativas = await Promise.all(metas.slice(1, 6).map(async x => ({
    pagina: x.id,
    titulo: (await localizarConteudo(String(x.name ?? x.id), "Sinopse indisponível.")).titulo,
    ano: x.releaseInfo ?? null,
    poster: proxied(`https://images.metahub.space/poster/small/${x.id}/img`),
  })));

  return {
    encontrado: true,
    filme,
    alternativas,
  };
}

async function filmeDoImdb(imdbId: string): Promise<FilmeResultado | null> {
  const meta = await pegarJson(`https://v3-cinemeta.strem.io/meta/movie/${imdbId}.json`);
  const m = meta?.meta;
  if (!m) return null;
  const id = m.imdb_id ?? imdbId;
  const localizado = await localizarConteudo(String(m.name ?? imdbId), m.description ?? "Sinopse indisponível.");
  return {
    id,
    titulo: localizado.titulo,
    tituloOriginal: localizado.titulo !== m.name ? m.name : null,
    ano: m.year ?? null,
    duracao: duracaoDeTexto(m.runtime ?? null),
    nota: m.imdbRating ?? null,
    generos: (m.genres ?? []).map(traduzirGenero).slice(0, 4),
    sinopse: localizado.sinopse,
    poster: proxied(`https://images.metahub.space/poster/medium/${id}/img`),
    backdrop: proxied(`https://images.metahub.space/background/medium/${id}/img`),
    cenas: [proxied(`https://images.metahub.space/background/medium/${id}/img`)].filter(Boolean) as string[],
    trailer: m.trailers?.[0]?.source ?? null,
    elenco: (m.cast ?? m.actors ?? []).map((item: any) => typeof item === "string" ? item : item?.name).filter(Boolean).slice(0, 8),
    elencoDetalhado: (m.cast ?? []).slice(0, 9).map((item: any) => ({
      nome: typeof item === "string" ? item : item?.name,
      personagem: item?.character ?? null,
      foto: proxied(item?.image ?? item?.profile ?? null),
    })).filter((item: any) => item.nome),
    pagina: id,
    fonte: "IMDb",
  };
}

/* ------------------------------------------------------------------ */
/* TMDB (optional, used when TMDB_API_KEY is configured)               */
/* ------------------------------------------------------------------ */

async function buscarNoTmdb(query: string, apiKey: string): Promise<RespostaFilme | null> {
  const base = "https://api.themoviedb.org/3";
  const busca = await pegarJson(
    `${base}/search/movie?api_key=${encodeURIComponent(apiKey)}&language=pt-BR&include_adult=false&query=${encodeURIComponent(query)}`
  );
  const resultados: any[] = busca?.results ?? [];
  if (!resultados.length) return null;

  const escolhido = resultados[0];
  const detalhes = await pegarJson(
    `${base}/movie/${escolhido.id}?api_key=${encodeURIComponent(apiKey)}&language=pt-BR&append_to_response=videos,credits,recommendations,reviews,images&include_image_language=pt,null`
  );
  const trailer = (detalhes?.videos?.results ?? []).find(
    (v: any) => v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser")
  );
  const semelhantes = await Promise.all((detalhes?.recommendations?.results ?? []).slice(0, 3).map(async (item: any) => ({
    titulo: (await localizarConteudo(String(item.title ?? item.original_title ?? "Sugestão"), "Sinopse indisponível.")).titulo,
    ano: (item.release_date ?? "").slice(0, 4) || null,
    poster: proxied(item.poster_path ? `https://image.tmdb.org/t/p/w342${item.poster_path}` : null),
    pagina: String(item.id),
  })));
  const alternativas = await Promise.all(resultados.slice(1, 6).map(async (r: any) => ({
    pagina: String(r.id),
    titulo: (await localizarConteudo(String(r.title ?? r.original_title ?? "Resultado"), "Sinopse indisponível.")).titulo,
    ano: (r.release_date ?? "").slice(0, 4) || null,
    poster: proxied(r.poster_path ? `https://image.tmdb.org/t/p/w200${r.poster_path}` : null),
  })));

  return {
    encontrado: true,
    filme: {
      id: String(detalhes.id),
      titulo: detalhes.title ?? escolhido.title,
      tituloOriginal: detalhes.original_title && detalhes.original_title !== detalhes.title ? detalhes.original_title : null,
      ano: (detalhes.release_date ?? "").slice(0, 4) || null,
      duracao: formatarDuracao(detalhes.runtime ?? null),
      nota: detalhes.vote_average ? Number(detalhes.vote_average).toFixed(1) : null,
      generos: (detalhes.genres ?? []).map((g: any) => g.name).slice(0, 4),
      sinopse: detalhes.overview || "Sinopse indisponível.",
      poster: proxied(detalhes.poster_path ? `https://image.tmdb.org/t/p/w500${detalhes.poster_path}` : null),
      backdrop: proxied(detalhes.backdrop_path ? `https://image.tmdb.org/t/p/w1280${detalhes.backdrop_path}` : null),
      cenas: (detalhes.images?.backdrops ?? []).slice(0, 5).map((item: any) => proxied(`https://image.tmdb.org/t/p/w1280${item.file_path}`)).filter(Boolean),
      trailer: trailer?.key ?? null,
      elenco: (detalhes.credits?.cast ?? []).map((item: any) => item.name).filter(Boolean).slice(0, 8),
      elencoDetalhado: (detalhes.credits?.cast ?? []).slice(0, 9).map((item: any) => ({
        nome: item.name,
        personagem: item.character ?? null,
        foto: proxied(item.profile_path ? `https://image.tmdb.org/t/p/w185${item.profile_path}` : null),
      })),
      avaliacoes: (detalhes.reviews?.results ?? []).slice(0, 3).map((item: any) => ({
        nome: item.author ?? "Usuário",
        data: item.created_at ? new Date(item.created_at).toLocaleDateString("pt-BR") : null,
        nota: item.author_details?.rating ?? null,
        texto: String(item.content ?? "").replace(/\s+/g, " ").slice(0, 220),
      })),
      semelhantes,
      pagina: String(detalhes.id),
      fonte: "TMDB",
    },
    alternativas,
  };
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

export async function buscarFilme(query: string): Promise<RespostaFilme> {
  const termo = query.trim();
  if (!termo) return { encontrado: false, filme: null, alternativas: [] };

  return comCache(`busca:${normalizar(termo)}`, async () => {
    const tmdbKey = process.env.TMDB_API_KEY;
    if (tmdbKey) {
      try {
        const viaTmdb = await buscarNoTmdb(termo, tmdbKey);
        if (viaTmdb) return viaTmdb;
      } catch (error) {
        console.warn("[Filmes] TMDB falhou, usando Wikipédia:", (error as Error).message);
      }
    }

    try {
      const viaWiki = await buscarNaWiki(termo);
      if (viaWiki.encontrado) return viaWiki;
    } catch (error) {
      console.warn("[Filmes] Wikipédia falhou:", (error as Error).message);
    }

    try {
      return await buscarNoImdb(termo);
    } catch (error) {
      console.warn("[Filmes] IMDb falhou:", (error as Error).message);
      return { encontrado: false, filme: null, alternativas: [] };
    }
  });
}

export async function filmePorPagina(pagina: string): Promise<FilmeResultado | null> {
  const chave = pagina.trim();
  if (!chave) return null;

  return comCache(`pagina:${chave}`, async () => {
    if (/^tt\d{7,8}$/.test(chave)) {
      return filmeDoImdb(chave);
    }
    if (/^\d+$/.test(chave) && process.env.TMDB_API_KEY) {
      const base = "https://api.themoviedb.org/3";
      const detalhes = await pegarJson(
        `${base}/movie/${chave}?api_key=${encodeURIComponent(process.env.TMDB_API_KEY)}&language=pt-BR&append_to_response=videos,credits,images&include_image_language=pt,null`
      );
      const trailer = (detalhes?.videos?.results ?? []).find(
        (v: any) => v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser")
      );
      const backdropPath: string | null = detalhes.backdrop_path ?? null;
      return {
        id: String(detalhes.id),
        titulo: detalhes.title,
        tituloOriginal: detalhes.original_title,
        ano: (detalhes.release_date ?? "").slice(0, 4) || null,
        duracao: formatarDuracao(detalhes.runtime ?? null),
        nota: detalhes.vote_average ? Number(detalhes.vote_average).toFixed(1) : null,
        generos: (detalhes.genres ?? []).map((g: any) => g.name),
        sinopse: detalhes.overview || "Sinopse indisponível.",
        poster: proxied(detalhes.poster_path ? `https://image.tmdb.org/t/p/w500${detalhes.poster_path}` : null),
        backdrop: proxied(backdropPath ? `https://image.tmdb.org/t/p/w1280${backdropPath}` : null),
        cenas: (detalhes.images?.backdrops ?? []).slice(0, 5).map((item: any) => proxied(`https://image.tmdb.org/t/p/w1280${item.file_path}`)).filter(Boolean),
        trailer: trailer?.key ?? null,
        pagina: String(detalhes.id),
        fonte: "TMDB",
      } satisfies FilmeResultado;
    }

    const candidatos = await buscarCandidatosWiki(chave);
    const candidato = candidatos.find(c => normalizar(c.titulo) === normalizar(chave)) ?? candidatos[0];
    if (!candidato) return null;
    return detalhesWiki(candidato);
  });
}

export const POSTER_HOSTS = new Set(["upload.wikimedia.org", "images.metahub.space", "image.tmdb.org"]);
