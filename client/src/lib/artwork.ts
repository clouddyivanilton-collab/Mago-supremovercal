import { baixarBlob, obterLogoMarca, type MarcaConfig } from "./plaque";

export type TemaBanner = "roxo" | "verde" | "azul" | "amarelo" | "rosa" | "laranja";

const CORES: Record<TemaBanner, [string, string]> = {
  roxo: ["#140520", "#00B8FF"],
  verde: ["#061B39", "#00B8FF"],
  azul: ["#071B3A", "#00B8FF"],
  amarelo: ["#061B39", "#00E5FF"],
  rosa: ["#061B39", "#00B8FF"],
  laranja: ["#061B39", "#00B8FF"],
};

export type BannerData = {
  titulo: string;
  subtitulo: string;
  etiqueta?: string;
  tema?: TemaBanner;
  poster?: string | null;
  imagemFundo?: string | null;
  whatsapp?: string | null;
};

export const FUNDOS_JOGOS = [
  "/assets/players/messi.jpg",
  "/assets/players/ronaldo.jpg",
  "/assets/players/neymar.jpg",
] as const;

export const IMAGENS_DIVULGACAO = {
  cinema: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=1600&q=80",
  series: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=1600&q=80",
  futebol: "https://images.unsplash.com/photo-1579952363873-27f3bade9f55?w=1600&q=80",
  familia: "https://images.unsplash.com/photo-1511895426328-dc8714191300?w=1600&q=80",
  tv: "https://images.unsplash.com/photo-1593784991095-a205069470b6?w=1600&q=80",
  entretenimento: "https://images.unsplash.com/photo-1522869635100-9f4c5e86aa37?w=1600&q=80",
} as const;

export function imagemTemaDivulgacao(titulo: string) {
  const texto = titulo.toLocaleLowerCase("pt-BR");
  if (texto.includes("futebol") || texto.includes("esporte") || texto.includes("jogo")) return IMAGENS_DIVULGACAO.futebol;
  if (texto.includes("família") || texto.includes("familia")) return IMAGENS_DIVULGACAO.familia;
  if (texto.includes("série") || texto.includes("serie")) return IMAGENS_DIVULGACAO.series;
  if (texto.includes("tv") || texto.includes("canal")) return IMAGENS_DIVULGACAO.tv;
  if (texto.includes("filme") || texto.includes("cinema")) return IMAGENS_DIVULGACAO.cinema;
  return IMAGENS_DIVULGACAO.entretenimento;
}

export function estiloTema(tema: string, imagemFundo?: string | null) {
  const [escuro, vivo] = CORES[(tema as TemaBanner) in CORES ? tema as TemaBanner : "roxo"];
  return {
    backgroundImage: imagemFundo
      ? `linear-gradient(90deg, rgba(2,10,26,.9), rgba(4,24,54,.64)), url(${imagemFundo})`
      : `radial-gradient(circle at 78% 22%, ${vivo}aa, transparent 34%), linear-gradient(135deg, ${escuro}, #020A1A)`,
    backgroundSize: "cover",
    backgroundPosition: "center",
  };
}

function carregarImagem(src: string | null | undefined) {
  return new Promise<HTMLImageElement | null>(resolve => {
    if (!src) return resolve(null);
    const imagem = new Image();
    imagem.crossOrigin = "anonymous";
    imagem.onload = () => resolve(imagem);
    imagem.onerror = () => resolve(null);
    imagem.src = src;
  });
}

function desenharCapa(ctx: CanvasRenderingContext2D, imagem: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const escala = Math.max(w / imagem.naturalWidth, h / imagem.naturalHeight);
  const largura = imagem.naturalWidth * escala;
  const altura = imagem.naturalHeight * escala;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(imagem, x + (w - largura) / 2, y + (h - altura) / 2, largura, altura);
  ctx.restore();
}

