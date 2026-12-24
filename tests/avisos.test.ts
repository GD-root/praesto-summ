import { describe, it, expect } from "vitest";
import { medidas } from "../src/fotos";
import { avisoFixoHTML, pendentes, situacao, ehFoto, lerFotosCopia, balaoAvisoTexto, icsDoAviso, linkGoogleAgenda, avisoDiaHTML, avisosDoDia, fazerCopia, janelaAvisosHTML, juntar, lerCopia, rotuloAviso, separar, type Aviso } from "../src/avisos";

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
    expect(h).toContain("Avisos paroquiais");
    expect(h).toContain("&lt;incenso&gt;");
    expect(avisoDiaHTML(L, "2026-12-13", "2026-12-07")).toContain("O padre pediu a caldeirinha");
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
    expect(h).toContain("Pendentes de dias anteriores");
    expect(janelaAvisosHTML([], "2026-12-07", "2026-12-07")).toContain("Nenhuma anotação ainda");
    expect(janelaAvisosHTML(L, "2026-12-07", "2026-12-07", L[1])).toContain("Salvar alteração");
  });
  it("calendário: arquivo .ics com alarme na hora escolhida", () => {
    const a: Aviso = { id: "a1", data: "2026-12-13", texto: "Caldeirinha; água benta, aspersório\nfalar com o padre", hora: "18:30" };
    const ics = icsDoAviso(a, "20261207T120000Z");
    expect(ics).toContain("DTSTART:20261213T183000\r\n");
    expect(ics).toContain("DTEND:20261213T190000\r\n");
    expect(ics).toContain("TRIGGER:PT0M");
    expect(ics).toContain("Caldeirinha\\; água benta\\, aspersório\\nfalar com o padre");
    expect(ics.split("\r\n").every((l) => l.length <= 75)).toBe(true);
    expect(icsDoAviso({ ...a, hora: undefined }, "x")).toContain("DTSTART:20261213T080000");
    expect(icsDoAviso({ ...a, hora: "23:50" }, "x")).toContain("DTEND:20261213T235900");
  });
  it("calendário: link do Google Agenda", () => {
    const u = linkGoogleAgenda({ id: "a", data: "2026-12-13", texto: "Caldeirinha", hora: "07:15" });
    expect(u).toContain("action=TEMPLATE");
    expect(u).toContain("dates=20261213T071500/20261213T074500");
    expect(u).toContain("text=Praesto%20Sum%3A%20Caldeirinha");
  });
  it("balão do aviso de hoje", () => {
    expect(balaoAvisoTexto(L, "2026-12-13", null)).toBe("O padre pediu a caldeirinha para a aspersão.");
    expect(balaoAvisoTexto(L, "2026-12-13", "2026-12-13")).toBe("");
    expect(balaoAvisoTexto(L, "2026-12-12", null)).toBe("");
    const dois = L.concat({ id: "z", data: "2026-12-13", texto: "Outro" });
    expect(balaoAvisoTexto(dois, "2026-12-13", "2026-12-12")).toContain("2 avisos para hoje");
  });
  it("cópia guarda a hora do lembrete", () => {
    const c = lerCopia(fazerCopia([{ id: "h", data: "2026-12-13", texto: "t", hora: "19:00" }, { id: "i", data: "2026-12-13", texto: "t", hora: "99:99" } as Aviso], "x"))!;
    expect(c[0].hora).toBe("19:00");
    expect("hora" in c[1]).toBe(false);
  });
  it("fotos: reduz mantendo a proporção", () => {
    expect(medidas(4032, 3024)).toEqual([1280, 960]);
    expect(medidas(3024, 4032)).toEqual([960, 1280]);
    expect(medidas(800, 600)).toEqual([800, 600]);
  });
  it("fotos: miniatura no aviso do dia e na lista, e a escolhida no formulário", () => {
    const F = { a: "data:image/jpeg;base64,AAAA", b: "javascript:alert(1)" };
    expect(ehFoto(F.a)).toBe(true);
    expect(ehFoto(F.b)).toBe(false);
    const dia = avisoDiaHTML(L, "2026-12-13", "2026-12-07", F);
    expect(dia).toContain('class="ad-foto" src="data:image/jpeg;base64,AAAA"');
    expect(dia).toContain('data-ver-foto="a"');
    const j = janelaAvisosHTML(L, "2026-12-07", "2026-12-07", undefined, F);
    expect(j).toContain('class="av-mini"');
    expect(j).not.toContain("javascript:");
    expect(j).toContain("Adicionar foto");
    const ed = janelaAvisosHTML(L, "2026-12-07", "2026-12-07", L[0], F, F.a);
    expect(ed).toContain('class="av-prev"');
    expect(ed).toContain("Trocar foto");
  });
  it("fotos: vão e voltam na cópia de segurança", () => {
    const txt = fazerCopia(L, "2026-12-07", { a: "data:image/jpeg;base64,QUJD", zz: "data:image/jpeg;base64,QUJD" });
    expect(lerFotosCopia(txt)).toEqual({ a: "data:image/jpeg;base64,QUJD" });
    expect(lerFotosCopia(fazerCopia(L, "x"))).toEqual({});
    expect(lerFotosCopia("{")).toEqual({});
  });
  it("concluído: sai dos avisos paroquiais, do balão e vai para Concluídos", () => {
    const X: Aviso[] = L.map((a) => (a.id === "a" ? { ...a, feito: true } : a));
    expect(avisosDoDia(X, "2026-12-13").length).toBe(0);
    expect(avisoDiaHTML(X, "2026-12-13", "2026-12-07")).toBe("");
    expect(balaoAvisoTexto(X, "2026-12-13", null)).toBe("");
    const s = separar(X, "2026-12-07");
    expect(s.proximos.map((a) => a.id)).toEqual(["d"]);
    expect(s.feitos.map((a) => a.id)).toEqual(["a"]);
    const j = janelaAvisosHTML(X, "2026-12-07", "2026-12-07");
    expect(j).toContain("Concluídos (1)");
    expect(j).toContain('data-av-reabrir="a"');
    expect(j).toContain('data-av-concluir="d"');
    expect(j).not.toContain('data-av-cal="a"');
    expect(lerCopia(fazerCopia(X, "x"))!.find((a) => a.id === "a")!.feito).toBe(true);
  });
});

