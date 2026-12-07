import { describe, it, expect } from "vitest";
import { avisoDiaHTML, avisosDoDia, fazerCopia, janelaAvisosHTML, juntar, lerCopia, rotuloAviso, separar, type Aviso } from "../src/avisos";

const L: Aviso[] = [
  { id: "a", data: "2026-12-13", texto: "O padre pediu a caldeirinha para a aspersão." },
  { id: "b", data: "", texto: "A chave do sacrário fica na gaveta da sacristia." },
  { id: "c", data: "2026-12-01", texto: "Missa com batizado." },
  { id: "d", data: "2026-12-08", texto: "Imaculada: <incenso>" },
];

describe("avisos e anotações", () => {
  it("separa próximos, gerais e os que já passaram", () => {
    const s = separar(L, "2026-12-07");
    expect(s.proximos.map((a) => a.id)).toEqual(["d", "a"]);
    expect(s.gerais.map((a) => a.id)).toEqual(["b"]);
    expect(s.passados.map((a) => a.id)).toEqual(["c"]);
  });
  it("o aviso aparece no dia certo, com o texto protegido", () => {
    expect(avisosDoDia(L, "2026-12-13").length).toBe(1);
    expect(avisoDiaHTML(L, "2026-12-10", "2026-12-07")).toBe("");
    const h = avisoDiaHTML(L, "2026-12-08", "2026-12-08");
    expect(h).toContain("Aviso para hoje");
    expect(h).toContain("&lt;incenso&gt;");
    expect(avisoDiaHTML(L, "2026-12-13", "2026-12-07")).toContain("Aviso para este dia");
  });
  it("rótulos das datas", () => {
    expect(rotuloAviso("", "2026-12-07")).toBe("Anotação geral");
    expect(rotuloAviso("2026-12-07", "2026-12-07")).toBe("Hoje");
    expect(rotuloAviso("2026-12-13", "2026-12-07")).toBe("Domingo, 13 de dezembro");
  });
  it("cópia de segurança: vai e volta sem repetir", () => {
    const c = lerCopia(fazerCopia(L, "2026-12-07"))!;
    expect(c.length).toBe(4);
    expect(juntar(L.slice(0, 2), c).length).toBe(4);
    expect(lerCopia("{}")).toBeNull();
    expect(lerCopia("isso não é json")).toBeNull();
    expect(lerCopia(JSON.stringify({ app: "praesto-sum", avisos: [{ id: "x", data: "13/12", texto: "t" }] }))).toEqual([]);
  });
  it("janela: formulário com a data do dia preparado e a lista", () => {
    const h = janelaAvisosHTML(L, "2026-12-07", "2026-12-13");
    expect(h).toContain('value="2026-12-13"');
    expect(h).toContain("Próximos");
    expect(h).toContain("Anotações gerais");
    expect(h).toContain("Já passaram");
    expect(janelaAvisosHTML([], "2026-12-07", "2026-12-07")).toContain("Nenhuma anotação ainda");
    expect(janelaAvisosHTML(L, "2026-12-07", "2026-12-07", L[1])).toContain("Salvar alteração");
  });
});
