type EventoEspn = {
  id: string;
  name?: string;
  date?: string;
  shortName?: string;
  competitions?: Array<{
    venue?: { fullName?: string };
    broadcasts?: Array<{ names?: string[] }>;
    competitors?: Array<{
      homeAway?: "home" | "away";
      team?: { displayName?: string; abbreviation?: string; logo?: string };
    }>;
  }>;
  leagues?: Array<{ name?: string; abbreviation?: string }>;
};

type RespostaEspn = { events?: EventoEspn[] };

const LIGAS = ["bra.1", "bra.copa_do_brasil", "eng.1", "esp.1", "ita.1", "ger.1", "fra.1", "arg.1", "usa.1", "uefa.champions"];
const cache = new Map<string, { expira: number; jogos: JogoDoDia[] }>();

export type JogoDoDia = {
  id: string;
  liga: string;
  nomeLiga: string;
  mandante: string;
  visitante: string;
  abreviacaoMandante: string;
  abreviacaoVisitante: string;
  escudoMandante: string | null;
  escudoVisitante: string | null;
  inicio: string;
  hora: string;
  estadio: string | null;
  canal: string | null;
};

function dataBrasil(deslocamento = 0) {
  const agora = new Date();
  agora.setUTCDate(agora.getUTCDate() + deslocamento);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
}

function horaBrasil(valor: string) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date(valor));
}

async function buscarLiga(liga: string, data: string): Promise<JogoDoDia[]> {
  const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${liga}/scoreboard?dates=${data.replaceAll("-", "")}`;
  const resposta = await fetch(url, { headers: { "User-Agent": "MagoSupremo/1.0", Accept: "application/json" } });
  if (!resposta.ok) return [];
  const json = (await resposta.json()) as RespostaEspn;
  return (json.events ?? []).flatMap(evento => {
    const competicao = evento.competitions?.[0];
    const times = competicao?.competitors ?? [];
    const mandante = times.find(time => time.homeAway === "home")?.team;
    const visitante = times.find(time => time.homeAway === "away")?.team;
    if (!mandante?.displayName || !visitante?.displayName || !evento.date) return [];
    return [{
      id: evento.id,
      liga,
      nomeLiga: evento.leagues?.[0]?.name ?? liga.toUpperCase(),
      mandante: mandante.displayName,
      visitante: visitante.displayName,
      abreviacaoMandante: mandante.abbreviation ?? mandante.displayName.slice(0, 3).toUpperCase(),
      abreviacaoVisitante: visitante.abbreviation ?? visitante.displayName.slice(0, 3).toUpperCase(),
      escudoMandante: mandante.logo ?? null,
      escudoVisitante: visitante.logo ?? null,
      inicio: evento.date,
      hora: horaBrasil(evento.date),
      estadio: competicao?.venue?.fullName ?? null,
      canal: competicao?.broadcasts?.flatMap(item => item.names ?? [])[0] ?? null,
    }];
  });
}

export async function buscarJogosDoDia() {
  const hoje = dataBrasil();
  const buscarData = async (data: string) => {
    const salvo = cache.get(data);
    if (salvo && salvo.expira > Date.now()) return salvo.jogos;
    const resultados = await Promise.allSettled(LIGAS.map(liga => buscarLiga(liga, data)));
    const jogos = resultados
      .flatMap(resultado => resultado.status === "fulfilled" ? resultado.value : [])
      .sort((a, b) => a.inicio.localeCompare(b.inicio))
      .filter((jogo, indice, lista) => lista.findIndex(item => item.id === jogo.id) === indice)
      .slice(0, 60);
    cache.set(data, { expira: Date.now() + 15 * 60_000, jogos });
    return jogos;
  };
  const jogosHoje = await buscarData(hoje);
  if (jogosHoje.length) return { data: hoje, jogos: jogosHoje, fallback: false as boolean };
  const amanha = dataBrasil(1);
  return { data: amanha, jogos: await buscarData(amanha), fallback: true as boolean };
}
