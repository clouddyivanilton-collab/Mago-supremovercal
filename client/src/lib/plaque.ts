/**
 * Neon plaque renderer. Every plaque (live preview, PNG download, thumbnails
 * and the movie plaque with synopsis) is painted on a canvas with the same
 * routine, so what the user sees is exactly what gets downloaded.
 */

export const LARGURA_BASE = 1600;
export const ALTURA_BASE = 900;

export type FonteId =
  | "monoton"
  | "bungee"
  | "pacifico"
  | "orbitron"
  | "marker"
  | "righteous"
  | "audiowide"
  | "greatvibes";

export type CorId =
  | "amarelo"
  | "rosa"
  | "azul"
  | "verde"
  | "roxo"
  | "branco"
  | "vermelho"
  | "laranja";

export type TamanhoId = "pequeno" | "medio" | "grande" | "gigante";
export type FundoId = "preto" | "roxo" | "tijolos" | "transparente";

export type PlacaConfig = {
  texto: string;
  fonte: FonteId;
  cor: CorId;
  tamanho: TamanhoId;
  fundo: FundoId;
};

export type MarcaConfig = {
  logoData: string | null;
  logoAtiva: boolean;
  logoPosicao: string;
  logoTamanho: number;
  whatsapp?: string | null;
};

export const LOGO_APLICATIVO_URL = "/assets/branding/mago-supremo.png";

export function obterLogoMarca(marca?: MarcaConfig | null): string | null {
  if (!marca?.logoData) return LOGO_APLICATIVO_URL;
  return marca.logoAtiva ? marca.logoData : null;
}

export type FonteNeon = {
  id: FonteId;
  nome: string;
  familia: string;
  estilo?: string;
};

export const FONTES: FonteNeon[] = [
  { id: "monoton", nome: "Clássica", familia: "Monoton" },
  { id: "bungee", nome: "Impacto", familia: "Bungee" },
  { id: "pacifico", nome: "Manuscrita", familia: "Pacifico" },
  { id: "orbitron", nome: "Futurista", familia: "Orbitron" },
  { id: "marker", nome: "Marcador", familia: "Permanent Marker" },
  { id: "righteous", nome: "Arredondada", familia: "Righteous" },
  { id: "audiowide", nome: "Tecno", familia: "Audiowide" },
  { id: "greatvibes", nome: "Elegante", familia: "Great Vibes" },
];

export type CorNeon = {
  id: CorId;
  nome: string;
  cor: string;
  brilho: string;
  nucleo: string;
};

export const CORES: CorNeon[] = [
  { id: "amarelo", nome: "Ciano intenso", cor: "#00E5FF", brilho: "#00B8FF", nucleo: "#E2FBFF" },
  { id: "rosa", nome: "Ciano azul", cor: "#00B8FF", brilho: "#00B8FF", nucleo: "#E2F8FF" },
  { id: "azul", nome: "Azul elétrico", cor: "#38E8FF", brilho: "#00B8FF", nucleo: "#E2FBFF" },
  { id: "verde", nome: "Ciano", cor: "#00B8FF", brilho: "#00B8FF", nucleo: "#E2FBFF" },
  { id: "roxo", nome: "Azul profundo", cor: "#00B8FF", brilho: "#0057FF", nucleo: "#FFFFFF" },
  { id: "branco", nome: "Branco", cor: "#FFFFFF", brilho: "#CFE6FF", nucleo: "#FFFFFF" },
  { id: "vermelho", nome: "Azul vivo", cor: "#1976FF", brilho: "#0057FF", nucleo: "#E2F8FF" },
  { id: "laranja", nome: "Ciano claro", cor: "#00B8FF", brilho: "#00B8FF", nucleo: "#E2F8FF" },
];

export const TAMANHOS: { id: TamanhoId; nome: string; px: number }[] = [
  { id: "pequeno", nome: "Pequeno", px: 96 },
  { id: "medio", nome: "Médio", px: 150 },
  { id: "grande", nome: "Grande", px: 210 },
  { id: "gigante", nome: "Gigante", px: 280 },
];

