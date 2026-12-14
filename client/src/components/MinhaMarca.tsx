import { useEffect, useState } from "react";
import { Check, ImagePlus, Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import type { LogoPosicao, MarcaUsuario } from "@/lib/types";
import type { MarcaConfig } from "@/lib/plaque";

const POSICOES: { id: LogoPosicao; nome: string }[] = [
  { id: "superior-esquerda", nome: "Superior esquerda" },
  { id: "superior-direita", nome: "Superior direita" },
  { id: "inferior-esquerda", nome: "Inferior esquerda" },
  { id: "inferior-direita", nome: "Inferior direita" },
  { id: "centro", nome: "Centro" },
];

type Props = { marca: MarcaConfig | null | undefined; aoAtualizar: () => void };

export default function MinhaMarca({ marca, aoAtualizar }: Props) {
  const [logoData, setLogoData] = useState<string | null>(marca?.logoData ?? null);
  const [logoAtiva, setLogoAtiva] = useState(marca?.logoAtiva ?? true);
  const [logoPosicao, setLogoPosicao] = useState<LogoPosicao>((marca?.logoPosicao as LogoPosicao) ?? "inferior-direita");
  const [logoTamanho, setLogoTamanho] = useState(marca?.logoTamanho ?? 18);
  const [whatsapp, setWhatsapp] = useState(marca?.whatsapp ?? "");
  const salvar = trpc.auth.salvarMarca.useMutation({
    onSuccess: () => {
      toast.success("Logomarca salva. Ela será aplicada nas próximas artes.");
      aoAtualizar();
    },
    onError: erro => toast.error(erro.message || "Não foi possível salvar a logomarca"),
  });

  useEffect(() => {
    setLogoData(marca?.logoData ?? null);
    setLogoAtiva(marca?.logoAtiva ?? true);
    setLogoPosicao((marca?.logoPosicao as LogoPosicao) ?? "inferior-direita");
    setLogoTamanho(marca?.logoTamanho ?? 18);
    setWhatsapp(marca?.whatsapp ?? "");
  }, [marca]);

  const escolherArquivo = (arquivo: File | undefined) => {
    if (!arquivo) return;
    if (!arquivo.type.startsWith("image/")) {
      toast.error("Escolha uma imagem PNG, JPG ou WebP");
      return;
    }
    if (arquivo.size > 2_500_000) {
      toast.error("A logomarca precisa ter até 2,5 MB");
      return;
    }
    const leitor = new FileReader();
    leitor.onload = () => setLogoData(typeof leitor.result === "string" ? leitor.result : null);
    leitor.readAsDataURL(arquivo);
  };

  const salvarMarca = () => salvar.mutate({ logoData, logoAtiva, logoPosicao, logoTamanho, whatsapp: whatsapp.trim() || null });
  const limpar = () => {
    setLogoData(null);
    salvar.mutate({ logoData: null, logoAtiva: false, logoPosicao, logoTamanho });
  };

  return (
    <section className="neon-card p-5 sm:p-6">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-xs uppercase tracking-[0.2em] text-[#00E5FF]">Minha marca</p>
          <h2 className="mt-1 text-xl font-bold text-white">Use sua logomarca em tudo</h2>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-[#B0C4DE]">A marca fica salva no banco em nuvem e aparece automaticamente em placas, filmes, trailers narrados, jogos e artes de streaming.</p>
        </div>
        <ImagePlus className="hidden h-8 w-8 text-[#0057FF] sm:block" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
        <div className="flex min-h-44 items-center justify-center rounded-2xl border border-dashed border-[rgba(0,87,255,0.45)] bg-[rgba(2,10,26,0.62)] p-4">
          {logoData ? <img src={logoData} alt="Prévia da sua logomarca" className="max-h-36 max-w-full object-contain" /> : <div className="text-center text-xs uppercase tracking-[0.14em] text-[#6F86A3]">Nenhuma logo enviada</div>}
        </div>

        <div className="space-y-4">
          <label className="btn-neon btn-purple w-full sm:w-auto">
            <Upload className="h-4 w-4" /> ADICIONAR MINHA LOGOMARCA
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={evento => escolherArquivo(evento.target.files?.[0])} />
          </label>
          <p className="text-xs leading-relaxed text-[#B0C4DE]">Escolha uma imagem PNG, JPG ou WebP da sua empresa. Depois toque em <strong className="text-[#00E5FF]">Salvar minha logomarca</strong> para guardar no banco em nuvem e aplicar nas artes.</p>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B0C4DE]">Posição
              <select value={logoPosicao} onChange={evento => setLogoPosicao(evento.target.value as LogoPosicao)} className="neon-input mt-2">
                {POSICOES.map(posicao => <option key={posicao.id} value={posicao.id}>{posicao.nome}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B0C4DE]">Tamanho: {logoTamanho}%
              <input type="range" min="8" max="36" value={logoTamanho} onChange={evento => setLogoTamanho(Number(evento.target.value))} className="mt-4 w-full accent-[#00E5FF]" />
            </label>
          </div>

          <label className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#B0C4DE]">WhatsApp para divulgação
            <input value={whatsapp} onChange={evento => setWhatsapp(evento.target.value)} className="neon-input mt-2" placeholder="5511999999999" inputMode="tel" />
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => setLogoAtiva(valor => !valor)} className={`rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] transition ${logoAtiva ? "border-[#00E5FF] bg-[rgba(0,229,255,0.12)] text-[#00E5FF]" : "border-[rgba(0,87,255,0.35)] text-[#6F86A3]"}`}>
              {logoAtiva ? "Logo ligada" : "Logo desligada"}
            </button>
            <button type="button" onClick={salvarMarca} disabled={salvar.isPending || (!logoData && logoAtiva)} className="btn-neon btn-yellow btn-sm">
              {salvar.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} SALVAR MINHA LOGOMARCA
            </button>
            {logoData && <button type="button" onClick={limpar} disabled={salvar.isPending} className="btn-neon btn-danger btn-sm"><Trash2 className="h-4 w-4" /> Remover logo</button>}
          </div>
        </div>
      </div>
    </section>
  );
}
