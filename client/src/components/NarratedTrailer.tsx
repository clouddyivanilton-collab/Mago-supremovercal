import { useEffect, useRef, useState } from "react";
import { Download, ExternalLink, Loader2, Pause, Play, Share2, Video } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import type { FilmeResultado } from "@/lib/types";
import type { MarcaConfig } from "@/lib/plaque";
import { carregarAssetsPromocionais, desenharModeloPromocional, type DadosPromocionais } from "@/lib/promotionalArtwork";

type Props = { filme: FilmeResultado; marca: MarcaConfig | null | undefined; tipo?: "filme" | "serie" };

function tresFrases(texto: string) {
  const partes = texto.replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s+/).filter(Boolean);
  if (!partes.length) return [texto.trim(), texto.trim(), texto.trim()].map(item => item.slice(0, 55));
  const tamanhoDoBloco = Math.max(1, Math.ceil(partes.length / 3));
  const escolhidas = [
    partes.slice(0, tamanhoDoBloco).join(" "),
    partes.slice(tamanhoDoBloco, tamanhoDoBloco * 2).join(" "),
    partes.slice(tamanhoDoBloco * 2).join(" "),
  ].filter(Boolean);
  while (escolhidas.length < 3) escolhidas.push(escolhidas[escolhidas.length - 1] || texto.trim());
  return escolhidas.slice(0, 3).map(item => item.slice(0, 55));
}

function esperarAudio(audio: HTMLAudioElement) {
  if (audio.readyState >= 2) return Promise.resolve();
  return new Promise<void>(resolve => audio.addEventListener("canplay", () => resolve(), { once: true }));
}