export const FUNDOS: { id: FundoId; nome: string }[] = [
  { id: "preto", nome: "Preto" },
  { id: "roxo", nome: "Azul escuro" },
  { id: "tijolos", nome: "Tijolos" },
  { id: "transparente", nome: "Transparente" },
];

export function obterFonte(id: string): FonteNeon {
  return FONTES.find(f => f.id === id) ?? FONTES[0];
}

export function obterCor(id: string): CorNeon {
  return CORES.find(c => c.id === id) ?? CORES[0];
}

export function obterTamanho(id: string): number {
  return TAMANHOS.find(t => t.id === id)?.px ?? TAMANHOS[1].px;
}

export function configPadrao(): PlacaConfig {
  return { texto: "MAGO SUPREMO", fonte: "monoton", cor: "amarelo", tamanho: "grande", fundo: "preto" };
}

/* ------------------------------------------------------------------ */
/* Font loading                                                        */
/* ------------------------------------------------------------------ */

let fontesPreparadas: Promise<void> | null = null;

export function prepararFontes(): Promise<void> {
  if (fontesPreparadas) return fontesPreparadas;
  const amostra = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789ÇÃÕÉÁÊÓÚ";
  const carregar = (familia: string) =>
    document.fonts.load(`64px "${familia}"`, amostra).catch(() => undefined);

  fontesPreparadas = (async () => {
    try {
      await document.fonts.ready;
    } catch {
      // segue com o carregamento explícito
    }
    await Promise.all([...FONTES.map(f => carregar(f.familia)), carregar("Rubik")]);

    // The Google Fonts stylesheet may register faces after the first attempt.
    const faltando = FONTES.filter(f => !document.fonts.check(`64px "${f.familia}"`, "ABC"));
    if (faltando.length) {
      await new Promise(resolve => setTimeout(resolve, 700));
      await Promise.all(faltando.map(f => carregar(f.familia)));
    }
  })();

  return fontesPreparadas;
}

/** Canvas shadows are measured in device pixels, so scale them with the canvas. */
function escalaAtual(ctx: CanvasRenderingContext2D): number {
  const transformacao = ctx.getTransform();
  return transformacao.a || 1;
}

/* ------------------------------------------------------------------ */
/* Painting                                                            */
/* ------------------------------------------------------------------ */

