import { describe, expect, it } from "vitest";
import { traduzirGeneroPt } from "./localizacao";

describe("localização pt-BR", () => {
  it("traduz gêneros de catálogo para português brasileiro", () => {
    expect(traduzirGeneroPt("Action")).toBe("Ação");
    expect(traduzirGeneroPt("science fiction")).toBe("Ficção científica");
    expect(traduzirGeneroPt("Drama")).toBe("Drama");
  });

  it("preserva gêneros que já estão em português ou não têm mapeamento", () => {
    expect(traduzirGeneroPt("Comédia")).toBe("Comédia");
    expect(traduzirGeneroPt("Documentário experimental")).toBe("Documentário experimental");
  });
});
