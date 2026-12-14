import { useState } from "react";
import { CheckCircle2, KeyRound, Loader2, Phone, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";

export default function RevendaPanel() {
  const [novo, setNovo] = useState({ usuario: "", nome: "", senha: "", whatsapp: "" });
  const [criado, setCriado] = useState<string | null>(null);
  const criar = trpc.revendas.criar.useMutation({
    onSuccess: dados => {
      setCriado(dados.usuario);
      setNovo({ usuario: "", nome: "", senha: "", whatsapp: "" });
      toast.success("Revenda criada e liberada para login");
    },
    onError: erro => toast.error(erro.message || "Não foi possível criar a revenda"),
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <section className="neon-card p-5 sm:p-6">
        <div className="mb-5 flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[rgba(0,229,255,0.38)] bg-[rgba(0,229,255,0.08)]">
            <Users className="h-5 w-5 text-[#00E5FF]" />
          </span>
          <div>
            <p className="font-display text-xs uppercase tracking-[0.18em] text-[#00E5FF]">Painel do revendedor</p>
            <h1 className="mt-1 text-xl font-bold text-white">Criar nova revenda</h1>
            <p className="mt-1 text-sm leading-6 text-[#B0C4DE]">Cadastre uma conta de revendedor. Ela ficará salva no banco em nuvem e poderá entrar pelo link e pelo APK com as mesmas credenciais.</p>
          </div>
        </div>

        <form onSubmit={evento => { evento.preventDefault(); setCriado(null); criar.mutate({ usuario: novo.usuario.trim(), nome: novo.nome.trim() || undefined, senha: novo.senha, whatsapp: novo.whatsapp.trim() || null }); }} className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[0.65rem] uppercase tracking-[0.16em] text-[#B0C4DE]">Usuário de login</span>
            <input className="neon-input" value={novo.usuario} onChange={evento => setNovo(atual => ({ ...atual, usuario: evento.target.value }))} placeholder="ex: revenda01" autoCapitalize="none" required />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[0.65rem] uppercase tracking-[0.16em] text-[#B0C4DE]">Nome</span>
            <input className="neon-input" value={novo.nome} onChange={evento => setNovo(atual => ({ ...atual, nome: evento.target.value }))} placeholder="ex: João da Silva" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[0.65rem] uppercase tracking-[0.16em] text-[#B0C4DE]">Senha</span>
            <span className="relative block"><KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F86A3]" /><input className="neon-input pl-10" value={novo.senha} onChange={evento => setNovo(atual => ({ ...atual, senha: evento.target.value }))} placeholder="mínimo 4 caracteres" type="text" required /></span>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[0.65rem] uppercase tracking-[0.16em] text-[#B0C4DE]">WhatsApp (opcional)</span>
            <span className="relative block"><Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F86A3]" /><input className="neon-input pl-10" value={novo.whatsapp} onChange={evento => setNovo(atual => ({ ...atual, whatsapp: evento.target.value }))} placeholder="5511999999999" /></span>
          </label>
          <button type="submit" disabled={criar.isPending} className="btn-neon btn-yellow sm:col-span-2">
            {criar.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
            {criar.isPending ? "Criando revenda..." : "Criar revenda"}
          </button>
        </form>
      </section>

      {criado && <section className="rounded-xl border border-[rgba(0,229,255,0.35)] bg-[rgba(0,229,255,0.07)] p-4 text-sm text-white"><p className="flex items-center gap-2 font-semibold text-[#00E5FF]"><CheckCircle2 className="h-4 w-4" /> Revenda criada com sucesso</p><p className="mt-2 text-[#B0C4DE]">Usuário <strong className="text-white">{criado}</strong> já pode entrar no aplicativo usando a senha cadastrada, pelo link ou pelo APK.</p></section>}
    </div>
  );
}