function arredondado(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function pseudoAleatorio(i: number): number {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function desenharTijolos(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#061B39";
  ctx.fillRect(0, 0, LARGURA_BASE, ALTURA_BASE);

  const larguraTijolo = 168;
  const alturaTijolo = 64;
  const junta = 10;

  for (let linha = 0, y = -alturaTijolo; y < ALTURA_BASE + alturaTijolo; linha += 1, y += alturaTijolo + junta) {
    const deslocamento = linha % 2 === 0 ? -larguraTijolo / 2 : 0;
    for (let col = -1; col < LARGURA_BASE / (larguraTijolo + junta) + 2; col += 1) {
      const x = deslocamento + col * (larguraTijolo + junta);
      const tom = pseudoAleatorio(linha * 37 + col * 11);
      const r = Math.round(96 + tom * 34);
      const g = Math.round(36 + tom * 16);
      const b = Math.round(44 + tom * 22);
      const gradiente = ctx.createLinearGradient(x, y, x, y + alturaTijolo);
      gradiente.addColorStop(0, `rgb(${r + 12},${g + 6},${b + 8})`);
      gradiente.addColorStop(1, `rgb(${r - 22},${g - 10},${b - 8})`);
      ctx.fillStyle = gradiente;
      arredondado(ctx, x + junta / 2, y + junta / 2, larguraTijolo, alturaTijolo, 6);
      ctx.fill();
    }
  }

  const luz = ctx.createRadialGradient(
    LARGURA_BASE / 2,
    ALTURA_BASE / 2,
    60,
    LARGURA_BASE / 2,
    ALTURA_BASE / 2,
    LARGURA_BASE * 0.75
  );
  luz.addColorStop(0, "rgba(4,24,54, 0.35)");
  luz.addColorStop(1, "rgba(0, 0, 0, 0.78)");
  ctx.fillStyle = luz;
  ctx.fillRect(0, 0, LARGURA_BASE, ALTURA_BASE);
}

function desenharFundo(ctx: CanvasRenderingContext2D, fundo: FundoId, cor: CorNeon) {
  ctx.clearRect(0, 0, LARGURA_BASE, ALTURA_BASE);

  if (fundo === "transparente") return;

  if (fundo === "tijolos") {
    desenharTijolos(ctx);
    return;
  }

  if (fundo === "roxo") {
    const gradiente = ctx.createRadialGradient(
      LARGURA_BASE / 2,
      ALTURA_BASE / 2,
      40,
      LARGURA_BASE / 2,
      ALTURA_BASE / 2,
      LARGURA_BASE * 0.7
    );
    gradiente.addColorStop(0, "#083B78");
    gradiente.addColorStop(0.55, "#082A59");
    gradiente.addColorStop(1, "#020A1A");
    ctx.fillStyle = gradiente;
    ctx.fillRect(0, 0, LARGURA_BASE, ALTURA_BASE);
  } else {
    ctx.fillStyle = "#010611";
    ctx.fillRect(0, 0, LARGURA_BASE, ALTURA_BASE);
  }

  // Soft colored halo behind the text so the wall reflects the neon.
  const halo = ctx.createRadialGradient(
    LARGURA_BASE / 2,
    ALTURA_BASE / 2,
    30,
    LARGURA_BASE / 2,
    ALTURA_BASE / 2,
    LARGURA_BASE * 0.52
  );
  halo.addColorStop(0, hexParaRgba(cor.cor, 0.16));
  halo.addColorStop(1, hexParaRgba(cor.cor, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, LARGURA_BASE, ALTURA_BASE);

  // Vignette
  const vinheta = ctx.createRadialGradient(
    LARGURA_BASE / 2,
    ALTURA_BASE / 2,
    LARGURA_BASE * 0.2,
    LARGURA_BASE / 2,
    ALTURA_BASE / 2,
    LARGURA_BASE * 0.8
  );
  vinheta.addColorStop(0, "rgba(0,0,0,0)");
  vinheta.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = vinheta;
  ctx.fillRect(0, 0, LARGURA_BASE, ALTURA_BASE);
}

function hexParaRgba(hex: string, alfa: number): string {
  const limpo = hex.replace("#", "");
  const r = parseInt(limpo.slice(0, 2), 16);
  const g = parseInt(limpo.slice(2, 4), 16);
  const b = parseInt(limpo.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alfa})`;
}

function desenharMoldura(ctx: CanvasRenderingContext2D, cor: CorNeon) {
  ctx.save();
  const escala = escalaAtual(ctx);
  const margem = 42;
  arredondado(ctx, margem, margem, LARGURA_BASE - margem * 2, ALTURA_BASE - margem * 2, 34);
  ctx.strokeStyle = hexParaRgba(cor.cor, 0.85);
  ctx.lineWidth = 6;
  ctx.shadowColor = cor.brilho;
  ctx.shadowBlur = 34 * escala;
  ctx.stroke();
  ctx.shadowBlur = 12 * escala;
  ctx.strokeStyle = hexParaRgba(cor.nucleo, 0.7);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function desenharNeonTexto(
  ctx: CanvasRenderingContext2D,
  texto: string,
  x: number,
  y: number,
  familia: string,
  tamanho: number,
  cor: CorNeon
) {
  ctx.save();
  const escala = escalaAtual(ctx);
  ctx.font = `${tamanho}px "${familia}", "Rubik", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";

  ctx.shadowColor = cor.brilho;
  ctx.fillStyle = cor.cor;
  ctx.globalAlpha = 0.9;
  for (const fator of [0.55, 0.34, 0.16]) {
    ctx.shadowBlur = tamanho * fator * escala;
    ctx.fillText(texto, x, y);
  }

  ctx.globalAlpha = 1;
  ctx.shadowBlur = tamanho * 0.07 * escala;
  ctx.fillText(texto, x, y);

  // Bright tube core
  ctx.shadowBlur = 0;
  ctx.fillStyle = cor.nucleo;
  ctx.globalAlpha = 0.62;
  ctx.fillText(texto, x, y);
  ctx.globalAlpha = 1;

  // Thin outline keeps the letters crisp on very large sizes
  ctx.strokeStyle = hexParaRgba(cor.cor, 0.65);
  ctx.lineWidth = Math.max(1, tamanho * 0.012);
  ctx.strokeText(texto, x, y);

  ctx.restore();
}

type LayoutTexto = { linhas: string[]; tamanho: number; alturaLinha: number };

function calcularLayout(ctx: CanvasRenderingContext2D, cfg: PlacaConfig): LayoutTexto {
  const familia = obterFonte(cfg.fonte).familia;
  const tamanhoBase = obterTamanho(cfg.tamanho);
  const maxLargura = LARGURA_BASE - 220;

  let linhas = cfg.texto.replace(/\r/g, "").split("\n").map(l => l.trim());
  if (!linhas.some(l => l.length > 0)) linhas = ["SEU TEXTO"];
  linhas = linhas.slice(0, 6);

  let tamanho = tamanhoBase;
  ctx.font = `${tamanho}px "${familia}", sans-serif`;
  let maior = 0;
  for (const linha of linhas) {
    if (!linha) continue;
    maior = Math.max(maior, ctx.measureText(linha).width);
  }
  if (maior > maxLargura) tamanho = Math.max(40, tamanho * (maxLargura / maior));

  const alturaLinha = tamanho * 1.2;
  const alturaTotal = alturaLinha * linhas.length;
  if (alturaTotal > ALTURA_BASE - 200) {
    tamanho = tamanho * ((ALTURA_BASE - 200) / alturaTotal);
  }

  return { linhas, tamanho, alturaLinha: tamanho * 1.2 };
}

export function desenharPlaca(ctx: CanvasRenderingContext2D, cfg: PlacaConfig) {
  const cor = obterCor(cfg.cor);
  const familia = obterFonte(cfg.fonte).familia;

  desenharFundo(ctx, cfg.fundo, cor);
  if (cfg.fundo !== "transparente") desenharMoldura(ctx, cor);

  const layout = calcularLayout(ctx, cfg);
  const alturaTotal = layout.alturaLinha * layout.linhas.length;
  let y = (ALTURA_BASE - alturaTotal) / 2 + layout.alturaLinha / 2;

  for (const linha of layout.linhas) {
    if (linha) desenharNeonTexto(ctx, linha, LARGURA_BASE / 2, y, familia, layout.tamanho, cor);
    y += layout.alturaLinha;
  }
}

/* ------------------------------------------------------------------ */
/* Public rendering helpers                                            */
/* ------------------------------------------------------------------ */

export function desenharPlacaEmCanvas(canvas: HTMLCanvasElement, cfg: PlacaConfig, larguraCss: number) {
  const proporcao = ALTURA_BASE / LARGURA_BASE;
  const dpr = Math.min(2.5, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
  const larguraPx = Math.max(1, Math.round(larguraCss * dpr));
  const alturaPx = Math.round(larguraPx * proporcao);
  if (canvas.width !== larguraPx || canvas.height !== alturaPx) {
    canvas.width = larguraPx;
    canvas.height = alturaPx;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const escala = canvas.width / LARGURA_BASE;
  ctx.scale(escala, escala);
  desenharPlaca(ctx, cfg);
}

export function criarCanvasPlaca(cfg: PlacaConfig, escala = 1): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(LARGURA_BASE * escala);
  canvas.height = Math.round(ALTURA_BASE * escala);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.scale(escala, escala);
  desenharPlaca(ctx, cfg);
  return canvas;
}

function canvasParaBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error("Falha ao gerar a imagem"))), "image/png", 1);
  });
}

