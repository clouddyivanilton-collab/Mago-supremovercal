import { invokeLLM } from "./_core/llm";

export type TextoLocalizado = {
  titulo: string;
  sinopse: string;
};

const cache = new Map<string, { at: number; value: TextoLocalizado }>();
const CACHE_TTL = 1000 * 60 * 60 * 24;
const MODEL = "gemini-3.5-flash-lite";

function chaveCache(titulo: string, sinopse: string) {
  return `${titulo.trim().toLocaleLowerCase("pt-BR")}::${sinopse.trim().slice(0, 600)}`;
}

function textoDaResposta(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .map(parte => (parte && typeof parte === "object" && "text" in parte ? String((parte as { text?: unknown }).text ?? "") : ""))
    .join("\n");
}

function parsearJson(texto: string): TextoLocalizado | null {
  const limpo = texto.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/i, "");
  try {
    const valor = JSON.parse(limpo) as Partial<TextoLocalizado>;
    if (typeof valor.titulo === "string" && typeof valor.sinopse === "string" && valor.titulo.trim() && valor.sinopse.trim()) {
      return { titulo: valor.titulo.trim(), sinopse: valor.sinopse.trim() };
    }
  } catch {
    // Alguns provedores podem envolver o JSON em texto; tenta extrair o primeiro objeto.
    const inicio = limpo.indexOf("{");
    const fim = limpo.lastIndexOf("}");
    if (inicio >= 0 && fim > inicio) {
      try {
        const valor = JSON.parse(limpo.slice(inicio, fim + 1)) as Partial<TextoLocalizado>;
        if (typeof valor.titulo === "string" && typeof valor.sinopse === "string" && valor.titulo.trim() && valor.sinopse.trim()) {
          return { titulo: valor.titulo.trim(), sinopse: valor.sinopse.trim() };
        }
      } catch {
        // Fallback abaixo mantém os dados originais em vez de bloquear a pesquisa.
      }
    }
  }
  return null;
}

/**
 * Normaliza somente dados de fallback (Cinemeta/IMDb) para português brasileiro.
 * Nunca lança erro: uma indisponibilidade do tradutor não pode impedir a busca.
 */
export async function localizarConteudo(titulo: string, sinopse: string | null | undefined): Promise<TextoLocalizado> {
  const original = { titulo: titulo.trim(), sinopse: (sinopse ?? "Sinopse indisponível.").trim() || "Sinopse indisponível." };
  if (!original.titulo || !original.sinopse) return original;

  const chave = chaveCache(original.titulo, original.sinopse);
  const hit = cache.get(chave);
  if (hit && Date.now() - hit.at < CACHE_TTL) return hit.value;

  try {
    const resposta = await invokeLLM({
      model: MODEL,
      maxTokens: 700,
      messages: [
        {
          role: "system",
          content: "Você localiza metadados de filmes e séries para português brasileiro. Preserve nomes próprios e marcas, e preserve títulos oficialmente mantidos em inglês (por exemplo, Breaking Bad). Para títulos descritivos e alternativas sem forma brasileira conhecida, traduza de modo natural para português do Brasil; não deixe o título em inglês por comodidade. Escreva uma sinopse natural em português do Brasil, sem inventar fatos. Retorne exclusivamente JSON válido no formato {\"titulo\":\"...\",\"sinopse\":\"...\"}.",
        },
        {
          role: "user",
          content: `Título recebido: ${original.titulo}\nSinopse recebida: ${original.sinopse}`,
        },
      ],
    });
    const localizado = parsearJson(textoDaResposta(resposta.choices?.[0]?.message?.content));
    if (localizado) {
      cache.set(chave, { at: Date.now(), value: localizado });
      if (cache.size > 500) cache.delete(cache.keys().next().value as string);
      return localizado;
    }
  } catch (error) {
    console.warn("[Localização] tradução pt-BR indisponível; mantendo fonte original:", (error as Error).message);
  }

  return original;
}

export function traduzirGeneroPt(genero: string): string {
  const mapa: Record<string, string> = {
    action: "Ação", adventure: "Aventura", animation: "Animação", biography: "Biografia", comedy: "Comédia",
    crime: "Crime", documentary: "Documentário", drama: "Drama", family: "Família", fantasy: "Fantasia",
    history: "História", horror: "Terror", music: "Música", musical: "Musical", mystery: "Mistério",
    romance: "Romance", "sci-fi": "Ficção científica", "science fiction": "Ficção científica", "sci fi": "Ficção científica",
    sport: "Esporte", thriller: "Suspense", war: "Guerra", western: "Faroeste", "tv movie": "Filme de TV",
  };
  return mapa[genero.trim().toLowerCase()] ?? genero;
}