function obterTrailerOficial(trailer: string | null) {
  if (!trailer) return null;
  if (!/^https?:\/\//i.test(trailer)) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(trailer)}?rel=0&modestbranding=1`;
  try {
    const url = new URL(trailer);
    const id = url.hostname.includes("youtu.be") ? url.pathname.slice(1) : url.searchParams.get("v");
    return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0&modestbranding=1` : trailer;
  } catch {
    return null;
  }
}

async function entregarVideo(blob: Blob, nome: string) {
  const arquivo = new File([blob], nome, { type: "video/mp4" });
  const suportaCompartilhamento = typeof navigator.share === "function" && (!navigator.canShare || navigator.canShare({ files: [arquivo] }));
  if (suportaCompartilhamento) {
    try {
      await navigator.share({ title: "Trailer MP4", text: "Vídeo promocional MAGO SUPREMO", files: [arquivo] });
      return "compartilhado" as const;
    } catch (erro) {
      if (erro instanceof DOMException && erro.name === "AbortError") throw erro;
      // Alguns WebViews expõem share(), mas rejeitam arquivos grandes. Nesse caso,
      // continua pelo download Blob abaixo em vez de mostrar um erro falso.
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = nome; link.rel = "noopener"; link.type = "video/mp4";
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "baixado" as const;
}

async function converterVideoBinario(webm: Blob) {
  const resposta = await fetch("/api/video/mp4", {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    credentials: "include",
    body: webm,
  });
  if (!resposta.ok) {
    const texto = await resposta.text();
    let mensagem = texto.slice(0, 240);
    try {
      const json = JSON.parse(texto) as { error?: string; message?: string };
      mensagem = json.error ?? json.message ?? mensagem;
    } catch { /* gateways podem devolver HTML; a mensagem curta acima é suficiente */ }
    throw new Error(`Servidor recusou a conversão (${resposta.status}): ${mensagem}`);
  }
  const tipo = resposta.headers.get("content-type") ?? "";
  if (!tipo.includes("video/mp4")) throw new Error("O servidor não devolveu um arquivo MP4");
  return resposta.blob();
}

function adicionarTrilhaAmbiente(contexto: AudioContext, destino: MediaStreamAudioDestinationNode, duracaoMs: number) {
  const ganho = contexto.createGain();
  ganho.gain.value = 0.018;
  ganho.connect(destino);
  const notas = [196, 246.94, 293.66];
  const osciladores = notas.map((frequencia, indice) => {
    const oscilador = contexto.createOscillator();
    oscilador.type = indice === 1 ? "sine" : "triangle";
    oscilador.frequency.value = frequencia;
    oscilador.detune.value = indice * 4 - 4;
    oscilador.connect(ganho);
    oscilador.start();
    oscilador.stop(contexto.currentTime + duracaoMs / 1000 + 0.4);
    return oscilador;
  });
  return () => { osciladores.forEach(oscilador => oscilador.disconnect()); ganho.disconnect(); };
}

export default function NarratedTrailer({ filme, marca, tipo = "filme" }: Props) {
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoBlob, setVideoBlob] = useState<Blob | null>(null);
  const [gerandoVideo, setGerandoVideo] = useState(false);
  const [convertendoMp4, setConvertendoMp4] = useState(false);
  const [tocando, setTocando] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const urlAnterior = useRef<string | null>(null);
  const frases = tresFrases(filme.sinopse);
  const trailerOficial = obterTrailerOficial(filme.trailer);
  const gerar = trpc.filmes.gerarTrailerNarrado.useMutation({ onError: erro => toast.error(erro.message || "Não foi possível gerar a narração") });

  useEffect(() => () => { if (urlAnterior.current) URL.revokeObjectURL(urlAnterior.current); }, []);

  const montarVideo = async (src: string) => {
    if (!("MediaRecorder" in window) || !HTMLCanvasElement.prototype.captureStream) {
      toast.error("Este navegador não oferece geração de vídeo; o áudio continua disponível para download.");
      return;
    }
    setGerandoVideo(true);
    try {
      const audio = new Audio(src); audio.preload = "auto"; await esperarAudio(audio);
      const dados: DadosPromocionais = { ...filme, tipo };
      const assets = await carregarAssetsPromocionais(dados, marca);
      const canvas = document.createElement("canvas"); canvas.width = 1080; canvas.height = 1920;
      const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("Canvas indisponível");
      const stream = canvas.captureStream(30);
      const contextoAudio = new AudioContext();
      const origemAudio = contextoAudio.createMediaElementSource(audio);
      const destinoAudio = contextoAudio.createMediaStreamDestination();
      origemAudio.connect(destinoAudio); origemAudio.connect(contextoAudio.destination);
      destinoAudio.stream.getAudioTracks().forEach(track => stream.addTrack(track));
      const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus") ? "video/webm;codecs=vp9,opus" : "video/webm";
      const gravador = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5_000_000 });
      const partes: Blob[] = [];
      gravador.ondataavailable = evento => { if (evento.data.size) partes.push(evento.data); };
      const total = Math.max(33_000, Number.isFinite(audio.duration) ? audio.duration * 1000 + 800 : 33_000);
      const removerTrilha = adicionarTrilhaAmbiente(contextoAudio, destinoAudio, total);
      const inicio = performance.now();
      const desenhar = (agora: number) => {
        const decorrido = agora - inicio;
        const progresso = Math.min(0.999, decorrido / total);
        const modelo = Math.min(5, Math.floor(progresso * 5) + 1) as 1 | 2 | 3 | 4 | 5;
        desenharModeloPromocional(ctx, modelo, dados, assets, marca);
        ctx.fillStyle = "rgba(2,10,26,.78)"; ctx.fillRect(55, 1630, 970, 205);
        ctx.fillStyle = "#00E5FF"; ctx.font = "900 28px Arial"; ctx.fillText("MAGO SUPREMO · TRAILER PROMOCIONAL", 82, 1670);
        ctx.fillStyle = "#fff"; ctx.font = "600 27px Arial";
        const frase = frases[Math.min(frases.length - 1, Math.floor(progresso * frases.length))] ?? filme.sinopse;
        const palavras = frase.split(" "); let linha = ""; let y = 1725;
        for (const palavra of palavras) { const teste = linha ? `${linha} ${palavra}` : palavra; if (linha && ctx.measureText(teste).width > 880) { ctx.fillText(linha, 82, y); linha = palavra; y += 36; } else linha = teste; }
        if (linha) ctx.fillText(linha, 82, y);
        if (decorrido < total) requestAnimationFrame(desenhar);
      };
      await contextoAudio.resume(); gravador.start(200); requestAnimationFrame(desenhar); await audio.play();
      await new Promise<void>(resolve => setTimeout(resolve, total));
      audio.pause();
      const terminou = new Promise<void>(resolve => gravador.addEventListener("stop", () => resolve(), { once: true }));
      gravador.stop(); await terminou;
      const blob = new Blob(partes, { type: mime.split(";")[0] || "video/webm" });
      if (urlAnterior.current) URL.revokeObjectURL(urlAnterior.current);
      const url = URL.createObjectURL(blob); urlAnterior.current = url; setVideoUrl(url); setVideoBlob(blob);
      removerTrilha(); await contextoAudio.close(); toast.success("Trailer vertical com cinco cenas pronto");
    } catch {
      toast.error("O áudio foi gerado, mas o vídeo não pôde ser montado neste navegador.");
    } finally { setGerandoVideo(false); }
  };

  const gerarTrailer = async () => {
    const abertura = tipo === "serie" ? "Prepare-se para entrar em uma nova história" : "Prepare-se para viver uma experiência inesquecível";
    const chamada = "Assista a esse e muitos outros conteúdos em nosso app. Assine já!";
    const sinopseCompleta = filme.sinopse.replace(/\s+/g, " ").trim();
    const texto = `${abertura}! Esta é a história de ${filme.titulo.slice(0, 60)}, uma produção de ${filme.ano ?? "hoje"}. Agora, acompanhe a sinopse completa: ${sinopseCompleta} ... ${chamada}`;
    try { const resultado = await gerar.mutateAsync({ texto }); setAudioUrl(resultado.audioDataUrl); setVideoUrl(null); setVideoBlob(null); await montarVideo(resultado.audioDataUrl); } catch { /* erro exibido pela mutation */ }
  };

  const baixarVideo = async () => {
    if (!videoUrl && !videoBlob) return;
    setConvertendoMp4(true);
    try {
      const webm = videoBlob ?? await (await fetch(videoUrl!)).blob();
      const nome = `trailer-vertical-${filme.titulo.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "mago"}.mp4`;
      const resultado = await entregarVideo(await converterVideoBinario(webm), nome);
      toast.success(resultado === "compartilhado" ? "MP4 pronto: escolha Arquivos ou outro destino para salvar" : "Download do vídeo MP4 iniciado");
    } catch (erro) {
      if (erro instanceof DOMException && erro.name === "AbortError") return;
      const mensagem = erro instanceof Error && erro.message ? erro.message : "erro desconhecido";
      toast.error(`Não foi possível baixar o MP4 (${mensagem}). Gere o trailer novamente.`);
    } finally {
      setConvertendoMp4(false);
    }
  };

  const playPause = async () => {
    const audio = audioRef.current; if (!audio) return;
    if (audio.paused) { await audio.play(); setTocando(true); } else { audio.pause(); setTocando(false); }
  };

  const linkTrailerOficial = trailerOficial ? trailerOficial.replace("youtube-nocookie.com/embed/", "youtube.com/watch?v=").replace(/\?.*$/, "") : null;

  return <section id="trailer-narrado" className="mt-6 rounded-2xl border border-[rgba(0,229,255,0.28)] bg-[rgba(0,229,255,0.04)] p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-display text-xs uppercase tracking-[0.18em] text-[#00E5FF]">Cenas do próprio conteúdo</p><h4 className="mt-1 text-lg font-bold text-white">Vídeo promocional com cenas oficiais + narração</h4><p className="mt-1 text-sm text-[#B0C4DE]">O MP4 usa imagens oficiais de cenas e fundos do filme ou série quando o catálogo fornece essas imagens, alternando-as durante a narração. O trailer oficial também fica disponível diretamente da fonte.</p></div><Video className="h-7 w-7 text-[#0057FF]" /></div>
    {trailerOficial && <div className="mt-4 overflow-hidden rounded-xl border border-[rgba(0,229,255,0.28)] bg-black"><div className="flex items-center justify-between gap-3 border-b border-[rgba(0,229,255,0.18)] px-3 py-2"><span className="text-sm font-semibold text-white">Trailer oficial de {filme.titulo}</span>{linkTrailerOficial && <a href={linkTrailerOficial} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-[#00E5FF]"><ExternalLink className="h-3.5 w-3.5" /> Abrir no YouTube</a>}</div><div className="aspect-video"><iframe title={`Trailer oficial de ${filme.titulo}`} src={trailerOficial} className="h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen /></div></div>}
    <button type="button" onClick={gerarTrailer} disabled={gerar.isPending || gerandoVideo || convertendoMp4} className="btn-neon btn-yellow mt-4 w-full sm:w-auto">{gerar.isPending || gerandoVideo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Video className="h-4 w-4" />} {gerar.isPending ? "Gerando narração..." : gerandoVideo ? "Montando vídeo vertical..." : "Gerar trailer narrado automaticamente"}</button>
    {audioUrl && <div className="mt-5 space-y-3"><audio ref={audioRef} src={audioUrl} onPlay={() => setTocando(true)} onPause={() => setTocando(false)} onEnded={() => setTocando(false)} controls className="w-full" /><div className="flex flex-wrap gap-2"><button type="button" onClick={playPause} className="btn-neon btn-purple btn-sm">{tocando ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {tocando ? "Pausar" : "Play"}</button><a href={audioUrl} download={`narracao-${filme.titulo.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.mp3`} className="btn-neon btn-ghost btn-sm"><Download className="h-4 w-4" /> Baixar áudio MP3</a>{videoUrl && <button type="button" onClick={baixarVideo} disabled={convertendoMp4} className="btn-neon btn-yellow btn-sm"><Download className="h-4 w-4" /> {convertendoMp4 ? "Convertendo para MP4..." : "Baixar vídeo MP4"}</button>}<button type="button" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`Trailer promocional: ${filme.titulo}\n\n${filme.sinopse}${linkTrailerOficial ? `\n\nTrailer oficial: ${linkTrailerOficial}` : ""}`)}`, "_blank", "noopener,noreferrer")} className="btn-neon btn-whatsapp btn-sm"><Share2 className="h-4 w-4" /> Compartilhar WhatsApp</button></div>{videoUrl && <video src={videoUrl} controls className="mx-auto mt-3 aspect-[9/16] max-h-[70vh] rounded-xl border border-[rgba(0,87,255,0.3)] bg-black" />}</div>}
  </section>;
}
