import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import { converterWebmParaMp4, converterWebmParaMp4Buffer } from "./video";

const executar = promisify(execFile);

describe("conversão de vídeo narrado", () => {
  it("converte um WebM com áudio para MP4 compatível", async () => {
    const pasta = await fs.mkdtemp(path.join(os.tmpdir(), "mago-video-test-"));
    const webm = path.join(pasta, "entrada.webm");
    try {
      await executar("ffmpeg", ["-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i", "color=c=blue:s=320x568:d=1", "-f", "lavfi", "-i", "sine=frequency=440:duration=1", "-c:v", "libvpx-vp9", "-c:a", "libopus", webm]);
      const entrada = (await fs.readFile(webm)).toString("base64");
      const resultado = await converterWebmParaMp4(entrada);
      expect(resultado.startsWith("data:video/mp4;base64,")).toBe(true);
      const mp4 = Buffer.from(resultado.split(",")[1], "base64");
      expect(mp4.subarray(4, 8).toString()).toBe("ftyp");
      expect(mp4.length).toBeGreaterThan(1000);
      const buffer = await converterWebmParaMp4Buffer(entrada);
      expect(buffer.subarray(4, 8).toString()).toBe("ftyp");
    } finally {
      await fs.rm(pasta, { recursive: true, force: true });
    }
  });

  it("aceita data URL base64 e rejeita dados inválidos", async () => {
    await expect(converterWebmParaMp4("data:video/webm;base64,!!!")).rejects.toThrow("Dados do vídeo inválidos");
  });
});
