import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Film,
  Home as HomeIcon,
  ImagePlus,
  Loader2,
  LogOut,
  Megaphone,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  Tv,
  UserRound,
  UserPlus,
  WandSparkles,
} from "lucide-react";
import { toast } from "sonner";
import LoginScreen from "@/components/LoginScreen";
import NeonLogo from "@/components/NeonLogo";
import Generator, { type AberturaPlaca } from "@/components/Generator";
import MovieSearch from "@/components/MovieSearch";
import MyPlaques from "@/components/MyPlaques";
import AdminPanel from "@/components/AdminPanel";
import RevendaPanel from "@/components/RevendaPanel";
import JogosDoDia from "@/components/JogosDoDia";
import Streamings from "@/components/Streamings";
import MinhaMarca from "@/components/MinhaMarca";
import { trpc } from "@/lib/trpc";
import type { DadosFilme, PlacaConfig } from "@/lib/plaque";
import type { PlacaSalva } from "@/lib/types";

type Aba = "inicio" | "gerador" | "filmes" | "series" | "jogos" | "divulgacao" | "perfil" | "admin" | "revendas";

type ItemAba = { id: Exclude<Aba, "inicio">; nome: string; icone: typeof Sparkles };

const ABAS: ItemAba[] = [
  { id: "gerador", nome: "Placas neon", icone: Sparkles },
  { id: "filmes", nome: "Filmes", icone: Film },
  { id: "series", nome: "Séries", icone: Tv },
  { id: "jogos", nome: "Jogos do dia", icone: CalendarDays },
  { id: "divulgacao", nome: "Divulgação", icone: Megaphone },
  { id: "perfil", nome: "Meu perfil", icone: UserRound },
  { id: "revendas", nome: "Criar revendas", icone: UserPlus },
  { id: "admin", nome: "Painel admin", icone: ShieldCheck },
];

const DESTAQUES = [
  {
    id: "filmes" as const,
    titulo: "Filmes",
    detalhe: "Ação · Sci-Fi · 2024 · Aventura épica",
    icone: Film,
    imagem: "https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=1200&q=80",
  },
  {
    id: "series" as const,
    titulo: "Séries",
    detalhe: "Drama · Mistério · 3 TEMP · Novo episódio",
    icone: Tv,
    imagem: "https://images.unsplash.com/photo-1448375240586-882707db888b?w=1200&q=80",
  },
  {
    id: "jogos" as const,
    titulo: "Futebol",
    detalhe: "BRASILEIRÃO · HOJE 20:00 · AO VIVO",
    icone: Trophy,
    imagem: "https://images.unsplash.com/photo-1579952363873-27f3bade9f55?w=1200&q=80",
  },
];

