import { useEffect, useMemo, useState } from "react";
import { Check, Download, Edit3, Loader2, Share2, Tv } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { baixarBanner, estiloTema, gerarPngBanner, gerarPngBannerDiario, imagemTemaDivulgacao, IMAGENS_DIVULGACAO, type BannerDiarioData, type TemaBanner } from "@/lib/artwork";
import { obterLogoMarca, type MarcaConfig } from "@/lib/plaque";

type Props = { marca: MarcaConfig | null | undefined; titulo?: string };
type Edicao = { titulo: string; subtitulo: string };

const IDEIAS_DIARIAS: Omit<BannerDiarioData, "dataLabel" | "variacao">[] = [
  { titulo: "FILMES | SÉRIES | FUTEBOL", subtitulo: "Esqueça a procura. Encontre tudo para assistir em um só lugar, com qualidade e praticidade.", chamada: "ASSISTA AGORA" },
  { titulo: "SEU ENTRETENIMENTO | COMEÇA AQUI", subtitulo: "Uma programação completa para a sua família aproveitar todos os dias.", chamada: "VEM CONFERIR" },
  { titulo: "CONTEÚDO | SEM COMPLICAÇÃO", subtitulo: "Novidades, grandes histórias e os jogos do dia reunidos em uma experiência única.", chamada: "GERAR ARTE" },
  { titulo: "A SUA PROGRAMAÇÃO | FAVORITA", subtitulo: "Mais opções para assistir, divulgar e compartilhar com quem você gosta.", chamada: "SAIBA MAIS" },
  { titulo: "TUDO QUE VOCÊ | QUER ASSISTIR", subtitulo: "Filmes, séries e futebol em uma comunicação moderna para seus clientes.", chamada: "ASSINE AGORA" },
  { titulo: "HOJE TEM | MAGO SUPREMO", subtitulo: "Atualize sua divulgação com uma arte nova todos os dias.", chamada: "DIVULGUE HOJE" },
];

