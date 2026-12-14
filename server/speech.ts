import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { ENV } from "./_core/env";

const VOICE = "Fenrir";
const MAX_TRECHO = 500;
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

function baseApi() {
  if (!ENV.forgeApiUrl || !ENV.forgeApiKey) throw new Error("Serviço de voz indisponível");
  return ENV.forgeApiUrl.replace(/\/$/, "");
}

async function respostaJson(url: string, init: RequestInit) {
  const resposta = await fetch(url, {
    ...init,
    headers: { authorization: `Bearer ${ENV.forgeApiKey}`, ...(init.headers ?? {}) },
  });
  const texto = await resposta.text();
  let json: unknown = {};
  try { json = texto ? JSON.parse(texto) : {}; } catch { /* erro textual abaixo */ }
  if (!resposta.ok) throw new Error(`Serviço de voz retornou ${resposta.status}: ${texto.slice(0, 300)}`);
  return json as Record<string, unknown>;
}

async function converterWavParaMp3(wav: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    const processo = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-i", "pipe:0", "-codec:a", "libmp3lame", "-b:a", "128k", "-f", "mp3", "pipe:1"]);
    const partes: Buffer[] = [];
    let erro = "";
    processo.stdout.on("data", parte => partes.push(Buffer.from(parte)));
    processo.stderr.on("data", parte => { erro += String(parte); });
    processo.on("error", reject);
    processo.on("close", codigo => codigo === 0 ? resolve(Buffer.concat(partes)) : reject(new Error(erro || "Falha ao converter áudio")));
    processo.stdin.end(wav);
  });
}

export function dividirTexto(texto: string) {
  const trechos: string[] = [];
  let atual = "";
  for (const token of texto.trim().match(/\S+\s*/g) ?? []) {
    if (Array.from(token).length > MAX_TRECHO) {
      if (atual.trim()) trechos.push(atual.trim());
      atual = "";
      const caracteres = Array.from(token);
      for (let i = 0; i < caracteres.length; i += MAX_TRECHO) trechos.push(caracteres.slice(i, i + MAX_TRECHO).join("").trim());
      continue;
    }
    if (Array.from(atual + token).length > MAX_TRECHO) {
      if (atual.trim()) trechos.push(atual.trim());
      atual = token;
    } else atual += token;
  }
  if (atual.trim()) trechos.push(atual.trim());
  return trechos.filter(Boolean);
}

async function gerarTrechoWav(texto: string) {
  const api = baseApi();
  const corpo = {
    text: texto,
    voice: VOICE,
    language: "pt-BR",
    style: "cinematic, emotional, intense trailer voice-over",
  };
  const task = await respostaJson(`${api}/v1/audio/speech/tasks`, {
    method: "POST",
    headers: { "content-type": "application/json", "Idempotency-Key": `mago-${randomUUID()}` },
    body: JSON.stringify(corpo),
  });
  const id = String(task.id ?? "");
  if (!id) throw new Error("Serviço de voz não retornou uma tarefa");

  let audioPath = "";
  for (let tentativa = 0; tentativa < 45; tentativa += 1) {
    await sleep(tentativa === 0 ? 350 : 900);
    const status = await respostaJson(`${api}/v1/audio/speech/tasks/${encodeURIComponent(id)}`, { method: "GET" });
    const estado = String(status.status ?? "");
    if (estado === "succeeded") {
      audioPath = String(status.audio_path ?? "");
      break;
    }
    if (estado === "failed" || estado === "unknown") throw new Error("Não foi possível gerar a narração agora");
  }
  if (!audioPath) throw new Error("A narração demorou mais que o esperado");

  const audioUrl = new URL(audioPath, `${api}/`).toString();
  const audioResponse = await fetch(audioUrl, { headers: { authorization: `Bearer ${ENV.forgeApiKey}` } });
  if (!audioResponse.ok) throw new Error("Não foi possível baixar a narração gerada");
  const wav = Buffer.from(await audioResponse.arrayBuffer());
  return { wav, texto: corpo.text };
}

async function concatenarWavsParaMp3(wavs: Buffer[]) {
  if (wavs.length === 1) return converterWavParaMp3(wavs[0]);
  const pasta = await fs.mkdtemp(path.join(os.tmpdir(), "mago-speech-"));
  const arquivos: string[] = [];
  try {
    for (let i = 0; i < wavs.length; i += 1) {
      const arquivo = path.join(pasta, `trecho-${i}.wav`);
      await fs.writeFile(arquivo, wavs[i]);
      arquivos.push(arquivo);
    }
    return await new Promise<Buffer>((resolve, reject) => {
      const entradas = arquivos.flatMap(arquivo => ["-i", arquivo]);
      const referencias = arquivos.map((_, i) => `[${i}:a]`).join("");
      const processo = spawn("ffmpeg", [
        "-hide_banner", "-loglevel", "error", ...entradas,
        "-filter_complex", `${referencias}concat=n=${arquivos.length}:v=0:a=1[out]`,
        "-map", "[out]", "-codec:a", "libmp3lame", "-b:a", "128k", "-f", "mp3", "pipe:1",
      ]);
      const partes: Buffer[] = [];
      let erro = "";
      processo.stdout.on("data", parte => partes.push(Buffer.from(parte)));
      processo.stderr.on("data", parte => { erro += String(parte); });
      processo.on("error", reject);
      processo.on("close", codigo => codigo === 0 ? resolve(Buffer.concat(partes)) : reject(new Error(erro || "Falha ao unir os trechos da narração")));
    });
  } finally {
    await fs.rm(pasta, { recursive: true, force: true }).catch(() => undefined);
  }
}

export async function gerarNarracao(texto: string) {
  const textoCompleto = texto.trim().slice(0, 5000);
  const trechos = dividirTexto(textoCompleto);
  if (!trechos.length) throw new Error("Texto de narração vazio");
  const resultados = [];
  for (const trecho of trechos) resultados.push(await gerarTrechoWav(trecho));
  const mp3 = await concatenarWavsParaMp3(resultados.map(item => item.wav));
  return {
    mime: "audio/mpeg",
    audioDataUrl: `data:audio/mpeg;base64,${mp3.toString("base64")}`,
    texto: resultados.map(item => item.texto).join(" "),
  };
}