export default function Home() {
  const [aba, setAba] = useState<Aba>("inicio");
  const [abertura, setAbertura] = useState<AberturaPlaca | null>(null);
  const utils = trpc.useUtils();
  const { data: usuario, isLoading } = trpc.auth.me.useQuery(undefined, {
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
  const marcaQuery = trpc.auth.minhaMarca.useQuery(undefined, { enabled: Boolean(usuario), staleTime: 30_000 });

  const sair = trpc.auth.logout.useMutation({
    onSuccess: async () => {
      try {
        sessionStorage.removeItem("mago-token");
      } catch {
        // storage indisponível
      }
      setAba("inicio");
      setAbertura(null);
      await utils.invalidate();
      toast.success("Você saiu da conta");
    },
    onError: () => toast.error("Não foi possível sair"),
  });

  useEffect(() => {
    if (usuario && usuario.tipo !== "admin" && aba === "admin") setAba("inicio");
    if (usuario && usuario.tipo !== "revendedor" && aba === "revendas") setAba("inicio");
  }, [usuario, aba]);

  const abas = useMemo(() => ABAS.filter(item => (item.id !== "admin" || usuario?.tipo === "admin") && (item.id !== "revendas" || usuario?.tipo === "revendedor")), [usuario]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6">
        <NeonLogo tamanho="lg" centralizado />
        <Loader2 className="h-6 w-6 animate-spin text-[#00E5FF]" />
      </div>
    );
  }

  if (!usuario) return <LoginScreen />;

  const abrirPlaca = (config: PlacaConfig, placa: PlacaSalva | null) => {
    const filme: DadosFilme | null =
      placa?.filme && placa.sinopse
        ? {
            titulo: placa.filme,
            sinopse: placa.sinopse,
            poster: placa.poster,
            ano: null,
            nota: null,
            duracao: null,
            generos: [],
            trailer: null,
          }
        : null;
    setAbertura({ chave: Date.now(), config, filme });
    setAba("gerador");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const criarPlacaDoFilme = (config: PlacaConfig, filme: DadosFilme) => {
    setAbertura({ chave: Date.now(), config, filme });
    setAba("gerador");
    window.scrollTo({ top: 0, behavior: "smooth" });
    toast.success(`Placa de ${filme.titulo} pronta para editar`);
  };

  const irPara = (destino: Aba) => {
    setAba(destino);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const nomeExibicao = usuario.nome?.trim() || usuario.usuario;
  const perfilDisponivel = Boolean(usuario);

  return (
    <div className="min-h-screen">
      {aba === "inicio" ? (
        <main className="home-shell mx-auto w-full max-w-[720px] px-4 pb-28 pt-5 sm:px-6">
          <header className="home-brand">
            <NeonLogo tamanho="xl" comSlogan={false} centralizado />
            <p className="home-slogan">Gere conteúdos com IA <span>•</span> Filmes <span>•</span> Séries <span>•</span> Futebol</p>
            <div className="home-user-line">
              <span>Olá, {nomeExibicao}</span>
              <button type="button" onClick={() => sair.mutate()} disabled={sair.isPending} aria-label="Sair da conta">
                <LogOut className="h-3.5 w-3.5" /> Sair
              </button>
            </div>
          </header>

          <section className="home-section" aria-labelledby="destaques-titulo">
            <div className="home-section-title"><h1 id="destaques-titulo">DESTAQUES</h1><span /></div>
            <div className="home-highlights">
              {DESTAQUES.map(item => {
                const Icone = item.icone;
                return (
                  <button key={item.id} type="button" className="home-highlight-card" onClick={() => irPara(item.id)}>
                    <img src={item.imagem} alt="" loading="lazy" />
                    <div className="home-highlight-overlay" />
                    <div className="home-highlight-content">
                      <div className="home-highlight-name"><Icone /><strong>{item.titulo}</strong></div>
                      <span className="home-highlight-meta">{item.detalhe}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="home-actions" aria-label="Ações rápidas">
            <button type="button" className="home-action-button" onClick={() => irPara("filmes")}><WandSparkles /> GERAR FILME</button>
            <button type="button" className="home-action-button" onClick={() => irPara("series")}><Tv /> GERAR SÉRIE</button>
            <button type="button" className="home-action-button" onClick={() => irPara("jogos")}><Trophy /> GERAR JOGOS DO DIA</button>
            <button type="button" className="home-action-button" onClick={() => irPara("perfil")}><ImagePlus /> CONFIGURAR MINHA LOGOMARCA</button>
          </section>

          <section className="home-explore" aria-label="Todas as funções">
            <div className="home-explore-heading"><Search className="h-4 w-4" /> <span>Explorar todas as funções</span></div>
            <div className="home-explore-links">
              {abas.map(item => {
                const Icone = item.icone;
                return <button type="button" key={item.id} onClick={() => irPara(item.id)}><Icone /> {item.nome}</button>;
              })}
            </div>
          </section>
        </main>
      ) : (
        <>
          <header className="sticky top-0 z-30 border-b border-[rgba(0,87,255,0.22)] bg-[rgba(2,10,26,0.86)] backdrop-blur-md">
            <div className="container flex items-center justify-between gap-3 py-3">
              <button type="button" onClick={() => irPara("inicio")} aria-label="Voltar para o início"><NeonLogo tamanho="sm" comSlogan={false} /></button>
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="text-right"><p className="text-[0.6rem] uppercase tracking-[0.18em] text-[#6F86A3]">Olá,</p><p className="max-w-[9rem] truncate text-sm font-semibold text-[#00E5FF]">{nomeExibicao}</p></div>
                <button type="button" onClick={() => sair.mutate()} disabled={sair.isPending} className="btn-neon btn-ghost btn-sm" aria-label="Sair da conta"><LogOut className="h-3.5 w-3.5" /> Sair</button>
              </div>
            </div>
            <nav className="container flex gap-1 overflow-x-auto pb-2 scroll-thin" aria-label="Seções do aplicativo">
              {abas.map(item => { const Icone = item.icone; return <button key={item.id} type="button" onClick={() => irPara(item.id)} className="neon-tab" data-active={aba === item.id} aria-current={aba === item.id ? "page" : undefined}><Icone className="h-3.5 w-3.5" />{item.nome}</button>; })}
            </nav>
          </header>
          <main className="container pb-24 pt-6 sm:py-8 sm:pb-28">
            {aba === "gerador" && <div className="space-y-8"><Generator abertura={abertura} marca={marcaQuery.data} /><MyPlaques aoAbrir={abrirPlaca} marca={marcaQuery.data} /></div>}
            {aba === "filmes" && <MovieSearch aoCriarPlaca={criarPlacaDoFilme} marca={marcaQuery.data} />}
            {aba === "series" && <MovieSearch tipo="serie" aoCriarPlaca={criarPlacaDoFilme} marca={marcaQuery.data} />}
            {aba === "jogos" && <JogosDoDia marca={marcaQuery.data} />}
            {aba === "divulgacao" && <Streamings titulo="Divulgação" marca={marcaQuery.data} />}
            {aba === "perfil" && perfilDisponivel && <MinhaMarca marca={marcaQuery.data} aoAtualizar={() => void utils.auth.minhaMarca.invalidate()} />}
            {aba === "revendas" && usuario.tipo === "revendedor" && <RevendaPanel />}
            {aba === "admin" && usuario.tipo === "admin" && <AdminPanel usuarioAtualId={usuario.id} />}
          </main>
        </>
      )}

      <nav className="home-bottom-nav" aria-label="Navegação principal">
        <button type="button" className={aba === "inicio" ? "ativo" : ""} onClick={() => irPara("inicio")}><HomeIcon /><span>Início</span></button>
        <button type="button" className={aba !== "inicio" && aba !== "perfil" ? "ativo" : ""} onClick={() => irPara("gerador")}><Search /><span>Explorar</span></button>
        <button type="button" onClick={() => irPara("gerador")}><Star /><span>Favoritos</span></button>
        <button type="button" className={aba === "perfil" ? "ativo" : ""} onClick={() => irPara(perfilDisponivel ? "perfil" : "gerador")}><UserRound /><span>Perfil</span></button>
      </nav>
    </div>
  );
}