function chaveDataBrasil(data: Date) {
  return data.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

function dadosBannerDiario(agora: Date): BannerDiarioData {
  const chave = chaveDataBrasil(agora);
  const base = new Date(`${chave}T12:00:00-03:00`);
  const dia = Math.floor(base.getTime() / 86_400_000);
  const ideia = IDEIAS_DIARIAS[((dia % IDEIAS_DIARIAS.length) + IDEIAS_DIARIAS.length) % IDEIAS_DIARIAS.length];
  const variacao = dia % IDEIAS_DIARIAS.length;
  const fundos = [IMAGENS_DIVULGACAO.cinema, IMAGENS_DIVULGACAO.series, IMAGENS_DIVULGACAO.futebol, IMAGENS_DIVULGACAO.familia, IMAGENS_DIVULGACAO.tv, IMAGENS_DIVULGACAO.entretenimento];
  return { ...ideia, variacao, imagemFundo: fundos[variacao], dataLabel: base.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" }) };
}

export default function Streamings({ marca, titulo = "Divulgação" }: Props) {
  const logo = obterLogoMarca(marca);
  const artes = trpc.streamings.artes.useQuery(undefined, { staleTime: 5 * 60_000 });
  const [edicoes, setEdicoes] = useState<Record<number, Edicao>>({});
  const [editando, setEditando] = useState<number | null>(null);
  const [baixando, setBaixando] = useState<number | null>(null);
  const [baixandoDia, setBaixandoDia] = useState(false);
  const [agora, setAgora] = useState(() => new Date());
  const bannerDia = useMemo(() => dadosBannerDiario(agora), [agora]);

  useEffect(() => {
    if (!artes.data) return;
    setEdicoes(atual => Object.fromEntries(artes.data.map(arte => [arte.id, atual[arte.id] ?? { titulo: arte.titulo, subtitulo: arte.subtitulo }])));
  }, [artes.data]);

  useEffect(() => {
    const timer = window.setInterval(() => setAgora(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const gerar = async (id: number, tema: string) => {
    const edicao = edicoes[id];
    if (!edicao) return;
    setBaixando(id);
    try {
      const blob = await gerarPngBanner({ ...edicao, tema: tema as TemaBanner, imagemFundo: imagemTemaDivulgacao(edicao.titulo), etiqueta: "MAGO SUPREMO · STREAMINGS" }, marca);
      baixarBanner(blob, edicao.titulo);
      toast.success("Arte baixada em PNG");
    } catch { toast.error("Não foi possível gerar a arte"); }
    finally { setBaixando(null); }
  };

  const gerarBannerDia = async () => {
    setBaixandoDia(true);
    try {
      const blob = await gerarPngBannerDiario(bannerDia, marca);
      baixarBanner(blob, `banner-do-dia-${chaveDataBrasil(agora)}`);
      toast.success("Banner do dia baixado em PNG");
    } catch { toast.error("Não foi possível gerar o banner do dia"); }
    finally { setBaixandoDia(false); }
  };

  if (artes.isLoading) return <div className="neon-card flex items-center justify-center gap-3 p-12 text-sm text-[#B0C4DE]"><Loader2 className="h-5 w-5 animate-spin" /> Carregando artes prontas...</div>;
  if (artes.isError) return <div className="neon-card p-8 text-center text-sm text-[#9AD9FF]">Não foi possível carregar as artes agora. Tente novamente em instantes.</div>;

  return (
    <div className="space-y-6">
      <section className="neon-card p-5 sm:p-6">
          <div className="flex items-start gap-3"><Tv className="mt-1 h-5 w-5 text-[#00E5FF]" /><div><h1 className="font-display text-xl uppercase tracking-[0.14em] text-[#00E5FF]">{titulo}</h1><p className="mt-1 text-sm text-[#B0C4DE]">Escolha uma arte pronta, edite preço, WhatsApp e mensagem, e compartilhe com a sua marca.</p></div></div>
      </section>

      <section className="neon-card overflow-hidden p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-display text-lg uppercase tracking-[0.1em] text-[#00E5FF]">Banner do dia</h2><p className="mt-1 text-sm text-[#B0C4DE]">Uma composição nova por data de Brasília, atualizada automaticamente todos os dias.</p></div><span className="neon-badge neon-badge-yellow">{bannerDia.dataLabel}</span></div>
        <div className="relative overflow-hidden rounded-2xl border border-[rgba(0,229,255,.55)] p-5 shadow-[0_0_28px_rgba(0,87,255,.3)] sm:p-8" style={{ backgroundImage: `linear-gradient(90deg, rgba(2,10,26,.94), rgba(2,10,26,.78)), url(${bannerDia.imagemFundo})`, backgroundPosition: "center", backgroundSize: "cover" }}>
          <div className="absolute -right-16 -top-24 h-64 w-64 rounded-full border-[28px] border-[rgba(0,229,255,.12)]" />
          {logo && <img src={logo} alt="" className="absolute right-5 top-5 max-h-12 max-w-[24%] object-contain drop-shadow-lg" />}
          <div className="relative max-w-2xl"><span className="text-[0.62rem] font-bold uppercase tracking-[0.25em] text-[#00E5FF]">MAGO SUPREMO · ARTE DO DIA</span><h3 className="mt-4 max-w-xl whitespace-pre-line font-display text-3xl font-black leading-[1.05] text-white sm:text-5xl">{bannerDia.titulo.replaceAll(" | ", "\n")}</h3><p className="mt-5 max-w-xl text-base leading-relaxed text-[#DCEBFA] sm:text-lg">{bannerDia.subtitulo}</p><div className="mt-6 flex flex-wrap gap-2"><span className="rounded-lg border border-[#00E5FF] bg-[#0A2B52] px-3 py-2 text-xs font-black text-white">FILMES</span><span className="rounded-lg border border-[#00E5FF] bg-[#0057FF] px-3 py-2 text-xs font-black text-white">SÉRIES</span><span className="rounded-lg border border-[#00E5FF] bg-[#0A2B52] px-3 py-2 text-xs font-black text-white">FUTEBOL</span></div><div className="mt-6 flex flex-wrap gap-2"><button type="button" onClick={gerarBannerDia} disabled={baixandoDia} className="btn-neon btn-yellow btn-sm">{baixandoDia ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Baixar banner do dia</button><button type="button" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`*${bannerDia.titulo.replaceAll(" | ", " ")}*\n${bannerDia.subtitulo}\n\nMAGO SUPREMO · ${bannerDia.dataLabel}`)}`, "_blank", "noopener,noreferrer")} className="btn-neon btn-whatsapp btn-sm"><Share2 className="h-4 w-4" /> Compartilhar</button></div></div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        {(artes.data ?? []).map(arte => {
          const edicao = edicoes[arte.id] ?? { titulo: arte.titulo, subtitulo: arte.subtitulo };
          const estilo = estiloTema(arte.tema, imagemTemaDivulgacao(arte.titulo));
          return <article key={arte.id} className="neon-card overflow-hidden p-3 sm:p-4">
            <div className="relative aspect-video overflow-hidden rounded-xl border border-white/10 p-6" style={estilo}>
              <div className="absolute -right-8 -top-12 h-48 w-48 rounded-full border-[18px] border-white/10" />
              {logo && <img src={logo} alt="" className="absolute right-4 top-4 max-h-12 max-w-[22%] object-contain drop-shadow-lg" />}
              <div className="relative flex h-full max-w-[86%] flex-col justify-center">
                <span className="mb-3 text-[0.6rem] font-bold uppercase tracking-[0.24em] opacity-80">MAGO SUPREMO · STREAMINGS</span>
                <h2 className="font-display text-xl font-black leading-tight text-white drop-shadow-lg sm:text-3xl">{edicao.titulo}</h2>
                <p className="mt-3 text-sm text-white/80 sm:text-base">{edicao.subtitulo}</p>
              </div>
            </div>
            {editando === arte.id ? <div className="mt-4 grid gap-3"><input className="neon-input" value={edicao.titulo} onChange={evento => setEdicoes(atual => ({ ...atual, [arte.id]: { ...edicao, titulo: evento.target.value.slice(0, 160) } }))} aria-label="Título da arte" /><input className="neon-input" value={edicao.subtitulo} onChange={evento => setEdicoes(atual => ({ ...atual, [arte.id]: { ...edicao, subtitulo: evento.target.value.slice(0, 240) } }))} aria-label="Subtítulo da arte" /></div> : null}
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={() => setEditando(editando === arte.id ? null : arte.id)} className="btn-neon btn-ghost btn-sm"><Edit3 className="h-4 w-4" /> {editando === arte.id ? "Concluir edição" : "Editar"}</button>
              <button type="button" onClick={() => { setEditando(arte.id); toast.success("Arte selecionada para personalização"); }} className="btn-neon btn-purple btn-sm"><Check className="h-4 w-4" /> Usar</button>
              <button type="button" onClick={() => gerar(arte.id, arte.tema)} disabled={baixando === arte.id} className="btn-neon btn-yellow btn-sm">{baixando === arte.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Baixar</button>
              <button type="button" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`*${edicao.titulo}*\n${edicao.subtitulo}\n\nFale com a MAGO SUPREMO.`)}`, "_blank", "noopener,noreferrer")} className="btn-neon btn-whatsapp btn-sm"><Share2 className="h-4 w-4" /> Compartilhar</button>
            </div>
          </article>;
        })}
      </div>
    </div>
  );
}
