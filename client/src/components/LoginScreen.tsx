import { useState } from "react";
import { Eye, EyeOff, Loader2, LogIn, Lock, ShieldAlert, Sparkles, User, Users } from "lucide-react";
import NeonLogo from "./NeonLogo";
import Modal from "./Modal";
import { trpc } from "@/lib/trpc";
import { formatarData } from "@/lib/types";

export default function LoginScreen() {
  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [listaAberta, setListaAberta] = useState(false);
  const utils = trpc.useUtils();

  const cadastrados = trpc.auth.usuariosCadastrados.useQuery(undefined, {
    enabled: listaAberta,
    refetchOnMount: "always",
  });

  const login = trpc.auth.login.useMutation({
    onSuccess: async dados => {
      setErro(null);
      try {
        // Fallback for embedded WebViews that block the session cookie.
        sessionStorage.setItem("mago-token", dados.token);
      } catch {
        // storage indisponível: o cookie continua valendo
      }
      await utils.auth.me.invalidate();
    },
    onError: error => {
      setErro(error.message || "Usuário ou senha incorretos");
    },
  });

  const enviar = (evento: React.FormEvent) => {
    evento.preventDefault();
    setErro(null);
    if (!usuario.trim() || !senha) {
      setErro("Preencha usuário e senha");
      return;
    }
    login.mutate({ usuario: usuario.trim(), senha });
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div className="pointer-events-none absolute -top-32 left-1/2 h-[28rem] w-[28rem] -translate-x-1/2 rounded-full bg-[#0057FF]/25 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-[22rem] w-[22rem] rounded-full bg-[#00E5FF]/10 blur-[110px]" />

      <div className="relative grid w-full max-w-5xl items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="hidden flex-col items-start gap-6 lg:flex">
          <NeonLogo tamanho="xl" />
          <p className="max-w-md text-lg text-[#FFFFFF]">
            Transforme qualquer frase em uma placa luminosa de neon e leve o brilho para onde quiser.
          </p>
          <ul className="space-y-3 text-sm text-[#B0C4DE]">
            <li className="flex items-center gap-3">
              <Sparkles className="h-4 w-4 text-[#00E5FF]" /> 8 fontes neon, 8 cores e 4 fundos
            </li>
            <li className="flex items-center gap-3">
              <Sparkles className="h-4 w-4 text-[#00E5FF]" /> Download em PNG de alta qualidade
            </li>
            <li className="flex items-center gap-3">
              <Sparkles className="h-4 w-4 text-[#00E5FF]" /> Filmes com sinopse, trailer e placa pronta
            </li>
          </ul>
        </div>

        <div className="neon-card w-full p-6 sm:p-8">
          <div className="mb-7 flex flex-col items-center text-center lg:hidden">
            <NeonLogo tamanho="lg" centralizado />
          </div>

          <h1 className="font-display mb-1 text-center text-lg uppercase tracking-[0.2em] text-[#00E5FF] lg:text-left">
            Entrar
          </h1>
          <p className="mb-6 text-center text-sm text-[#B0C4DE] lg:text-left">
            Use o usuário e a senha fornecidos pelo administrador.
          </p>

          <form onSubmit={enviar} className="space-y-4" noValidate>
            <div>
              <label htmlFor="usuario" className="mb-2 block text-xs font-semibold uppercase tracking-[0.16em] text-[#B0C4DE]">
                Usuário
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F86A3]" />
                <input
                  id="usuario"
                  name="usuario"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={usuario}
                  onChange={evento => setUsuario(evento.target.value)}
                  placeholder="seu usuário"
                  className="neon-input pl-10"
                />
              </div>
            </div>

            <div>
              <label htmlFor="senha" className="mb-2 block text-xs font-semibold uppercase tracking-[0.16em] text-[#B0C4DE]">
                Senha
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F86A3]" />
                <input
                  id="senha"
                  name="senha"
                  type={mostrarSenha ? "text" : "password"}
                  autoComplete="current-password"
                  value={senha}
                  onChange={evento => setSenha(evento.target.value)}
                  placeholder="sua senha"
                  className="neon-input pl-10 pr-12"
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenha(valor => !valor)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-[#B0C4DE] transition hover:text-[#00E5FF]"
                  aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                  aria-pressed={mostrarSenha}
                >
                  {mostrarSenha ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            {erro && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[rgba(0,87,255,0.5)] bg-[rgba(0,87,255,0.1)] px-3 py-2.5 text-sm text-[#9AD9FF]"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{erro}</span>
              </div>
            )}

            <button type="submit" disabled={login.isPending} className="btn-neon btn-yellow w-full py-4 text-base">
              {login.isPending ? (
                "Entrando..."
              ) : (
                <>
                  <LogIn className="h-5 w-5" /> Entrar
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-[#6F86A3]">
            Sem acesso? Fale com o administrador do MAGO SUPREMO.
          </p>

          <button
            type="button"
            onClick={() => setListaAberta(true)}
            className="btn-neon btn-ghost btn-sm mt-3 w-full"
          >
            <Users className="h-3.5 w-3.5" /> Ver usuários criados
          </button>
        </div>
      </div>

      <Modal aberto={listaAberta} onFechar={() => setListaAberta(false)} titulo="Usuários no banco (teste)">
        {cadastrados.isLoading ? (
          <p className="flex items-center gap-2 text-sm text-[#B0C4DE]">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando...
          </p>
        ) : cadastrados.error ? (
          <p className="text-sm text-[#9AD9FF]">Não foi possível carregar a lista agora.</p>
        ) : !cadastrados.data?.length ? (
          <p className="text-sm text-[#B0C4DE]">Nenhum usuário encontrado no banco.</p>
        ) : (
          <ul className="max-h-72 space-y-2 overflow-y-auto scroll-thin pr-1">
            {cadastrados.data.map(usuario => (
              <li
                key={usuario.usuario}
                className="flex flex-wrap items-center gap-2 rounded-lg border border-[rgba(0,87,255,0.25)] bg-[rgba(2,10,26,0.6)] px-3 py-2"
              >
                <span className="text-sm font-semibold text-[#FFFFFF]">{usuario.usuario}</span>
                <span className="neon-badge">{usuario.tipo}</span>
                <span className={usuario.bloqueado ? "neon-badge neon-badge-danger" : "neon-badge neon-badge-yellow"}>
                  {usuario.bloqueado ? "bloqueado" : "ativo"}
                </span>
                <span className="ml-auto text-[0.65rem] text-[#6F86A3]">{formatarData(usuario.criado)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-[0.7rem] leading-relaxed text-[#6F86A3]">
          Lista apenas para conferência: mostra usuários, tipo e status, nunca as senhas. Remova este botão quando
          terminar os testes.
        </p>
      </Modal>
    </div>
  );
}
