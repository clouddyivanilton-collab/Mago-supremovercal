import { useState } from "react";
import { Download, FolderOpen, ImageOff, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import Modal from "./Modal";
import PlaquePreview from "./PlaquePreview";
import { trpc } from "@/lib/trpc";
import { baixarBlob, gerarPngPlaca, slug, type CorId, type FonteId, type FundoId, type MarcaConfig, type PlacaConfig, type TamanhoId } from "@/lib/plaque";
import { formatarData, type PlacaSalva } from "@/lib/types";

type Props = {
  aoAbrir: (config: PlacaConfig, filme: PlacaSalva | null) => void;
  marca?: MarcaConfig | null;
};

export function configDaPlaca(placa: Pick<PlacaSalva, "texto" | "fonte" | "cor" | "tamanho" | "fundo">): PlacaConfig {
  return {
    texto: placa.texto,
    fonte: placa.fonte as FonteId,
    cor: placa.cor as CorId,
    tamanho: placa.tamanho as TamanhoId,
    fundo: placa.fundo as FundoId,
  };
}

export default function MyPlaques({ aoAbrir, marca }: Props) {
  const [paraExcluir, setParaExcluir] = useState<PlacaSalva | null>(null);
  const [baixandoId, setBaixandoId] = useState<number | null>(null);
  const utils = trpc.useUtils();

  const { data: placas, isLoading } = trpc.placas.listar.useQuery();

  const excluir = trpc.placas.excluir.useMutation({
    onSuccess: async () => {
      toast.success("Placa excluída");
      setParaExcluir(null);
      await utils.placas.listar.invalidate();
    },
    onError: erro => toast.error(erro.message || "Não foi possível excluir"),
  });

  const baixar = async (placa: PlacaSalva) => {
    setBaixandoId(placa.id);
    try {
      const blob = await gerarPngPlaca(configDaPlaca(placa), 2, marca);
      baixarBlob(blob, `placa-${slug(placa.texto)}.png`);
      toast.success("Imagem baixada");
    } catch {
      toast.error("Não foi possível gerar a imagem");
    } finally {
      setBaixandoId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-[#B0C4DE]">
        <Loader2 className="h-5 w-5 animate-spin" /> Carregando suas placas...
      </div>
    );
  }

  if (!placas?.length) {
    return (
      <div className="neon-card flex flex-col items-center gap-3 p-10 text-center">
        <ImageOff className="h-10 w-10 text-[#0057FF]" />
        <p className="font-display text-sm uppercase tracking-[0.16em] text-[#00E5FF]">Nenhuma placa salva ainda</p>
        <p className="max-w-md text-sm text-[#B0C4DE]">
          Monte sua placa na aba Gerador e toque em "Salvar minha placa". Ela aparece aqui, disponível para abrir, baixar ou excluir.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-display text-sm uppercase tracking-[0.18em] text-[#00E5FF]">Minhas placas salvas</h2>
        <span className="neon-badge">{placas.length} {placas.length === 1 ? "placa" : "placas"}</span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {placas.map(placa => (
          <article key={placa.id} className="neon-card flex flex-col gap-3 p-3">
            <PlaquePreview config={configDaPlaca(placa)} marca={marca} className="border border-[rgba(0,87,255,0.25)]" />
            <div className="px-1">
              <p className="line-clamp-2 text-sm font-semibold text-[#FFFFFF]">{placa.texto}</p>
              <p className="mt-1 text-xs text-[#6F86A3]">
                {formatarData(placa.criado)}
                {placa.filme ? ` · Filme: ${placa.filme}` : ""}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 px-1 pb-1">
              <button type="button" onClick={() => aoAbrir(configDaPlaca(placa), placa)} className="btn-neon btn-yellow btn-sm">
                <FolderOpen className="h-3.5 w-3.5" /> Abrir
              </button>
              <button
                type="button"
                onClick={() => baixar(placa)}
                disabled={baixandoId === placa.id}
                className="btn-neon btn-purple btn-sm"
              >
                {baixandoId === placa.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                Baixar
              </button>
              <button type="button" onClick={() => setParaExcluir(placa)} className="btn-neon btn-danger btn-sm">
                <Trash2 className="h-3.5 w-3.5" /> Excluir
              </button>
            </div>
          </article>
        ))}
      </div>

      <Modal aberto={!!paraExcluir} onFechar={() => setParaExcluir(null)} titulo="Excluir placa">
        <p className="text-sm text-[#FFFFFF]">
          Tem certeza que deseja excluir a placa <strong className="text-[#00E5FF]">"{paraExcluir?.texto}"</strong>? Essa ação não pode ser desfeita.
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