function textoNeon(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, tamanho: number, maximo: number) {
  const linhas: string[] = [];
  let linha = "";
  for (const palavra of texto.toUpperCase().split(/\s+/)) {
    const teste = linha ? `${linha} ${palavra}` : palavra;
    if (linha && ctx.measureText(teste).width > maximo) { linhas.push(linha); linha = palavra; } else linha = teste;
  }
  if (linha) linhas.push(linha);
  ctx.font = `900 ${tamanho}px Bungee, Impact, sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.shadowColor = "#00E5FF";
  ctx.shadowBlur = 28;
  ctx.fillStyle = "#00E5FF";
  linhas.slice(0, 3).forEach((item, indice) => ctx.fillText(item, x, y + indice * (tamanho * 1.08)));
  ctx.shadowBlur = 0;
  return linhas.slice(0, 3).length;
}

export async function gerarPngBanner(data: BannerData, marca?: MarcaConfig | null, escala = 1.5) {
  const [escuro, vivo] = CORES[data.tema ?? "roxo"];
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(1600 * escala);
  canvas.height = Math.round(900 * escala);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponível");
  ctx.scale(escala, escala);
  const [fundo, poster, logo] = await Promise.all([carregarImagem(data.imagemFundo), carregarImagem(data.poster), carregarImagem(obterLogoMarca(marca))]);

  const gradiente = ctx.createLinearGradient(0, 0, 1600, 900);
  gradiente.addColorStop(0, escuro); gradiente.addColorStop(0.55, "#020A1A"); gradiente.addColorStop(1, "#010611");
  ctx.fillStyle = gradiente; ctx.fillRect(0, 0, 1600, 900);
  if (fundo) desenharCapa(ctx, fundo, 0, 0, 1600, 900);
  ctx.fillStyle = "rgba(2,10,26,.72)"; ctx.fillRect(0, 0, 1600, 900);
  const luz = ctx.createRadialGradient(780, 420, 20, 780, 420, 650);
  luz.addColorStop(0, `${vivo}66`); luz.addColorStop(1, `${vivo}00`); ctx.fillStyle = luz; ctx.fillRect(0, 0, 1600, 900);

  ctx.shadowColor = "#00B8FF"; ctx.shadowBlur = 22; ctx.strokeStyle = "#0057FF"; ctx.lineWidth = 7; ctx.strokeRect(34, 34, 1532, 832); ctx.shadowBlur = 0;
  ctx.fillStyle = "#00E5FF"; ctx.font = "800 28px Orbitron, sans-serif"; ctx.fillText((data.etiqueta ?? "MAGO SUPREMO").toUpperCase(), 100, 92);
  ctx.fillStyle = "#fff"; ctx.font = "600 22px Rubik, sans-serif"; ctx.fillText("MAGO GERADOR · ARTE NEON", 100, 128);

  const temPoster = Boolean(poster);
  const xTexto = temPoster ? 455 : 120;
  if (poster) { desenharCapa(ctx, poster!, 100, 215, 260, 390); ctx.shadowColor = "#0057FF"; ctx.shadowBlur = 20; ctx.strokeStyle = "#0057FF"; ctx.lineWidth = 4; ctx.strokeRect(100, 215, 260, 390); ctx.shadowBlur = 0; }
  const linhas = textoNeon(ctx, data.titulo, xTexto, 245, data.titulo.length > 24 ? 76 : 94, 1000);
  ctx.fillStyle = "#fff"; ctx.shadowColor = "rgba(255,255,255,.45)"; ctx.shadowBlur = 8; ctx.font = "600 38px Rubik, sans-serif";
  const subtitulo = data.subtitulo.slice(0, 125);
  ctx.fillText(subtitulo, xTexto, 245 + linhas * 103 + 34); ctx.shadowBlur = 0;
  if (data.whatsapp || marca?.whatsapp) { ctx.fillStyle = "#fff"; ctx.font = "700 30px Rubik, sans-serif"; ctx.fillText(`WhatsApp: ${data.whatsapp ?? marca?.whatsapp}`, xTexto, 245 + linhas * 103 + 100); }
  ctx.fillStyle = "#fff"; ctx.font = "800 30px Orbitron, sans-serif"; ctx.fillText(data.etiqueta?.includes("JOGO") || data.etiqueta?.includes("AO VIVO") ? "AO VIVO" : "MAGO SUPREMO", xTexto, 760);

  if (logo) { const w = 180; const h = logo.naturalWidth ? w * logo.naturalHeight / logo.naturalWidth : 75; ctx.drawImage(logo, 1600 - w - 76, 900 - h - 52, w, h); }
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("Falha ao gerar banner")), "image/png", 1));
  return blob;
}

export type BannerDiarioData = {
  variacao: number;
  dataLabel: string;
  titulo: string;
  subtitulo: string;
  chamada: string;
  imagemFundo?: string | null;
};

export async function gerarPngBannerDiario(data: BannerDiarioData, marca?: MarcaConfig | null, escala = 1.5) {
  const canvas = document.createElement("canvas");
  const largura = 1600;
  const altura = 1200;
  canvas.width = Math.round(largura * escala);
  canvas.height = Math.round(altura * escala);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponível");
  ctx.scale(escala, escala);
  const [logo, imagemFundo] = await Promise.all([
    carregarImagem(obterLogoMarca(marca)),
    carregarImagem(data.imagemFundo),
  ]);
  const variacao = data.variacao % 6;

  const fundo = ctx.createLinearGradient(0, 0, largura, altura);
  fundo.addColorStop(0, variacao % 2 ? "#041B3D" : "#020A1A");
  fundo.addColorStop(.5, "#071C38");
  fundo.addColorStop(1, variacao % 3 === 0 ? "#003B73" : "#020A1A");
  ctx.fillStyle = fundo;
  ctx.fillRect(0, 0, largura, altura);
  if (imagemFundo) {
    desenharCapa(ctx, imagemFundo, 0, 0, largura, altura);
    ctx.fillStyle = "rgba(2,10,26,.72)";
    ctx.fillRect(0, 0, largura, altura);
  }
  const brilho = ctx.createRadialGradient(1180, 180, 20, 1180, 180, 600);
  brilho.addColorStop(0, "rgba(0,229,255,.36)");
  brilho.addColorStop(1, "rgba(0,229,255,0)");
  ctx.fillStyle = brilho;
  ctx.fillRect(0, 0, largura, altura);
  ctx.fillStyle = "rgba(0,87,255,.13)";
  for (let indice = 0; indice < 8; indice += 1) {
    ctx.save();
    ctx.translate(1100 + indice * 110, 120 + (indice % 2) * 120);
    ctx.rotate(-.18);
    ctx.fillRect(-170, -16, 360, 32);
    ctx.restore();
  }
  ctx.strokeStyle = "rgba(0,229,255,.55)";
  ctx.lineWidth = 5;
  ctx.shadowColor = "rgba(0,229,255,.6)";
  ctx.shadowBlur = 22;
  ctx.strokeRect(34, 34, largura - 68, altura - 68);
  ctx.shadowBlur = 0;

  if (logo) {
    const logoW = 230;
    const logoH = logo.naturalWidth ? logoW * logo.naturalHeight / logo.naturalWidth : 76;
    ctx.drawImage(logo, largura - logoW - 78, 62, logoW, logoH);
  }
  ctx.fillStyle = "#00E5FF";
  ctx.font = "800 30px Orbitron, sans-serif";
  ctx.fillText("MAGO SUPREMO · DIVULGAÇÃO", 92, 108);
  ctx.fillStyle = "#B0C4DE";
  ctx.font = "600 24px Rubik, sans-serif";
  ctx.fillText(`ARTE DO DIA · ${data.dataLabel}`, 92, 150);

  const painelX = variacao % 2 ? 770 : 720;
  ctx.fillStyle = "rgba(2,10,26,.7)";
  arredondar(ctx, painelX, 206, 720, 770, 34);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.13)";
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.font = "900 76px Orbitron, sans-serif";
  const tituloLinhas = data.titulo.toUpperCase().split("|");
  tituloLinhas.slice(0, 3).forEach((linha, indice) => ctx.fillText(linha.trim(), painelX + 52, 330 + indice * 86));
  ctx.fillStyle = "#B0C4DE";
  ctx.font = "600 30px Rubik, sans-serif";
  const subtituloLinhas = data.subtitulo.match(/.{1,38}(?:\s|$)/g) ?? [data.subtitulo];
  subtituloLinhas.slice(0, 4).forEach((linha, indice) => ctx.fillText(linha.trim(), painelX + 54, 620 + indice * 42));

  const blocos = ["FILMES", "SÉRIES", "FUTEBOL"];
  blocos.forEach((bloco, indice) => {
    const x = painelX + 54 + indice * 205;
    const y = 840;
    ctx.fillStyle = indice === 1 ? "#0057FF" : "#0A2B52";
    arredondar(ctx, x, y, 180, 76, 16);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,229,255,.65)";
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = "800 19px Orbitron, sans-serif";
    textoCentralizado(ctx, bloco, x + 90, y + 38);
  });

  ctx.fillStyle = "#00E5FF";
  ctx.shadowColor = "#00E5FF";
  ctx.shadowBlur = 24;
  arredondar(ctx, painelX + 54, 972, 590, 86, 43);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#001522";
  ctx.font = "900 32px Orbitron, sans-serif";
  textoCentralizado(ctx, data.chamada.toUpperCase(), painelX + 349, 1015);

  ctx.fillStyle = "rgba(2,10,26,.68)";
  arredondar(ctx, 92, 860, 520, 205, 30);
  ctx.fill();
  ctx.fillStyle = "#00E5FF";
  ctx.font = "900 42px Orbitron, sans-serif";
  ctx.fillText("TUDO EM UM SÓ LUGAR", 132, 935);
  ctx.fillStyle = "#fff";
  ctx.font = "600 27px Rubik, sans-serif";
  ctx.fillText("Conteúdo para assistir,", 132, 995);
  ctx.fillText("compartilhar e divulgar.", 132, 1035);
  if (marca?.whatsapp) {
    ctx.fillStyle = "#B0C4DE";
    ctx.font = "700 23px Rubik, sans-serif";
    ctx.fillText(`WhatsApp: ${marca.whatsapp}`, 132, 1082);
  }
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(valor => valor ? resolve(valor) : reject(new Error("Falha ao gerar banner")), "image/png", 1));
  return blob;
}

export function baixarBanner(blob: Blob, titulo: string) {
  baixarBlob(blob, `banner-${titulo.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 50) || "mago"}.png`);
}

export type JogoPainelFutebol = {
  mandante: string;
  visitante: string;
  abreviacaoMandante: string;
  abreviacaoVisitante: string;
  escudoMandante: string | null;
  escudoVisitante: string | null;
  hora: string;
  nomeLiga: string;
  canal: string | null;
};

function arredondar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, raio: number) {
  const r = Math.min(raio, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function textoCentralizado(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number) {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(texto, x, y);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

function desenharEscudoOuSigla(ctx: CanvasRenderingContext2D, imagem: HTMLImageElement | null, sigla: string, x: number, y: number, tamanho: number) {
  ctx.save();
  arredondar(ctx, x, y, tamanho, tamanho, 18);
  ctx.fillStyle = "#F6F9FD";
  ctx.shadowColor = "rgba(0,0,0,.7)";
  ctx.shadowBlur = 18;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.clip();
  if (imagem) {
    const escala = Math.min(tamanho / imagem.naturalWidth, tamanho / imagem.naturalHeight);
    const w = imagem.naturalWidth * escala;
    const h = imagem.naturalHeight * escala;
    ctx.drawImage(imagem, x + (tamanho - w) / 2, y + (tamanho - h) / 2, w, h);
  } else {
    ctx.fillStyle = "#15355C";
    ctx.font = "900 28px Orbitron, sans-serif";
    textoCentralizado(ctx, sigla.slice(0, 3), x + tamanho / 2, y + tamanho / 2);
  }
  ctx.restore();
}

export async function gerarPngBannerFutebol(
  jogos: JogoPainelFutebol[],
  data: string,
  indice: number,
  marca?: MarcaConfig | null,
  escala = 1.5,
) {
  const canvas = document.createElement("canvas");
  const largura = 1080;
  const altura = 1365;
  canvas.width = Math.round(largura * escala);
  canvas.height = Math.round(altura * escala);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponível");
  ctx.scale(escala, escala);

  const fundoSrc = FUNDOS_JOGOS[indice % FUNDOS_JOGOS.length];
  const imagens = await Promise.all([
    carregarImagem(fundoSrc),
    carregarImagem(obterLogoMarca(marca)),
    ...jogos.slice(0, 5).flatMap(jogo => [carregarImagem(jogo.escudoMandante), carregarImagem(jogo.escudoVisitante)]),
  ]);
  const jogador = imagens[0];
  const logo = imagens[1];
  const escudos = imagens.slice(2);

  const gradiente = ctx.createLinearGradient(0, 0, largura, altura);
  gradiente.addColorStop(0, "#11151B");
  gradiente.addColorStop(.58, "#202126");
  gradiente.addColorStop(1, "#05070B");
  ctx.fillStyle = gradiente;
  ctx.fillRect(0, 0, largura, altura);
  if (jogador) desenharCapa(ctx, jogador, 0, 0, 530, altura);
  ctx.fillStyle = "rgba(8,10,14,.5)";
  ctx.fillRect(0, 0, largura, altura);
  const brilho = ctx.createLinearGradient(0, 0, largura, 0);
  brilho.addColorStop(0, "rgba(0,0,0,.02)");
  brilho.addColorStop(.48, "rgba(0,0,0,.38)");
  brilho.addColorStop(1, "rgba(0,0,0,.82)");
  ctx.fillStyle = brilho;
  ctx.fillRect(0, 0, largura, altura);

  ctx.strokeStyle = "rgba(0,229,255,.38)";
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, largura - 48, altura - 48);
  if (logo) {
    const logoW = 150;
    const logoH = logo.naturalWidth ? logoW * logo.naturalHeight / logo.naturalWidth : 52;
    ctx.drawImage(logo, largura - logoW - 52, 42, logoW, logoH);
  }

  const dia = new Date(`${data}T12:00:00`);
  const numeroDia = dia.toLocaleDateString("pt-BR", { day: "2-digit" });
  const semana = dia.toLocaleDateString("pt-BR", { weekday: "long" }).toUpperCase();
  ctx.fillStyle = "#fff";
  arredondar(ctx, 430, 74, 154, 102, 14);
  ctx.fill();
  ctx.fillStyle = "#05070B";
  ctx.font = "900 48px Orbitron, sans-serif";
  textoCentralizado(ctx, numeroDia, 507, 112);
  ctx.font = "900 24px Orbitron, sans-serif";
  textoCentralizado(ctx, data.slice(5, 7), 507, 150);
  ctx.fillStyle = "#F7F7F7";
  ctx.font = "900 45px Orbitron, sans-serif";
  ctx.fillText(semana, 610, 139);

  ctx.fillStyle = "#00E5FF";
  ctx.font = "900 23px Orbitron, sans-serif";
  ctx.fillText("JOGOS DO DIA", 438, 216);
  ctx.fillStyle = "rgba(0,229,255,.78)";
  ctx.fillRect(438, 230, 260, 3);

  const itens = jogos.slice(0, 5);
  const cardX = 408;
  const cardW = 620;
  const cardH = itens.length > 4 ? 184 : 205;
  const gap = 13;
  const cardStart = 252;
  itens.forEach((jogo, item) => {
    const y = cardStart + item * (cardH + gap);
    ctx.fillStyle = "rgba(27,29,34,.95)";
    ctx.shadowColor = "rgba(0,0,0,.65)";
    ctx.shadowBlur = 18;
    arredondar(ctx, cardX, y, cardW, cardH, 22);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,.08)";
    ctx.stroke();

    ctx.fillStyle = "#D9E8F5";
    ctx.font = "700 16px Rubik, sans-serif";
    ctx.fillText(jogo.nomeLiga.toUpperCase().slice(0, 21), cardX + 22, y + 32);
    ctx.fillStyle = "#fff";
    ctx.font = "900 35px Orbitron, sans-serif";
    ctx.fillText(jogo.hora, cardX + 22, y + 75);

    const escudoA = escudos[item * 2] ?? null;
    const escudoB = escudos[item * 2 + 1] ?? null;
    const tamEscudo = cardH > 190 ? 82 : 70;
    const centro = cardX + 365;
    desenharEscudoOuSigla(ctx, escudoA, jogo.abreviacaoMandante, centro - tamEscudo - 42, y + 23, tamEscudo);
    desenharEscudoOuSigla(ctx, escudoB, jogo.abreviacaoVisitante, centro + 42, y + 23, tamEscudo);
    ctx.fillStyle = "#fff";
    ctx.font = "900 20px Rubik, sans-serif";
    textoCentralizado(ctx, "VS", centro, y + 64);
    ctx.font = "900 18px Rubik, sans-serif";
    textoCentralizado(ctx, `${jogo.abreviacaoMandante}  X  ${jogo.abreviacaoVisitante}`, centro, y + cardH - 25);
    ctx.fillStyle = "#B7C9D9";
    ctx.font = "700 17px Rubik, sans-serif";
    ctx.fillText((jogo.canal ?? "CANAL A CONFIRMAR").toUpperCase().slice(0, 17), cardX + 450, y + cardH - 25);
  });

  const rodapeY = altura - 86;
  ctx.fillStyle = "rgba(245,248,252,.94)";
  arredondar(ctx, 75, rodapeY, 930, 42, 18);
  ctx.fill();
  ctx.fillStyle = "#1A2A3C";
  ctx.font = "900 20px Orbitron, sans-serif";
  textoCentralizado(ctx, "TODOS OS JOGOS AO VIVO", largura / 2, rodapeY + 21);
  if (marca?.whatsapp) {
    ctx.fillStyle = "#fff";
    ctx.font = "700 18px Rubik, sans-serif";
    ctx.fillText(`WhatsApp: ${marca.whatsapp}`, 46, altura - 28);
  }
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(valor => valor ? resolve(valor) : reject(new Error("Falha ao gerar banner")), "image/png", 1));
  return blob;
}
