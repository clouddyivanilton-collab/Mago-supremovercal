import { useDeferredValue, useState } from "react";
import {
  Ban,
  CheckCircle2,
  Download,
  KeyRound,
  Loader2,
  Lock,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  Images,
} from "lucide-react";
import { toast } from "sonner";
import Modal from "./Modal";
import PlaquePreview from "./PlaquePreview";
import { configDaPlaca } from "./MyPlaques";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { baixarBlob, gerarPngPlaca, slug } from "@/lib/plaque";
import { formatarData, type PlacaSalva, type UsuarioAdmin } from "@/lib/types";

type Props = {
  usuarioAtualId: number;
};

export default function AdminPanel({ usuarioAtualId }: Props) {
  const [busca, setBusca] = useState("");
  const [buscaPlacas, setBuscaPlacas] = useState("");
  const [novo, setNovo] = useState({
    usuario: "",
    nome: "",
    senha: "",
    tipo: "cliente" as "admin" | "cliente" | "revendedor",
    whatsapp: "",
  });
  const [editandoSenha, setEditandoSenha] = useState<UsuarioAdmin | null>(null);
  const [novaSenha, setNovaSenha] = useState("");
  const [paraExcluir, setParaExcluir] = useState<UsuarioAdmin | null>(null);
  const [baixandoId, setBaixandoId] = useState<number | null>(null);

  const utils = trpc.useUtils();
  const buscaAdiada = useDeferredValue(busca.trim());
  const buscaPlacasAdiada = useDeferredValue(buscaPlacas.trim());
  const estatisticas = trpc.admin.estatisticas.useQuery();
  const usuarios = trpc.admin.usuarios.useQuery({ busca: buscaAdiada || undefined });
  const placas = trpc.admin.placas.useQuery({ busca: buscaPlacasAdiada || undefined });

  const atualizarListas = async () => {
    await Promise.all([
      utils.admin.usuarios.invalidate(),
      utils.admin.estatisticas.invalidate(),
      utils.admin.placas.invalidate(),
    ]);
  };

  const criar = trpc.admin.criarUsuario.useMutation({
    onSuccess: async () => {
      toast.success("Usuário criado");
      setNovo({ usuario: "", nome: "", senha: "", tipo: "cliente", whatsapp: "" });
      await atualizarListas();
    },
    onError: erro => toast.error(erro.message || "Não foi possível criar o usuário"),
  });

  const bloquear = trpc.admin.bloquear.useMutation({
    onSuccess: async (_dados, variavel) => {
      toast.success(variavel.bloqueado ? "Usuário bloqueado" : "Usuário desbloqueado");
      await atualizarListas();
    },
    onError: erro => toast.error(erro.message || "Não foi possível alterar o status"),
  });

  const editarSenha = trpc.admin.editarSenha.useMutation({
    onSuccess: async () => {
      toast.success("Senha atualizada");
      setEditandoSenha(null);
      setNovaSenha("");
    },
    onError: erro => toast.error(erro.message || "Não foi possível alterar a senha"),
  });

  const excluir = trpc.admin.excluirUsuario.useMutation({
    onSuccess: async () => {
      toast.success("Usuário excluído");
      setParaExcluir(null);
      await atualizarListas();
    },
    onError: erro => toast.error(erro.message || "Não foi possível excluir"),
  });

  const baixarPlaca = async (placa: PlacaSalva) => {
    setBaixandoId(placa.id);
    try {
      const blob = await gerarPngPlaca(configDaPlaca(placa), 2);
      baixarBlob(blob, `placa-${slug(placa.texto)}.png`);
    } catch {
      toast.error("Não foi possível gerar a imagem");
    } finally {
      setBaixandoId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="neon-card flex items-center gap-4 p-5">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-[rgba(0,229,255,0.4)] bg-[rgba(0,229,255,0.08)]">
            <Users className="h-6 w-6 text-[#00E5FF]" />
          </span>
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#B0C4DE]">Total de revendedores</p>
            <p className="font-display text-3xl font-bold text-[#00E5FF]" style={{ textShadow: "0 0 14px rgba(0,229,255,.55)" }}>
              {estatisticas.isLoading ? "—" : estatisticas.data?.revendedores ?? 0}
            </p>
          </div>
        </div>
        <div className="neon-card flex items-center gap-4 p-5">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-[rgba(0,87,255,0.4)] bg-[rgba(0,87,255,0.1)]">
            <Images className="h-6 w-6 text-[#0057FF]" />
          </span>
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#B0C4DE]">Total de artes</p>
            <p className="font-display text-3xl font-bold text-[#49D9FF]" style={{ textShadow: "0 0 14px rgba(0,87,255,.6)" }}>
              {estatisticas.isLoading ? "—" : estatisticas.data?.artes ?? 0}
            </p>
          </div>
        </div>
      </div>

      {/* Create user */}
      <section className="neon-card p-5 sm:p-6">
        <h2 className="font-display mb-4 flex items-center gap-2 text-sm uppercase tracking-[0.18em] text-[#00E5FF]">
          <UserPlus className="h-4 w-4" /> Criar novo usuário
        </h2>
        <form
          onSubmit={evento => {
            evento.preventDefault();
            criar.mutate({
              usuario: novo.usuario.trim(),
              nome: novo.nome.trim() || undefined,
              senha: novo.senha,
              tipo: novo.tipo,
              whatsapp: novo.whatsapp.trim() || null,
            });
          }}
          className="grid gap-3 md:grid-cols-2 xl:grid-cols-5"
        >
          <div>
            <label className="mb-1.5 block text-[0.65rem] uppercase tracking-[0.16em] text-[#B0C4DE]" htmlFor="novo-usuario">
              Usuário
            </label>
            <input
              id="novo-usuario"
              value={novo.usuario}
              onChange={evento => setNovo(atual => ({ ...atual, usuario: evento.target.value }))}
              className="neon-input"
              placeholder="ex: maria"
              autoCapitalize="none"
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[0.65rem] uppercase tracking-[0.16em] text-[#B0C4DE]" htmlFor="novo-nome">
              Nome (opcional)
            </label>
            <input
              id="novo-nome"
              value={novo.nome}
              onChange={evento => setNovo(atual => ({ ...atual, nome: evento.target.value }))}
              className="neon-input"
              placeholder="ex: Maria Silva"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[0.65rem] uppercase tracking-[0.16em] text-[#B0C4DE]" htmlFor="nova-senha-criar">
              Senha
            </label>
            <input
              id="nova-senha-criar"
              value={novo.senha}
              onChange={evento => setNovo(atual => ({ ...atual, senha: evento.target.value }))}
              className="neon-input"
              placeholder="mínimo 4 caracteres"
              type="text"
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[0.65rem] uppercase tracking-[0.16em] text-[#B0C4DE]" htmlFor="novo-tipo">
              Tipo
            </label>
            <select
              id="novo-tipo"
              value={novo.tipo}
              onChange={evento =>
                setNovo(atual => ({ ...atual, tipo: evento.target.value as "admin" | "cliente" | "revendedor" }))
              }
              className="neon-input"
            >
              <option value="cliente">Cliente</option>
              <option value="revendedor">Revendedor</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-[0.65rem] uppercase tracking-[0.16em] text-[#B0C4DE]" htmlFor="novo-whatsapp">
              WhatsApp
            </label>
            <input id="novo-whatsapp" value={novo.whatsapp} onChange={evento => setNovo(atual => ({ ...atual, whatsapp: evento.target.value }))} className="neon-input" placeholder="ex: 5511999999999" />
          </div>
          <div className="flex items-end">
            <button type="submit" disabled={criar.isPending} className="btn-neon btn-yellow w-full">
              {criar.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
              Criar
            </button>
          </div>
        </form>
      </section>

      {/* Users list */}
      <section className="neon-card p-5 sm:p-6">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-display flex items-center gap-2 text-sm uppercase tracking-[0.18em] text-[#00E5FF]">
            <Users className="h-4 w-4" /> Usuários
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F86A3]" />
            <input
              value={busca}
              onChange={evento => setBusca(evento.target.value)}
              placeholder="Pesquisar usuário"
              className="neon-input py-2 pl-9 text-sm"
              aria-label="Pesquisar usuário"
            />
          </div>
        </div>

        {usuarios.isLoading ? (
          <div className="flex items-center gap-2 py-8 text-sm text-[#B0C4DE]">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando usuários...
          </div>
        ) : !usuarios.data?.length ? (
          <p className="py-6 text-sm text-[#B0C4DE]">Nenhum usuário encontrado.</p>
        ) : (
          <ul className="space-y-2">
            {usuarios.data.map(usuario => {
              const eu = usuario.id === usuarioAtualId;
              return (
                <li
                  key={usuario.id}
                  className={cn(
                    "flex flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between",
                    usuario.bloqueado
                      ? "border-[rgba(0,87,255,0.35)] bg-[rgba(0,87,255,0.05)]"
                      : "border-[rgba(0,87,255,0.2)] bg-[rgba(2,10,26,0.5)]"
                  )}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#FFFFFF]">{usuario.usuario}</span>
                      {usuario.tipo === "admin" ? (
                        <span className="neon-badge neon-badge-yellow">
                          <ShieldCheck className="h-3 w-3" /> Admin
                        </span>
                      ) : usuario.tipo === "revendedor" ? (
                        <span className="neon-badge" style={{ borderColor: "rgba(0,87,255,.65)", color: "#B0C4DE" }}>
                          Revendedor
                        </span>
                      ) : (
                        <span className="neon-badge">Cliente</span>
                      )}
                      {usuario.bloqueado ? (
                        <span className="neon-badge neon-badge-danger">
                          <Lock className="h-3 w-3" /> Bloqueado
                        </span>
                      ) : (
                        <span className="neon-badge" style={{ borderColor: "rgba(0,184,255,.5)", color: "#9AD9FF" }}>
                          <CheckCircle2 className="h-3 w-3" /> Ativo
                        </span>
                      )}
                      {eu && <span className="text-[0.65rem] uppercase tracking-wide text-[#6F86A3]">(você)</span>}
                    </div>
                    <p className="mt-1 text-xs text-[#6F86A3]">
                      {usuario.nome ? `${usuario.nome} · ` : ""}criado em {formatarData(usuario.criado)}{usuario.whatsapp ? ` · WhatsApp ${usuario.whatsapp}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={eu || bloquear.isPending}
                      onClick={() => bloquear.mutate({ id: usuario.id, bloqueado: !usuario.bloqueado })}
                      className={cn("btn-neon btn-sm", usuario.bloqueado ? "btn-ghost" : "btn-danger")}
                    >
                      {usuario.bloqueado ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
                      {usuario.bloqueado ? "Desbloquear" : "Bloquear"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditandoSenha(usuario);
                        setNovaSenha("");
                      }}
                      className="btn-neon btn-sm btn-ghost"
                    >
                      <KeyRound className="h-3.5 w-3.5" /> Editar senha
                    </button>
                    <button
                      type="button"
                      disabled={eu}
                      onClick={() => setParaExcluir(usuario)}
                      className="btn-neon btn-sm btn-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Excluir
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* All plaques */}
      <section className="neon-card p-5 sm:p-6">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-display flex items-center gap-2 text-sm uppercase tracking-[0.18em] text-[#00E5FF]">
            <Images className="h-4 w-4" /> Placas dos usuários
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F86A3]" />
            <input
              value={buscaPlacas}
              onChange={evento => setBuscaPlacas(evento.target.value)}
              placeholder="Pesquisar por texto, filme ou usuário"
              className="neon-input py-2 pl-9 text-sm"
              aria-label="Pesquisar placas"
            />
          </div>
        </div>

        {placas.isLoading ? (
          <div className="flex items-center gap-2 py-8 text-sm text-[#B0C4DE]">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando placas...
          </div>
        ) : !placas.data?.length ? (
          <p className="py-6 text-sm text-[#B0C4DE]">Nenhuma placa salva ainda.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {placas.data.map(placa => (
              <article key={placa.id} className="neon-card-soft flex flex-col gap-2 p-3">
                <PlaquePreview config={configDaPlaca(placa)} />
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="line-clamp-1 text-sm text-[#FFFFFF]">{placa.texto}</p>
                    <p className="text-xs text-[#6F86A3]">
                      @{placa.usuario} · {formatarData(placa.criado)}
                      {placa.filme ? ` · ${placa.filme}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => baixarPlaca(placa as PlacaSalva)}
                    className="btn-neon btn-sm btn-ghost shrink-0"
                    aria-label="Baixar placa"
                  >
                    {baixandoId === placa.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <Modal aberto={!!editandoSenha} onFechar={() => setEditandoSenha(null)} titulo={`Editar senha · ${editandoSenha?.usuario ?? ""}`}>
        <form
          onSubmit={evento => {
            evento.preventDefault();
            if (editandoSenha) editarSenha.mutate({ id: editandoSenha.id, senha: novaSenha });
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1.5 block text-[0.65rem] uppercase tracking-[0.16em] text-[#B0C4DE]" htmlFor="nova-senha">
              Nova senha
            </label>
            <input
              id="nova-senha"
              value={novaSenha}
              onChange={evento => setNovaSenha(evento.target.value)}
              className="neon-input"
              type="text"
              placeholder="mínimo 4 caracteres"
              required
            />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={() => setEditandoSenha(null)} className="btn-neon btn-ghost">
              Cancelar
            </button>
            <button type="submit" disabled={editarSenha.isPending} className="btn-neon btn-yellow">
              <KeyRound className="h-4 w-4" /> {editarSenha.isPending ? "Salvando..." : "Salvar senha"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal aberto={!!paraExcluir} onFechar={() => setParaExcluir(null)} titulo="Excluir usuário">
        <p className="text-sm text-[#FFFFFF]">
          Excluir <strong className="text-[#00E5FF]">{paraExcluir?.usuario}</strong> também apaga todas as placas salvas dessa conta. Essa ação não pode ser desfeita.
        </p>
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          <button type="button" onClick={() => setParaExcluir(null)} className="btn-neon btn-ghost">
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => paraExcluir && excluir.mutate({ id: paraExcluir.id })}
            disabled={excluir.isPending}
            className="btn-neon btn-danger"
          >
            <Trash2 className="h-4 w-4" /> {excluir.isPending ? "Excluindo..." : "Excluir"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
