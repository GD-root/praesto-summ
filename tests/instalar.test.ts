import { describe, it, expect } from "vitest";
import { PAUSA_FECHOU, balaoHTML, ehIOS, podeMostrar } from "../src/instalar";

describe("balãozinho Instalar o app", () => {
  it("não aparece no app instalado nem durante a pausa", () => {
    expect(podeMostrar(1000, null, false)).toBe(true);
    expect(podeMostrar(1000, null, true)).toBe(false);
    expect(podeMostrar(1000, 1000 + PAUSA_FECHOU, false)).toBe(false);
    expect(podeMostrar(1000 + PAUSA_FECHOU, 1000 + PAUSA_FECHOU, false)).toBe(true);
  });
  it("reconhece iPhone e iPad", () => {
    expect(ehIOS("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", 5)).toBe(true);
    expect(ehIOS("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5)).toBe(true);
    expect(ehIOS("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0)).toBe(false);
    expect(ehIOS("Mozilla/5.0 (Linux; Android 14)", 5)).toBe(false);
  });
  it("Android tem botão Instalar; iPhone ensina o caminho; os dois têm o X", () => {
    const a = balaoHTML("Praesto Sum", "outro"), i = balaoHTML("Praesto Sum", "ios");
    expect(a).toContain("Instale o Praesto Sum");
    expect(a).toContain('class="inst-ok"');
    expect(i).not.toContain('class="inst-ok"');
    expect(i).toContain("Adicionar à Tela de Início");
    expect(a).toContain('class="inst-x" aria-label="Fechar"');
    expect(i).toContain('class="inst-x" aria-label="Fechar"');
  });
});
