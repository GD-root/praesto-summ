/* Ritual de Bênçãos: dados, busca, roteiro para imprimir e as bênçãos sugeridas pela Ajuda do Céu. */
import { describe, expect, it } from "vitest";
import { BENCAOS, LEITURAS, buscarRitual } from "../src/telas/ritual";
import { csvRoteiro, htmlImpressao, linhasRoteiro, vesperaDe, type PedidoRoteiro } from "../src/roteiro-impresso";
import { CONFIG_PRAESTO } from "../src/assistente-praesto";

const base: PedidoRoteiro = { data: "2026-12-25", vespera: false, bencao: -1, forma: 0, prep: true, missal: true, ministerios: true, adoracao: true, palio: false, avisos: true, info: "", colorido: true };

describe("Ritual de Bênçãos", () => {
  it("tem as 54 bênçãos, cada uma com página e ao menos uma forma", () => {
    expect(BENCAOS.length).toBe(54);
    for (const b of BENCAOS) {
      expect(b.pag, b.nome).toBeGreaterThan(20);
      expect(b.formas.length, b.nome).toBeGreaterThan(0);
      for (const f of b.formas) for (const p of f.partes) expect(p.p).toBeGreaterThanOrEqual(f.p);
    }
  });
  it("as leituras do Apêndice ficam entre as pp. 587 e 708, com referência sem erro de leitura", () => {
    for (const x of Object.values(LEITURAS).flat()) {
      expect(x.p).toBeGreaterThanOrEqual(587);
      expect(x.p).toBeLessThanOrEqual(708);
      expect(x.r, x.r).not.toMatch(/\dl|l\d/);
    }
  });
  it("a busca acha bênçãos e leituras", () => {
    expect(buscarRitual("terço").bencaos.map((b) => b.nome)).toContain("Bênção dos terços");
    expect(buscarRitual("Sl 129").leituras.length).toBeGreaterThan(0);
  });
});

const corpo = { coroinhas: 4, acolitos: 2, ministros: 0, leitores: 1, conc: 0, diacono: 0, cruz: 1, tochas: 1, incenso: 1 };
const ctx = (extra = {}) => ({ avisos: [{ id: "x", data: "2026-12-25", texto: "Caldeirinha para a aspersão" }], corpo: { ...corpo, ...extra }, marcados: { calice: 1 as const, sineta: 1 as const } });

describe("PDF da Missa", () => {
  it("Missa com preparação, Missal, Ministérios, adoração e avisos", () => {
    const { titulo, linhas } = linhasRoteiro(base, ctx());
    expect(titulo).toBe("Natal do Senhor");
    const secoes = new Set(linhas.map((l) => l[0]));
    for (const s of ["Roteiro do Missal", "Preparação do altar · Lembretes do dia", "Ministérios · Procissão de entrada", "Ministérios · Turíbulo e naveta: quando entram", "Ministérios · Adoração ao Santíssimo", "Ministérios · Procissão com o Santíssimo", "Avisos do dia", "Lembrete"]) expect(secoes.has(s), s).toBe(true);
    expect(linhas.find((l) => l[1] === "Cálice")?.[5]).toBe(true);
    expect(linhas.some((l) => l[1] === "Sineta")).toBe(true);
    expect(linhas.some((l) => l[1] === "Chave do sacrário")).toBe(false);
    expect(htmlImpressao({ ...base, info: "Missa do Crisma" }, ctx())).toContain('<div class="info">Missa do Crisma</div>');
    expect(csvRoteiro(base, ctx()).split("\r\n")[1]).toBe('"Seção";"Item";"Página";"Observação"');
  });
  it("só o que foi escolhido; turíbulo só com incenso em Ministérios", () => {
    const { linhas } = linhasRoteiro({ ...base, missal: false, ministerios: false }, ctx({ incenso: 0 }));
    expect(linhas.some((l) => l[0] === "Roteiro do Missal")).toBe(false);
    expect(linhas.some((l) => l[0].startsWith("Ministérios"))).toBe(false);
    expect(linhas.some((l) => l[1].startsWith("Turíbulo"))).toBe(false);
    expect(linhas.some((l) => l[1] === "Cruz processional")).toBe(true);
  });
  it("sábado depois das 15h já é a Missa do domingo; 24/12 à tarde, a vigília do Natal", () => {
    expect(vesperaDe("2026-12-26")).not.toBeNull();
    expect(vesperaDe("2026-12-22")).toBeNull();
    const v = linhasRoteiro({ ...base, data: "2026-12-24", vespera: true }, ctx());
    expect(v.titulo).toBe("Natal do Senhor · Missa vespertina");
    expect(v.linhas.find((l) => l[1].startsWith("Missa do dia"))?.[2]).toBe("126");
  });
  it("bênção do Ritual", () => {
    const { titulo, linhas } = linhasRoteiro({ ...base, bencao: 16 }, ctx());
    expect(titulo).toBe("Bênção de uma nova casa");
    expect(linhas.some((l) => l[0] === "Roteiro da bênção")).toBe(true);
    expect(linhas.some((l) => l[0].startsWith("Ministérios"))).toBe(false);
  });
  it("procissão com os bonequinhos e pálio no PDF", () => {
    const h = htmlImpressao({ ...base, palio: true }, ctx());
    expect(h).toContain("↑ Altar");
    expect(h).toContain('class="palio"');
    expect(h).toContain('<svg class="fo"');
    expect(htmlImpressao({ ...base, ministerios: false }, ctx())).not.toContain("↑ Altar");
  });
});

describe("Ajuda do Céu sugere a bênção certa", () => {
  const pede = (q: string) => CONFIG_PRAESTO.especial!(q, q.toLowerCase());
  it.each([
    ["quero abençoar meu carro", "Bênção de veículos e viagens"],
    ["bênção para minha mãe grávida", "Bênção da mulher antes ou depois do parto"],
    ["benzer a casa nova", "Bênção de uma nova casa"],
    ["bênção do terço", "Bênção dos terços"],
  ])("%s", (q, nome) => {
    const r = pede(q);
    expect(r?.achados?.map((a) => a.titulo)).toContain(nome);
  });
  it("bênção solene continua com o Missal", () => {
    expect(pede("bênção solene")).toBeNull();
  });
  it("roteiro em PDF oferece o dia escolhido e a próxima celebração", () => {
    expect(pede("montar roteiro em pdf")?.achados?.every((a) => a.acao?.startsWith("roteiro:"))).toBe(true);
  });
});