export async function gerarPngPlaca(cfg: PlacaConfig, escala = 2, marca?: MarcaConfig | null): Promise<Blob> {
  await prepararFontes();
  const canvas = criarCanvasPlaca(cfg, escala);
  await desenharLogoNoCanvas(canvas, marca, escala);
  return canvasParaBlob(canvas);
}

export function baixarBlob(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nome;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function slug(texto: string): string {
  return (
    texto
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "placa"
  );
}

/* ------------------------------------------------------------------ */
/* Movie plaque: plaque + synopsis in a single image                   */
/* ------------------------------------------------------------------ */

export type DadosFilme = {
  titulo: string;
  sinopse: string;
  poster?: string | null;
  ano?: string | null;
  nota?: string | null;
  duracao?: string | null;
  generos?: string[];
  trailer?: string | null;
};

function quebrarLinhas(ctx: CanvasRenderingContext2D, texto: string, maxLargura: number): string[] {
  const palavras = texto.replace(/\s+/g, " ").trim().split(" ");
  const linhas: string[] = [];
  let atual = "";
  for (const palavra of palavras) {
    const teste = atual ? `${atual} ${palavra}` : palavra;
    if (ctx.measureText(teste).width > maxLargura && atual) {
      linhas.push(atual);
      atual = palavra;
    } else {
      atual = teste;
    }
  }
  if (atual) linhas.push(atual);
  return linhas;
}

async function carregarImagem(src: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Desenha a marca do revendedor ou, quando não há logo enviada, a marca oficial. */
export async function desenharLogoNoCanvas(canvas: HTMLCanvasElement, marca: MarcaConfig | null | undefined, escala: number) {
  const logoSrc = obterLogoMarca(marca);
  if (!logoSrc) return;
  const logo = await carregarImagem(logoSrc);
  if (!logo) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const larguraBase = canvas.width / escala;
  const alturaBase = canvas.height / escala;
  const margem = 46;
  const logoTamanho = marca?.logoTamanho ?? 18;
  const logoPosicao = marca?.logoPosicao ?? "inferior-direita";
  const largura = Math.max(140, Math.min(360, larguraBase * (logoTamanho / 100)));
  const proporcao = logo.naturalWidth > 0 && logo.naturalHeight > 0 ? logo.naturalHeight / logo.naturalWidth : 0.5;
  const altura = largura * proporcao;
  let x = margem;
  let y = margem;
  if (logoPosicao.includes("direita")) x = larguraBase - largura - margem;
  if (logoPosicao.includes("inferior")) y = alturaBase - altura - margem;
  if (logoPosicao === "centro") {
    x = (larguraBase - largura) / 2;
    y = (alturaBase - altura) / 2;
  }

  ctx.save();
  ctx.setTransform(escala, 0, 0, escala, 0, 0);
  ctx.globalAlpha = 0.94;
  ctx.shadowColor = "rgba(0,0,0,0.65)";
  ctx.shadowBlur = 18;
  ctx.drawImage(logo, x, y, largura, altura);
  ctx.restore();
}

export async function gerarPngPlacaComSinopse(cfg: PlacaConfig, dados: DadosFilme, escala = 1.6, marca?: MarcaConfig | null): Promise<Blob> {
  await prepararFontes();

  const margem = 90;
  const posterW = 300;
  const posterH = 440;
  const poster = dados.poster ? await carregarImagem(dados.poster) : null;

  const areaTextoX = margem + (poster ? posterW + 60 : 0);
  const areaTextoW = LARGURA_BASE - areaTextoX - margem;

  const medidor = document.createElement("canvas").getContext("2d")!;
  const fonteCorpo = 36;
  medidor.font = `${fonteCorpo}px "Rubik", sans-serif`;
  const linhas = quebrarLinhas(medidor, dados.sinopse || "Sinopse indisponível.", areaTextoW);
  const alturaTexto = linhas.length * (fonteCorpo * 1.5);

  const alturaSinopse = Math.max(poster ? posterH + 70 : 0, alturaTexto + 150) + 110;
  const alturaTotal = ALTURA_BASE + alturaSinopse;

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(LARGURA_BASE * escala);
  canvas.height = Math.round(alturaTotal * escala);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponível");
  ctx.scale(escala, escala);

  desenharPlaca(ctx, cfg);

  // Synopsis panel
  const topo = ALTURA_BASE;
  const fundo = ctx.createLinearGradient(0, topo, 0, alturaTotal);
  fundo.addColorStop(0, "#020A1A");
  fundo.addColorStop(1, "#050109");
  ctx.fillStyle = fundo;
  ctx.fillRect(0, topo, LARGURA_BASE, alturaSinopse);

  const cor = obterCor(cfg.cor);
  ctx.strokeStyle = hexParaRgba(cor.cor, 0.6);
  ctx.lineWidth = 4;
  ctx.shadowColor = cor.brilho;
  ctx.shadowBlur = 18 * escala;
  ctx.beginPath();
  ctx.moveTo(margem, topo + 2);
  ctx.lineTo(LARGURA_BASE - margem, topo + 2);
  ctx.stroke();
  ctx.shadowBlur = 0;

  if (poster) {
    const px = margem;
    const py = topo + 55;
    ctx.save();
    arredondado(ctx, px, py, posterW, posterH, 16);
    ctx.clip();
    ctx.drawImage(poster, px, py, posterW, posterH);
    ctx.restore();
    ctx.strokeStyle = hexParaRgba(cor.cor, 0.55);
    ctx.lineWidth = 3;
    arredondado(ctx, px, py, posterW, posterH, 16);
    ctx.stroke();
  }

  let y = topo + 62;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = 'bold 30px "Orbitron", sans-serif';
  ctx.fillStyle = cor.cor;
  ctx.shadowColor = cor.brilho;
  ctx.shadowBlur = 14 * escala;
  ctx.fillText("SINOPSE", areaTextoX, y);
  ctx.shadowBlur = 0;
  y += 52;

  ctx.font = `${fonteCorpo}px "Rubik", sans-serif`;
  ctx.fillStyle = "#FFFFFF";
  for (const linha of linhas.slice(0, 40)) {
    ctx.fillText(linha, areaTextoX, y);
    y += fonteCorpo * 1.5;
  }

  // Footer
  const rodapeY = alturaTotal - 40;
  ctx.font = 'bold 22px "Orbitron", sans-serif';
  ctx.fillStyle = "rgba(0,229,255, 0.8)";
  ctx.textAlign = "right";
  ctx.fillText("MAGO SUPREMO · PLACAS NEON", LARGURA_BASE - margem, rodapeY);

  ctx.textAlign = "left";
  const metaPartes = [dados.ano, dados.duracao, dados.nota ? `IMDb ${dados.nota}` : null, (dados.generos ?? []).slice(0, 2).join(" · ")]
    .filter(Boolean)
    .join("  •  ");
  if (metaPartes) {
    ctx.font = '24px "Rubik", sans-serif';
    ctx.fillStyle = "rgba(200, 175, 235, 0.85)";
    ctx.fillText(metaPartes, margem, rodapeY);
  }

  await desenharLogoNoCanvas(canvas, marca, escala);
  return canvasParaBlob(canvas);
}

/* ------------------------------------------------------------------ */
/* Poster palette helper                                               */
/* ------------------------------------------------------------------ */

/** Picks the neon color closest to the poster's dominant hue. */
export async function corNeonDoPoster(src: string | null | undefined): Promise<CorId | null> {
  if (!src) return null;
  const img = await carregarImagem(src);
  if (!img) return null;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 40;
    canvas.height = 60;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, 40, 60);
    const dados = ctx.getImageData(0, 0, 40, 60).data;
    let r = 0;
    let g = 0;
    let b = 0;
    let n = 0;
    for (let i = 0; i < dados.length; i += 4) {
      const alpha = dados[i + 3];
      if (alpha < 200) continue;
      const rr = dados[i];
      const gg = dados[i + 1];
      const bb = dados[i + 2];
      const max = Math.max(rr, gg, bb);
      const min = Math.min(rr, gg, bb);
      const saturacao = max === 0 ? 0 : (max - min) / max;
      const brilho = (rr + gg + bb) / 3;
      if (saturacao < 0.25 || brilho < 40 || brilho > 225) continue;
      r += rr;
      g += gg;
      b += bb;
      n += 1;
    }
    if (!n) return null;
    r /= n;
    g /= n;
    b /= n;

    let melhor: CorId = "amarelo";
    let distancia = Number.POSITIVE_INFINITY;
    for (const cor of CORES) {
      const limpo = cor.cor.replace("#", "");
      const cr = parseInt(limpo.slice(0, 2), 16);
      const cg = parseInt(limpo.slice(2, 4), 16);
      const cb = parseInt(limpo.slice(4, 6), 16);
      const d = (cr - r) ** 2 + (cg - g) ** 2 + (cb - b) ** 2;
      if (d < distancia) {
        distancia = d;
        melhor = cor.id;
      }
    }
    return melhor;
  } catch {
    return null;
  }
}
