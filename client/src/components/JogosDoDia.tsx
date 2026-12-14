import { useMemo, useState } from "react";
import { CalendarDays, Download, Edit3, Loader2, RefreshCw, Share2, Trophy } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { baixarBanner, estiloTema, FUNDOS_JOGOS, gerarPngBanner, gerarPngBannerFutebol, type TemaBanner } from "@/lib/artwork";
import type { JogoDoDia } from "@/lib/types";
import { obterLogoMarca, type MarcaConfig } from "@/lib/plaque";

type Props = { marca: MarcaConfig | null | undefined };
const VARIANTES: { nome: string; tema: TemaBanner; etiqueta: string }[] = [
  { nome: "Impacto", tema: "roxo", etiqueta: "JOGO DO DIA" },
  { nome: "Torcida", tema: "verde", etiqueta: "É DIA DE JOGO" },
  { nome: "Destaque", tema: "amarelo", etiqueta: "AO VIVO" },
];

type Edicao = { titulo: string; subtitulo: string };

function chave(id: string, indice: number) { return `${id}-${indice}`; }
function modelo(jogo: JogoDoDia, indice: number): Edicao {
  const variante = VARIANTES[indice];
  return { titulo: `${jogo.abreviacaoMandante} X ${jogo.abreviacaoVisitante}`, subtitulo: `HOJE ${jogo.hora} · ${jogo.canal ?? "CANAL A CONFIRMAR"} · ${jogo.nomeLiga} · ${variante.nome}` };
}

function PainelPreview({ jogos, indice, marca }: { jogos: JogoDoDia[]; indice: number; marca?: MarcaConfig | null }) {
  const logo = obterLogoMarca(marca);
  return <div className="relative aspect-[4/5] overflow-hidden rounded-xl border border-white/15 bg-[#17191e] p-3 shadow-[0_12px_30px_rgba(0,0,0,.45)]" style={{ backgroundImage: `linear-gradient(90deg, rgba(4,7,12,.72), rgba(4,7,12,.94)), url(${FUNDOS_JOGOS[indice]})`, backgroundSize: "cover", backgroundPosition: "center" }}>
    <div className="relative flex h-full flex-col">
      <div className="flex items-start justify-between gap-2"><div className="rounded-md bg-white px-2 py-1 text-center font-display text-[0.65rem] font-black leading-tight text-[#111]">{new Date().toLocaleDateString("pt-BR", { day: "2-digit" })}<br />{new Date().toLocaleDateString("pt-BR", { month: "2-digit" })}</div><strong className="pt-2 text-[0.7rem] font-black uppercase text-white">{new Date().toLocaleDateString("pt-BR", { weekday: "long" })}</strong></div>
      <div className="mt-3 text-[0.6rem] font-black uppercase tracking-[0.15em] text-[#00E5FF]">Jogos do dia</div>
      <div className="mt-2 flex flex-1 flex-col gap-1.5">
        {jogos.slice(0, 5).map(jogo => <div key={jogo.id} className="rounded-lg bg-[rgba(24,26,31,.92)] px-2 py-2 text-[0.52rem] text-white shadow-lg"><div className="flex items-center justify-between gap-1 text-[0.45rem] uppercase text-[#B0C4DE]"><span>{jogo.nomeLiga}</span><b>{jogo.hora}</b></div><div className="mt-1 flex items-center justify-between gap-1"><span className="flex min-w-0 items-center gap-1 truncate font-bold">{jogo.escudoMandante && <img src={jogo.escudoMandante} alt="" className="h-5 w-5 object-contain" />}{jogo.abreviacaoMandante}</span><b className="text-[#00E5FF]">VS</b><span className="flex min-w-0 items-center gap-1 truncate font-bold">{jogo.abreviacaoVisitante}{jogo.escudoVisitante && <img src={jogo.escudoVisitante} alt="" className="h-5 w-5 object-contain" />}</span></div><div className="mt-1 truncate text-right text-[0.44rem] text-[#B0C4DE]">{jogo.canal ?? "CANAL A CONFIRMAR"}</div></div>)}
      </div>
      <div className="mt-2 rounded-full bg-white px-2 py-1 text-center text-[0.53rem] font-black uppercase tracking-wide text-[#172638]">Todos os jogos ao vivo</div>
      {logo && <img src={logo} alt="" className="absolute bottom-12 right-3 max-h-8 max-w-[30%] object-contain drop-shadow-lg" />}
    </div>
  </div>;
}