describe("aviso pendente fixado no alto", () => {
  it("ordena do mais urgente: atrasado, hoje, próximos e depois as anotações sem data", () => {
    expect(pendentes(L).map((a) => a.id)).toEqual(["c", "d", "a", "b"]);
    expect(pendentes([{ ...L[0], feito: true }])).toEqual([]);
  });
  it("situação de cada aviso", () => {
    expect(situacao(L[2], "2026-12-07")).toBe("atrasado");
    expect(situacao(L[3], "2026-12-08")).toBe("hoje");
    expect(situacao(L[3], "2026-12-07")).toBe("amanha");
    expect(situacao(L[0], "2026-12-07")).toBe("proximo");
    expect(situacao(L[1], "2026-12-07")).toBe("geral");
  });
  it("mostra o mais urgente e quantos faltam; some quando todos estão concluídos", () => {
    const h = avisoFixoHTML(L, "2026-12-07");
    expect(h).toContain("Missa com batizado.");
    expect(h).toContain("Pendente desde");
    expect(h).toContain("+3");
    expect(h).toContain('data-avisos="1"');
    expect(avisoFixoHTML(L.map((a) => ({ ...a, feito: true })), "2026-12-07")).toBe("");
    expect(avisoFixoHTML([L[3]], "2026-12-08")).toContain("&lt;incenso&gt;");
  });
  it("na janela, o aviso fixado ganha a marcação mais forte", () => {
    const j = janelaAvisosHTML(L, "2026-12-07", "2026-12-07");
    expect(j).toContain('class="av-item fixo forte atrasado"');
    expect(j).toContain("No alto da tela");
    expect(j).toContain('class="av-item forte amanha"');
  });
});
