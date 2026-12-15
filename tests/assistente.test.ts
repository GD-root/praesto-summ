/* Ajuda do Céu: a procura acha as coisas certas do app e sugere palavras parecidas. */
import { describe, expect, it } from "vitest";
import { criarProcura } from "../src/assistente";
import { CONFIG_PRAESTO } from "../src/assistente-praesto";

const { procurar, parecidas } = criarProcura(CONFIG_PRAESTO.indice);

describe("Ajuda do Céu no Praesto Sum", () => {
  it("acha objetos, prefácios, bênçãos e orações eucarísticas", () => {
    expect(procurar("O que é a âmbula?")[0].titulo).toMatch(/Âmbula/);
    expect(procurar("Prefácio do Advento").every((a) => /Advento/.test(a.tipo))).toBe(true);
    expect(procurar("bênção para o dia de natal")[0].titulo).toMatch(/Natal/);
    expect(procurar("Oração Eucarística II").slice(0, 2).every((a) => /Eucarística II\b/.test(a.titulo))).toBe(true);
  });
  it("o objeto abre a janela do objeto; o resto abre a tela certa", () => {
    expect(procurar("turíbulo").find((a) => a.acao)?.acao).toBe("glos:turibulo");
    expect(procurar("Prefácio do Advento")[0].href).toBe("#prefacios");
  });
  it("sugere a palavra certa quando há erro de digitação", () => {
    expect(parecidas("sanguinio")).toContain("sanguinho");
  });
  it("todas as perguntas prontas têm resposta", () => {
    for (const c of CONFIG_PRAESTO.chips) expect(CONFIG_PRAESTO.especial!(c, c.toLowerCase()) || procurar(c)[0], c).toBeTruthy();
  });
});
