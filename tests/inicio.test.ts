/* Tela inicial do tema Solene: os três cartões com as mesmas informações de antes. */
import { describe, expect, it, vi } from "vitest";

vi.useFakeTimers({ toFake: ["Date"] });
vi.setSystemTime(new Date(2026, 10, 19, 12, 0, 0));
const { estado } = await import("../src/estado");
const { viewInicio, VERITAS } = await import("../src/telas/inicio");
const { rotuloData } = await import("../src/telas/dia");

describe("tela inicial", () => {
  it("tem os três cartões com os números do dia", () => {
    estado.marcados = {};
    const h = viewInicio();
    expect(h).toContain('href="#objetos"');
    expect(h).toContain('href="#roteiro"');
    expect(h).toContain('href="#corpo"');
    expect(h).toMatch(/0\/14/);
    expect(h).toContain("lembretes do dia");
    expect(h).toMatch(/Prefácio p\. /);
    expect(h).toContain("na procissão");
  });
  it("mantém o versículo e a nota de sempre", () => {
    const h = viewInicio();
    expect(h).toContain("Servi ao Senhor com alegria");
    expect(h).toContain("Confirme sempre com o presidente da celebração");
  });
  it("traz o atalho para o Veritas in Caritate entre a nota e o versículo", () => {
    const h = viewInicio();
    expect(VERITAS).toBe("https://gd-root.github.io/Veritas-in-Caritate/");
    expect(h).toContain('href="' + VERITAS + '" target="_blank" rel="noopener"');
    expect(h).toContain("Dedicou um tempo hoje a conhecer a fé?");
    expect(h).toContain("Abrir o Veritas in Caritate");
    expect(h).toContain('src="veritas.png"');
    const nota = h.indexOf("Confirme sempre com o presidente"), atalho = h.indexOf("Dedicou um tempo"), verso = h.indexOf("Servi ao Senhor com alegria");
    expect(nota).toBeLessThan(atalho);
    expect(atalho).toBeLessThan(verso);
  });
  it("São Carlo Acutis: medalhão e a frase dele antes do versículo", () => {
    const h = viewInicio();
    expect(h).toContain('src="carlo-acutis.png" alt="São Carlo Acutis"');
    expect(h).toContain("Estando diante de Jesus Eucaristia, nos tornamos santos.");
    expect(h.indexOf("Estando diante")).toBeLessThan(h.indexOf("Servi ao Senhor com alegria"));
  });
  it("subtítulo das telas com a data curta", () => {
    estado.calSel = "2026-11-19";
    expect(rotuloData()).toBe("Hoje · qui, 19 nov");
  });
});
