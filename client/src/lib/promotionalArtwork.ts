import { obterLogoMarca, type MarcaConfig } from "./plaque";
import type { FilmeResultado } from "./types";

export type ModeloPromocional = 1 | 2 | 3 | 4 | 5;

export type DadosPromocionais = FilmeResultado & {
  tipo?: "filme" | "serie";
};

type Img = HTMLImageElement | null;
export type AssetsPromocionais = {
  poster: Img;
  fundo: Img;
  logo: Img;
  cenas: Img[];
  elenco: Img[];
  semelhantes: Img[];
};

const W = 1080;
const H = 1920;
const CYAN = "#00E5FF";
const BLUE = "#0057FF";
const INK = "#020A1A";
const CARD = "#0A1E3C";
const MUTED = "#B0C4DE";

function carregar(src?: string | null): Promise<Img> {
  return new Promise(resolve => {
    if (!src) return resolve(null);
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

export async function carregarAssetsPromocionais(data: DadosPromocionais, marca?: MarcaConfig | null): Promise<AssetsPromocionais> {
  const elenco = (data.elencoDetalhado ?? []).slice(0, 9);
  const semelhantes = (data.semelhantes ?? []).slice(0, 3);
  const cenas = (data.cenas ?? []).slice(0, 5);
  const [poster, fundo, logo, imagensCenas, imagensElenco, imagensSemelhantes] = await Promise.all([
    carregar(data.poster),
    carregar(data.backdrop),
    carregar(obterLogoMarca(marca)),
    Promise.all(cenas.map(item => carregar(item))),
    Promise.all(elenco.map(item => carregar(item.foto))),
    Promise.all(semelhantes.map(item => carregar(item.poster))),
  ]);
  return { poster, fundo, logo, cenas: imagensCenas, elenco: imagensElenco, semelhantes: imagensSemelhantes };
}

function capa(ctx: CanvasRenderingContext2D, image: Img, x: number, y: number, w: number, h: number, alpha = 1) {
  if (!image) return;
  const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const iw = image.naturalWidth * scale;
  const ih = image.naturalHeight * scale;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.drawImage(image, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  ctx.restore();
}

function texto(ctx: CanvasRenderingContext2D, value: string, x: number, y: number, max: number, size: number, color = "#fff", weight = 700, lines = 3) {
  ctx.font = `${weight} ${size}px Arial, sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = "left"; ctx.textBaseline = "top";
  const result: string[] = []; let line = "";
  for (const word of value.toUpperCase().split(/\s+/)) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(candidate).width > max) { result.push(line); line = word; } else line = candidate;
  }
  if (line) result.push(line);
  result.slice(0, lines).forEach((item, i) => ctx.fillText(item, x, y + i * size * 1.08));
  return Math.min(result.length, lines);
}

function fundoBase(ctx: CanvasRenderingContext2D, assets: AssetsPromocionais, indiceCena = 0) {
  const cena = assets.cenas[indiceCena % Math.max(1, assets.cenas.length)] ?? assets.fundo ?? assets.poster;
  ctx.fillStyle = "#030609"; ctx.fillRect(0, 0, W, H);
  capa(ctx, cena, 0, 0, W, H, 0.82);
  const topo = ctx.createLinearGradient(0, 0, 0, H * .55);
  topo.addColorStop(0, "rgba(0,0,0,.86)"); topo.addColorStop(.55, "rgba(0,0,0,.28)"); topo.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = topo; ctx.fillRect(0, 0, W, H * .58);
  const base = ctx.createLinearGradient(0, H * .38, 0, H);
  base.addColorStop(0, "rgba(3,6,9,0)"); base.addColorStop(.36, "rgba(3,6,9,.52)"); base.addColorStop(.72, "rgba(3,6,9,.96)"); base.addColorStop(1, "#030609");
  ctx.fillStyle = base; ctx.fillRect(0, H * .35, W, H * .65);
}

function marca(ctx: CanvasRenderingContext2D, assets: AssetsPromocionais, data: DadosPromocionais, marcaConfig?: MarcaConfig | null) {
  ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.font = "900 28px Arial"; ctx.fillText("MAGO SUPREMO", 68, 72);
  ctx.fillStyle = CYAN; ctx.fillRect(68, 91, 110, 4);
  ctx.fillStyle = "rgba(255,255,255,.72)"; ctx.font = "600 18px Arial"; ctx.fillText(data.tipo === "serie" ? "SÉRIE ORIGINAL" : "FILME ORIGINAL", 68, 124);
  if (assets.logo) {
    const width = Math.max(100, Math.min(220, (marcaConfig?.logoTamanho ?? 24) * 7));
    const height = width * assets.logo.naturalHeight / assets.logo.naturalWidth;
    const pos = marcaConfig?.logoPosicao ?? "superior-direita";
    const x = pos.includes("esquerda") ? 68 : W - width - 68;
    const y = pos.includes("superior") ? 62 : pos.includes("centro") ? H / 2 - height / 2 : H - height - 100;
    ctx.drawImage(assets.logo, x, y, width, height);
  }
  if (marcaConfig?.whatsapp) {
    ctx.fillStyle = "#fff"; ctx.font = "800 24px Arial"; ctx.fillText(`WhatsApp: ${marcaConfig.whatsapp}`, 68, H - 78);
  }
}

function metadados(ctx: CanvasRenderingContext2D, data: DadosPromocionais, y: number) {
  const linha = data.tipo === "serie"
    ? `${data.ano ?? ""}  •  ${data.temporadas ?? "—"} TEMPORADA(S)  •  ${data.episodios ?? "—"} EPISÓDIOS`
    : `${data.ano ?? ""}  •  ${data.duracao ?? "DURAÇÃO INDISPONÍVEL"}`;
  texto(ctx, linha, 68, y, W - 136, 25, "#fff", 700, 1);
  texto(ctx, `${data.generos.slice(0, 3).join("  •  ") || "CATÁLOGO"}  •  IMDb ${data.nota ?? "—"}`, 68, y + 42, W - 136, 24, MUTED, 600, 1);
}

function modelo1(ctx: CanvasRenderingContext2D, data: DadosPromocionais, assets: AssetsPromocionais) {
  if (assets.poster) { ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(68, 1010, 300, 445); capa(ctx, assets.poster, 78, 1020, 280, 425); }
  texto(ctx, data.titulo, 400, 1015, 600, 76, "#fff", 900, 3);
  metadados(ctx, data, 1315);
  texto(ctx, data.sinopse, 400, 1420, 600, 25, "#fff", 500, 5);
  ctx.fillStyle = CYAN; ctx.fillRect(400, 1745, 260, 6);
  texto(ctx, "ASSISTA AGORA", 400, 1780, 600, 28, "#fff", 900, 1);
  texto(ctx, "DISPONÍVEL NO MAGO SUPREMO", 400, 1830, 600, 20, MUTED, 700, 1);
}

function modelo2(ctx: CanvasRenderingContext2D, data: DadosPromocionais, assets: AssetsPromocionais) {
  ctx.fillStyle = "rgba(0,0,0,.72)"; ctx.fillRect(0, 0, W, H);
  if (assets.poster) capa(ctx, assets.poster, 500, 220, 500, 710, .92);
  ctx.fillStyle = "rgba(3,6,9,.90)"; ctx.fillRect(0, 850, W, H - 850);
  texto(ctx, data.tipo === "serie" ? "NOVA SÉRIE" : "NOVA ESTREIA", 68, 1030, 880, 27, CYAN, 900, 1);
  texto(ctx, data.titulo, 68, 1090, 850, 78, "#fff", 900, 3);
  metadados(ctx, data, 1370);
  texto(ctx, data.sinopse, 68, 1480, 880, 28, "#fff", 500, 5);
  texto(ctx, "ASSISTA NO MAGO SUPREMO", 68, 1800, 880, 27, "#fff", 900, 1);
}

function modelo3(ctx: CanvasRenderingContext2D, data: DadosPromocionais, assets: AssetsPromocionais) {
  ctx.fillStyle = "rgba(0,0,0,.66)"; ctx.fillRect(0, 0, W, H);
  texto(ctx, "ELENCO EM DESTAQUE", 68, 260, 900, 58, "#fff", 900, 1);
  texto(ctx, data.titulo, 68, 345, 900, 38, CYAN, 800, 2);
  const elenco = data.elencoDetalhado?.slice(0, 9) ?? [];
  for (let i = 0; i < 9; i += 1) {
    const item = elenco[i]; const col = i % 3; const row = Math.floor(i / 3);
    const x = 92 + col * 316; const y = 510 + row * 350;
    ctx.save(); ctx.beginPath(); ctx.arc(x + 115, y + 115, 112, 0, Math.PI * 2); ctx.clip(); capa(ctx, assets.elenco[i] ?? assets.poster, x + 3, y + 3, 224, 224); ctx.restore();
    ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x + 115, y + 115, 114, 0, Math.PI * 2); ctx.stroke();
    texto(ctx, item?.nome ?? `PERSONAGEM ${i + 1}`, x - 4, y + 250, 240, 20, "#fff", 700, 2);
  }
}

function modelo4(ctx: CanvasRenderingContext2D, data: DadosPromocionais) {
  ctx.fillStyle = "rgba(0,0,0,.74)"; ctx.fillRect(0, 0, W, H);
  texto(ctx, "POR QUE ASSISTIR", 68, 255, 900, 58, "#fff", 900, 1);
  texto(ctx, `${data.titulo}  ·  IMDb ${data.nota ?? "—"}`, 68, 340, 900, 30, CYAN, 700, 2);
  const reviews = data.avaliacoes?.slice(0, 3) ?? [];
  for (let i = 0; i < 3; i += 1) {
    const y = 550 + i * 390;
    ctx.fillStyle = "rgba(0,0,0,.72)"; ctx.fillRect(60, y, 960, 300);
    ctx.strokeStyle = "rgba(255,255,255,.28)"; ctx.lineWidth = 2; ctx.strokeRect(60, y, 960, 300);
    texto(ctx, reviews[i]?.nome ?? "Avaliação pública", 95, y + 35, 600, 30, "#fff", 800, 1);
    texto(ctx, reviews[i]?.data ?? "Fonte consultada", 95, y + 82, 500, 19, MUTED, 600, 1);
    texto(ctx, `★★★★★  ${reviews[i]?.nota ?? data.nota ?? "—"}`, 95, y + 125, 700, 30, CYAN, 900, 1);
    texto(ctx, reviews[i]?.texto ?? "Nota disponível no catálogo consultado.", 95, y + 185, 850, 23, "#fff", 500, 3);
  }
}

function modelo5(ctx: CanvasRenderingContext2D, data: DadosPromocionais, assets: AssetsPromocionais) {
  texto(ctx, "VOCÊ TAMBÉM PODE GOSTAR", 68, 260, 900, 50, "#fff", 900, 1);
  texto(ctx, data.titulo, 68, 340, 900, 30, CYAN, 700, 1);
  const itens = data.semelhantes?.slice(0, 3) ?? [];
  for (let i = 0; i < 3; i += 1) {
    const item = itens[i]; const y = 540 + i * 390;
    ctx.fillStyle = "rgba(0,0,0,.76)"; ctx.fillRect(60, y, 960, 300);
    ctx.strokeStyle = "rgba(255,255,255,.28)"; ctx.lineWidth = 2; ctx.strokeRect(60, y, 960, 300);
    capa(ctx, assets.semelhantes[i] ?? assets.poster, 85, y + 25, 180, 250);
    texto(ctx, item?.titulo ?? "Sugestão do catálogo", 305, y + 65, 660, 33, "#fff", 900, 2);
    texto(ctx, item?.ano ? `ANO ${item.ano}` : "CATÁLOGO RELACIONADO", 305, y + 180, 600, 22, MUTED, 700, 1);
  }
  texto(ctx, "ASSISTA AGORA NO MAGO SUPREMO", 68, 1760, 930, 35, CYAN, 900, 1);
}

export function desenharModeloPromocional(ctx: CanvasRenderingContext2D, modelo: ModeloPromocional, data: DadosPromocionais, assets: AssetsPromocionais, marcaConfig?: MarcaConfig | null) {
  ctx.clearRect(0, 0, W, H); fundoBase(ctx, assets, modelo - 1);
  if (modelo === 1) modelo1(ctx, data, assets);
  if (modelo === 2) modelo2(ctx, data, assets);
  if (modelo === 3) modelo3(ctx, data, assets);
  if (modelo === 4) modelo4(ctx, data);
  if (modelo === 5) modelo5(ctx, data, assets);
  marca(ctx, assets, data, marcaConfig);
}

export async function gerarModelosPromocionais(data: DadosPromocionais, marcaConfig?: MarcaConfig | null) {
  const assets = await carregarAssetsPromocionais(data, marcaConfig);
  const blobs: Blob[] = [];
  for (const modelo of [1, 2, 3, 4, 5] as ModeloPromocional[]) {
    const canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("Canvas indisponível");
    desenharModeloPromocional(ctx, modelo, data, assets, marcaConfig);
    blobs.push(await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Falha ao gerar arte")), "image/png", 1)));
  }
  return blobs;
}

export function baixarModeloPromocional(blob: Blob, titulo: string, modelo: ModeloPromocional) {
  const slug = titulo.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/gi, "-").toLowerCase().replace(/^-|-$/g, "") || "mago";
  const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = `mago-${slug}-modelo-${modelo}.png`; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export { W as LARGURA_PROMOCIONAL, H as ALTURA_PROMOCIONAL };