export default function JogosDoDia({ marca }: Props) {
  const jogos = trpc.jogos.hoje.useQuery(undefined, { staleTime: 10 * 60_000 });
  const logo = obterLogoMarca(marca);
  const [edicoes, setEdicoes] = useState<Record<string, Edicao>>({});
  const [editando, setEditando] = useState<string | null>(null);
  const [baixando, setBaixando] = useState<string | null>(null);
  const [baixandoPainel, setBaixandoPainel] = useState<number | null>(null);

  const dataFormatada = useMemo(() => jogos.data?.data ? new Date(`${jogos.data.data}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "long" }) : "hoje", [jogos.data?.data]);
  const obterEdicao = (jogo: JogoDoDia, indice: number) => edicoes[chave(jogo.id, indice)] ?? modelo(jogo, indice);
  const atualizar = (id: string, indice: number, parcial: Partial<Edicao>) => {
    const key = chave(id, indice);
    const jogo = jogos.data?.jogos.find(item => item.id === id);
    if (!jogo) return;
    setEdicoes(atual => ({ ...atual, [key]: { ...obterEdicao(jogo, indice), ...parcial } }));
  };
  const baixar = async (jogo: JogoDoDia, indice: number) => {
    const key = chave(jogo.id, indice);
    setBaixando(key);
    try {
      const edicao = obterEdicao(jogo, indice);
      const blob = await gerarPngBanner({ ...edicao, tema: VARIANTES[indice].tema, imagemFundo: FUNDOS_JOGOS[indice], whatsapp: marca?.whatsapp, etiqueta: `MAGO SUPREMO · ${VARIANTES[indice].etiqueta}` }, marca);
      baixarBanner(blob, `${jogo.abreviacaoMandante}-${jogo.abreviacaoVisitante}`);
      toast.success("Banner do jogo baixado");
    } catch { toast.error("Não foi possível gerar o banner"); }
    finally { setBaixando(null); }
  };
  const baixarPainel = async (indice: number) => {
    const lista = jogos.data?.jogos ?? [];
    if (!lista.length || !jogos.data?.data) return;
    setBaixandoPainel(indice);
    try {
      const blob = await gerarPngBannerFutebol(lista.slice(0, 5), jogos.data.data, indice, marca);
      baixarBanner(blob, `jogos-do-dia-${indice + 1}`);
      toast.success("Painel vertical de jogos baixado");
    } catch { toast.error("Não foi possível gerar o painel de jogos"); }
    finally { setBaixandoPainel(null); }
  };

  if (jogos.isLoading) return <div className="neon-card flex items-center justify-center gap-3 p-12 text-sm text-[#B0C4DE]"><Loader2 className="h-5 w-5 animate-spin" /> Buscando os jogos de hoje...</div>;
  if (jogos.isError) return <div className="neon-card flex flex-col items-center gap-4 p-10 text-center"><Trophy className="h-10 w-10 text-[#0057FF]" /><p className="text-sm text-[#9AD9FF]">Não foi possível consultar os jogos agora.</p><button type="button" onClick={() => jogos.refetch()} className="btn-neon btn-yellow btn-sm"><RefreshCw className="h-4 w-4" /> Tentar novamente</button></div>;

  return <div className="space-y-6">
    <section className="neon-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4"><div className="flex items-start gap-3"><CalendarDays className="mt-1 h-5 w-5 text-[#00E5FF]" /><div><h1 className="font-display text-xl uppercase tracking-[0.14em] text-[#00E5FF]">Jogos do dia</h1><p className="mt-1 text-sm text-[#B0C4DE]">{jogos.data?.fallback ? "Não há jogos hoje; mostrando a agenda de amanhã" : "Agenda atualizada automaticamente"} para {dataFormatada}, no horário de Brasília.</p></div></div><button type="button" onClick={() => jogos.refetch()} className="btn-neon btn-ghost btn-sm"><RefreshCw className="h-4 w-4" /> Atualizar</button></div>
    </section>

    {!jogos.data?.jogos.length ? <div className="neon-card p-10 text-center"><Trophy className="mx-auto h-10 w-10 text-[#6F86A3]" /><p className="mt-3 font-display text-sm uppercase tracking-[0.14em] text-[#B0C4DE]">Nenhum jogo encontrado para hoje</p><p className="mt-2 text-sm text-[#6F86A3]">A agenda pública ainda não retornou partidas para esta data.</p></div> : <div className="space-y-6">
      <section className="neon-card p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-display text-lg uppercase tracking-[0.1em] text-[#00E5FF]">Painéis verticais do dia</h2><p className="mt-1 text-sm text-[#B0C4DE]">Formato editorial inspirado na referência: jogador, data, escudos, horários e canais.</p></div><span className="neon-badge neon-badge-yellow">Até 5 jogos por arte</span></div>
        <div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map(indice => <article key={indice}><PainelPreview jogos={jogos.data?.jogos ?? []} indice={indice} marca={marca} /><button type="button" onClick={() => baixarPainel(indice)} disabled={baixandoPainel === indice} className="btn-neon btn-yellow mt-3 w-full text-[0.66rem]">{baixandoPainel === indice ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} Baixar painel vertical</button></article>)}</div>
      </section>
      {(jogos.data?.jogos ?? []).map(jogo => <section key={jogo.id} className="neon-card p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><span className="neon-badge neon-badge-yellow">{jogo.hora}</span><span className="ml-2 text-xs uppercase tracking-[0.14em] text-[#6F86A3]">{jogo.nomeLiga}</span><span className="ml-2 text-xs text-[#B0C4DE]">{jogo.canal ?? "Canal a confirmar"}</span></div><span className="text-xs text-[#6F86A3]">{jogo.estadio ?? "Partida do dia"}</span></div>
        <div className="mb-5 flex items-center justify-center gap-4 rounded-xl bg-[rgba(2,10,26,0.48)] px-4 py-4 sm:gap-8"><div className="text-right text-sm font-bold text-white sm:text-base">{jogo.mandante}</div><span className="font-display text-lg text-[#00E5FF]">X</span><div className="text-left text-sm font-bold text-white sm:text-base">{jogo.visitante}</div></div>
        <div className="grid gap-4 lg:grid-cols-3">{VARIANTES.map((variante, indice) => { const key = chave(jogo.id, indice); const edicao = obterEdicao(jogo, indice); const estilo = estiloTema(variante.tema, FUNDOS_JOGOS[indice]); return <article key={key} className="rounded-xl border border-[rgba(0,87,255,0.45)] bg-[rgba(2,10,26,0.35)] p-2 shadow-[0_0_22px_rgba(0,87,255,.2)]"><div className="relative aspect-video overflow-hidden rounded-lg p-4" style={estilo}><div className="absolute inset-0 bg-[rgba(4,24,54,.45)]" /><div className="relative flex h-full flex-col justify-center"><span className="text-[0.55rem] font-bold uppercase tracking-[0.2em] text-white/85">{variante.etiqueta}</span><strong className="mt-2 font-display text-xl font-black text-[#00E5FF] drop-shadow-[0_0_12px_rgba(0,229,255,.9)] sm:text-2xl">{edicao.titulo}</strong><span className="mt-2 text-xs font-semibold text-white sm:text-sm">{edicao.subtitulo}</span></div>{logo && <img src={logo} alt="" className="absolute bottom-3 right-3 max-h-8 max-w-[22%] object-contain drop-shadow-lg" />}</div>{editando === key ? <div className="mt-2 space-y-2"><input className="neon-input !p-2 text-sm" value={edicao.titulo} onChange={evento => atualizar(jogo.id, indice, { titulo: evento.target.value })} /><input className="neon-input !p-2 text-sm" value={edicao.subtitulo} onChange={evento => atualizar(jogo.id, indice, { subtitulo: evento.target.value })} /></div> : null}<div className="mt-3 flex flex-wrap gap-1.5"><button type="button" onClick={() => setEditando(editando === key ? null : key)} className="btn-neon btn-ghost btn-sm !px-2.5 !text-[0.6rem]"><Edit3 className="h-3.5 w-3.5" /> Editar</button><button type="button" onClick={() => baixar(jogo, indice)} disabled={baixando === key} className="btn-neon btn-yellow btn-sm !px-2.5 !text-[0.6rem]">{baixando === key ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} Baixar</button><button type="button" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`*${edicao.titulo}*\n${edicao.subtitulo}\n\nMAGO SUPREMO`)}`, "_blank", "noopener,noreferrer")} className="btn-neon btn-whatsapp btn-sm !px-2.5 !text-[0.6rem]"><Share2 className="h-3.5 w-3.5" /> WhatsApp</button></div></article>; })}</div>
      </section>)}
    </div>}
  </div>;
}
