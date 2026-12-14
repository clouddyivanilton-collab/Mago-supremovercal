import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";
import os from "node:os";

// A gravação vertical 1080x1920 pode passar de 32 MiB quando a narração é longa.
// O limite fica abaixo do corpo HTTP máximo, mas acima do tamanho normal do trailer.
const MAX_VIDEO_BYTES = 60 * 1024 * 1024;

function executarFfmpeg(args: string[], cwd: string) {
  return new Promise<void>((resolve, reject) => {
    const processo = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", ...args], { cwd });
    let erro = "";
    processo.stderr.on("data", parte => { erro += String(parte); });
    processo.on("error", reject);
    processo.on("close", codigo => {
      if (codigo === 0) resolve();
      else reject(new Error(erro || "Falha ao converter o vídeo para MP4"));
    });
  });
}

/** Converte o WebM produzido por MediaRecorder para um MP4 compatível com celulares. */
export async function converterWebmParaMp4Buffer(videoBase64: string) {
  const base64 = videoBase64.replace(/^data:[^,]+,/, "").replace(/[\r\n\s]/g, "");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(base64)) throw new Error("Dados do vídeo inválidos");
  const webm = Buffer.from(base64, "base64");
  if (!webm.length || webm.length > MAX_VIDEO_BYTES) {
    throw new Error("O vídeo excede o limite de 60 MB para conversão em MP4");
  }

  const pasta = await fs.mkdtemp(path.join(os.tmpdir(), "mago-mp4-"));
  const entrada = path.join(pasta, "trailer.webm");
  const saida = path.join(pasta, "trailer.mp4");
  try {
    await fs.writeFile(entrada, webm);
    await executarFfmpeg([
      "-y",
      "-i", entrada,
      "-map", "0:v:0",
      "-map", "0:a:0?",
      "-c:v", "libx264",
      "-preset", "veryfast",
      "-crf", "23",
      "-pix_fmt", "yuv420p",
      "-threads", "2",
      "-c:a", "aac",
      "-b:a", "128k",
      "-movflags", "+faststart",
      "-f", "mp4",
      saida,
    ], pasta);
    const mp4 = await fs.readFile(saida);
    if (!mp4.length) throw new Error("O FFmpeg não produziu um arquivo MP4 válido");
    return mp4;
  } finally {
    await fs.rm(pasta, { recursive: true, force: true }).catch(() => undefined);
  }
}

export async function converterWebmParaMp4(videoBase64: string) {
  const mp4 = await converterWebmParaMp4Buffer(videoBase64);
  return `data:video/mp4;base64,${mp4.toString("base64")}`;
}
