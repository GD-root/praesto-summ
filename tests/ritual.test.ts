/* Ritual de Bênçãos: dados, busca, roteiro para imprimir e as bênçãos sugeridas pela Ajuda do Céu. */
import { describe, expect, it } from "vitest";
import { BENCAOS, LEITURAS, buscarRitual } from "../src/telas/ritual";
import { csvRoteiro, htmlImpressao, linhasRoteiro, type PedidoRoteiro } from "../src/roteiro-impresso";
import { CONFIG_PRAESTO } from "../src/assistente-praesto";

const base: PedidoRoteiro = { data: "2026-12-25", bencao: -1, forma: 0, turibulo: true, adoracao: true, ambulas: 3, equipe: "Coroinhas", avisos: true, colorido: true, procissao: true, palio: false };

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

describe("Roteiro para imprimir", () => {
  it("Missa com turíbulo, adoração, âmbulas, equipe e avisos", () => {
    const av = [{ id: "x", data: "2026-12-25", texto: "Caldeirinha para a aspersão" }];
    const { titulo, linhas } = linhasRoteiro(base, av);
    expect(titulo).toBe("Natal do Senhor");
    const secoes = new Set(linhas.map((l) => l[0]));
    for (const s of ["Roteiro do Missal", "Turíbulo e naveta: quando entram", "Adoração ao Santíssimo", "Equipe", "Avisos do dia", "Lembrete"]) expect(secoes.has(s), s).toBe(true);
    expect(linhas.some((l) => l[3].includes("3 âmbulas"))).toBe(true);
    expect(linhas.some((l) => /presidente/.test(l[3]) && /saída/.test(l[1]))).toBe(true);
    expect(htmlImpressao(base, av)).toContain("<h1>Natal do Senhor</h1>");
    expect(csvRoteiro(base, av).split("\r\n")[1]).toBe('"Seção";"Item";"Página";"Observação"');
  });
  it("bênção do Ritual, sem turíbulo", () => {
    const { titulo, linhas } = linhasRoteiro({ ...base, bencao: 16, turibulo: false, adoracao: false }, []);
    expect(titulo).toBe("Bênção de uma nova casa");
    expect(linhas.some((l) => l[0] === "Roteiro da bênção")).toBe(true);
    expect(linhas.some((l) => l[0].startsWith("Turíbulo"))).toBe(false);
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

describe("PDF com desenhos e procissão", () => {
  const corpo = { coroinhas: 4, acolitos: 2, ministros: 0, leitores: 1, conc: 0, diacono: 0 };
  it("objetos com desenho, cruz e tochas sempre, turíbulo só se for usar", () => {
    const sem = linhasRoteiro({ ...base, turibulo: false, adoracao: false }, []).linhas;
    expect(sem.some((l) => l[1] === "Cruz processional")).toBe(true);
    expect(sem.some((l) => l[1].startsWith("Turíbulo"))).toBe(false);
    expect(sem.filter((l) => l[4]).length).toBeGreaterThan(15);
  });
  it("procissão de entrada e, com adoração e pálio, a procissão com o Santíssimo", () => {
    const h = htmlImpressao({ ...base, palio: true }, [], corpo);
    expect(h).toContain("Procissão de entrada");
    expect(h).toContain("Procissão com o Santíssimo");
    expect(h).toContain('class="palio"');
    expect(h).toContain('<svg class="fo"');
    expect(htmlImpressao({ ...base, procissao: false }, [], corpo)).not.toContain("↑ Altar");
  });
});
