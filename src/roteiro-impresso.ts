/* Roteiro para imprimir: monta, para um dia e uma configuração (Missa do dia ou uma bênção do Ritual,
   turíbulo e naveta, adoração, âmbulas, equipe, avisos), um roteiro completo e bem explicado.
   Sai como PDF (pela janela de impressão do aparelho: "Salvar como PDF") ou como planilha CSV. */
import { diaLiturgico, type DiaLiturgico } from "./liturgia/dia";
import { dataLonga, deISO } from "./liturgia/datas";
import { passosMissa } from "./telas/dia";
import { OBJ } from "./telas/preparacao";
import { BENCAOS, type Bencao } from "./telas/ritual";
import { avisosDoDia, type Aviso } from "./avisos";
import { esc } from "./util/html";
import { FIG } from "./telas/figuras";
import { procissao, santissimo } from "./telas/ministerios";
import type { Corpo } from "./estado";

export interface PedidoRoteiro {
  /** AAAA-MM-DD */
  data: string;
  /** -1 = Missa do dia; senão, a bênção do Ritual */
  bencao: number;
  forma: number;
  turibulo: boolean;
  adoracao: boolean;
  ambulas: number;
  equipe: string;
  avisos: boolean;
  colorido: boolean;
  /** procissão de entrada (montada em Ministérios), com os bonequinhos */
  procissao: boolean;
  /** pálio (tenda) na procissão com o Santíssimo: em geral só em Corpus Christi */
  palio: boolean;
}

/** Linha do roteiro: seção, item, página (se houver), explicação e, se houver, o desenho do objeto. */
export type Linha = [secao: string, item: string, pagina: string, obs: string, figura?: string];

/** Desenho de cada objeto (mesmos desenhos do "O que é cada objeto"). */
const FIG_DE: Record<string, string> = { paramentos: "casula", chave: "sacrario" };

/** Corpus Christi: o pálio já vem marcado. */
export function ehCorpusChristi(r: DiaLiturgico): boolean {
  return /Corpo e Sangue|Corpus Christi/i.test(r.titulo);
}

/** Festa ou solenidade: o roteiro já sugere turíbulo e naveta. */
export function ehFestivo(r: DiaLiturgico): boolean {
  return /Solenidade|Festa/i.test(r.grau) || /Natal|Páscoa|Pentecostes|Ramos|Ceia|Vigília/i.test(r.titulo);
}

export const MOMENTOS_TURIBULO: [string, string][] = [
  ["Procissão de entrada", "O turiferário vai à frente, com o turíbulo fumegando e a naveta ao lado. Ao chegar, o padre incensa a cruz e o altar."],
  ["Evangelho", "Antes da proclamação, o padre põe incenso; o Evangeliário (ou o Lecionário) é incensado no ambão."],
  ["Oferendas", "Depois de preparar o pão e o vinho, o padre incensa as oferendas, a cruz e o altar; em seguida, o diácono ou o acólito incensa o padre e o povo. Depois, o turiferário retorna ao seu lugar."],
  ["Consagração", "Durante as elevações da hóstia e do cálice, o turiferário incensa de joelhos (três ductos em cada elevação)."],
];

/** Todas as linhas do roteiro, na ordem: base do PDF e do CSV. */
export function linhasRoteiro(p: PedidoRoteiro, todos: Aviso[]): { titulo: string; sub: string; cor: string; linhas: Linha[] } {
  const dt = deISO(p.data), r = diaLiturgico(dt);
  const L: Linha[] = [];
  const b: Bencao | undefined = p.bencao >= 0 ? BENCAOS[p.bencao] : undefined;
  let titulo: string, sub: string;
  if (b) {
    const f = b.formas[Math.min(p.forma, b.formas.length - 1)];
    titulo = b.nome;
    sub = dataLonga(dt) + (b.formas.length > 1 ? " · " + f.nome : "") + " · Ritual de Bênçãos, p. " + f.p + (b.n ? ", n. " + b.n : "");
    L.push(["Antes de começar", "Ritual de Bênçãos marcado", String(f.p), "Leve o livro aberto na página da bênção."]);
    b.preparar.forEach((x) => L.push(["Antes de começar", x, "", "Deixe à mão, perto de quem preside."]));
    if (f.partes.length) f.partes.forEach((s) => {
      let obs = s.d + (s.n ? " (n. " + s.n + ")" : "");
      if (s.t === "Leitura da Palavra" && f.leit.length) obs += " Leituras indicadas: " + f.leit.map((l) => l.r + (l.ap ? " (p. " + l.ap + ")" : "")).join("; ") + ".";
      L.push(["Roteiro da bênção", s.t, String(s.p), obs]);
    });
    else L.push(["Roteiro da bênção", "Seguir o texto do Ritual", String(f.p), "Esta forma segue o texto da página indicada."]);
  } else {
    titulo = r.titulo;
    sub = dataLonga(dt) + " · " + r.grau + " · Cor: " + r.cor[1].toLowerCase() + " · Glória: " + (r.gloria ? "sim" : "não") + " · Creio: " + (r.creio ? "sim" : "não");
    if (r.semMissa) L.push(["Roteiro da Missa", "Neste dia não se celebra a Missa", "", r.avisos.join(" ")]);
    else passosMissa(r).forEach((x) => L.push(["Roteiro do Missal", x[0], String(x[1]), x[2]]));
    r.avisos.forEach((x) => L.push(["Observações do dia", x, "", ""]));
  }
  /* objetos: o padrão de sempre. Cruz processional e tochas vão sempre (lembrete); o incenso, só se for usar */
  OBJ.forEach((g) => {
    if (g.id === "solene" && !p.turibulo && !b) return;
    g.itens.forEach((it) => {
      if (it.id === "turibulo" && !p.turibulo) return;
      let obs = it.uso, nome = it.nome + (it.essencial ? "" : " (se for usar)");
      if (it.id === "ambula") obs = "Quantidade: " + p.ambulas + (p.ambulas > 1 ? " âmbulas" : " âmbula") + ". Confira a quantidade exata de partículas pelo número de fiéis.";
      if (g.id === "sacristia" && !b) obs = "Cor do dia: " + r.cor[1].toLowerCase() + ".";
      if (it.id === "cruzproc" || it.id === "tochas") { nome = it.nome; obs = "Sempre na procissão. " + obs; }
      if (it.id === "turibulo") nome = it.nome;
      const f = FIG_DE[it.id] || it.id;
      L.push(["Objetos litúrgicos · " + g.nome, nome, "", obs, FIG[f] ? f : undefined]);
    });
  });
  if (p.turibulo) {
    MOMENTOS_TURIBULO.forEach(([m, o]) => L.push(["Turíbulo e naveta: quando entram", m, "", o]));
    L.push(["Turíbulo e naveta: quando entram", "Atenção: saída", "", "Confirme sempre com o presidente se a procissão de saída vai com o turíbulo ou não."]);
    L.push(["Turíbulo e naveta: quando entram", "Atenção: carvão", "", "Acenda o carvão com antecedência e deixe incenso suficiente na naveta."]);
  }
  if (p.adoracao) {
    L.push(["Adoração ao Santíssimo", "Confirmar com o presidente", "", "Haverá exposição: combine antes o momento, os cantos e quem conduz."]);
    L.push(["Adoração ao Santíssimo", "Ostensório e luneta", "", "Limpos e prontos na credência ou junto ao sacrário.", "custodia"]);
    L.push(["Adoração ao Santíssimo", "Véu umeral", "", "Para levar o Santíssimo e para a bênção, se houver.", "umeral"]);
    L.push(["Adoração ao Santíssimo", "Turíbulo e naveta", "", "Incensação na exposição e na bênção.", "turibulo"]);
    L.push(["Adoração ao Santíssimo", "Velas no altar", "", "Acesas durante toda a exposição.", "velas"]);
    if (p.palio) L.push(["Adoração ao Santíssimo", "Pálio (tenda) com as quatro varas", "", "Mais 4 pessoas, uma em cada vara. Em geral, só na procissão de Corpus Christi.", "palio"]);
  }
  if (p.equipe.trim()) L.push(["Equipe", p.equipe.trim(), "", ""]);
  if (p.avisos) avisosDoDia(todos, p.data).forEach((a) => L.push(["Avisos do dia", a.texto, "", a.hora ? "às " + a.hora : ""]));
  L.push(["Lembrete", "Confirme sempre com o presidente da celebração", "", "O roteiro é uma ajuda; quem decide é quem preside."]);
  return { titulo, sub, cor: b ? "branco" : r.cor[0], linhas: L };
}

/** Procissão de entrada e, com adoração, a procissão com o Santíssimo: os mesmos bonequinhos da tela Ministérios. */
function procissaoHTML(p: PedidoRoteiro, corpo: Corpo): string {
  const c: Corpo = { coroinhas: 0, acolitos: 0, ministros: 0, leitores: 0, conc: 0, diacono: 0, ...corpo, cruz: 1, tochas: 1, incenso: p.turibulo ? 1 : 0, ador: p.adoracao ? 1 : 0, sIncenso: p.turibulo ? 1 : 0, sTochas: 1, sPalio: p.palio ? 1 : 0 };
  const fila = (l: { n: string; f: string[]; u?: string; palio?: boolean; topo?: string[]; base?: string[] }) =>
    '<div class="fila">' + (l.n ? '<div class="kind">' + esc(l.n) + "</div>" : "") +
    (l.palio ? '<div class="palio"><div class="figs">' + l.topo!.join("") + '</div><div class="figs">' + l.f.join("") + '</div><div class="figs">' + l.base!.join("") + "</div></div>" : '<div class="figs">' + l.f.join("") + "</div>") +
    (l.u ? '<div class="u">' + esc(l.u) + "</div>" : "") + "</div>";
  const e = procissao(c);
  let h = '<section class="proc-sec"><h2>Procissão de entrada</h2><p class="nota">' + e.total + " pessoas, da frente para o fim (equipe montada em Ministérios).</p>" +
    (e.notas.length ? '<p class="nota">' + e.notas.map(esc).join(" ") + "</p>" : "") +
    '<div class="proc"><div class="rumo">↑ Altar (frente da procissão)</div>' + e.linhas.map(fila).join("") + '<div class="rumo">↓ Porta da igreja</div></div></section>';
  if (p.adoracao) {
    const s = santissimo(c);
    h += '<section class="proc-sec"><h2>Procissão com o Santíssimo</h2><p class="nota">' + s.total + (s.total === 1 ? " pessoa" : " pessoas") + " além do sacerdote." + (p.palio ? " Com pálio." : " Sem pálio.") + "</p>" +
      (s.notas.length ? '<p class="nota">' + s.notas.map(esc).join(" ") + "</p>" : "") +
      '<div class="proc"><div class="rumo">↑ Frente da procissão</div>' + s.linhas.map(fila).join("") + '<div class="rumo">↓ Fim da procissão</div></div></section>';
  }
  h += '<div class="leg">' + [["cor", "Coroinha"], ["aco", "Acólito"], ["min", "Ministro da Eucaristia"], ["cer", "Cerimoniário"], ["lei", "Leitor"], ["dia", "Diácono"], ["pad", "Sacerdote"]].map(([t, n]) => '<span class="fg ' + t + '"><i></i>' + n + "</span>").join("") + "</div>";
  return h;
}

const COR_HEX: Record<string, string> = { roxo: "#6d3fa6", verde: "#2f7d4d", vermelho: "#b3261e", branco: "#a8841c", rosa: "#c2507a", preto: "#333333", varia: "#a8841c" };

/** Página pronta para imprimir ou salvar como PDF. */
export function htmlImpressao(p: PedidoRoteiro, todos: Aviso[], corpo: Corpo = {}): string {
  const { titulo, sub, cor, linhas } = linhasRoteiro(p, todos);
  const corDia = diaLiturgico(deISO(p.data)).cor[0];
  const ac = p.colorido ? COR_HEX[cor] || "#8a6a1c" : "#222222";
  const corpoP = corpo;
  let html = "", secao = "", n = 0;
  const comProc = p.procissao && p.bencao < 0;
  let procFeita = false;
  linhas.forEach(([s, it, pag, obs, fg]) => {
    if (s !== secao) {
      html += (secao ? "</ol></section>" : "");
      /* a procissão entra logo depois dos objetos, antes do turíbulo e da adoração */
      if (comProc && !procFeita && secao.startsWith("Objetos") && !s.startsWith("Objetos")) { html += procissaoHTML(p, corpoP); procFeita = true; }
      html += "<section><h2>" + esc(s) + "</h2><ol>";
      secao = s; n = 0;
    }
    n++;
    html += '<li><span class="n">' + n + "</span>" + (fg ? '<svg class="fo" viewBox="0 0 120 120" aria-hidden="true">' + FIG[fg] + "</svg>" : "") + '<span class="tx"><b>' + esc(it) + "</b>" + (obs ? "<small>" + esc(obs) + "</small>" : "") + "</span>" + (pag ? '<span class="pg">pág. ' + esc(pag) + "</span>" : '<span class="ck"></span>') + "</li>";
  });
  html += "</ol></section>";
  if (comProc && !procFeita) html += procissaoHTML(p, corpoP);
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>' + esc(titulo) + " · Praesto Sum</title><style>" +
    "@page{size:A4;margin:14mm}*{box-sizing:border-box}body{margin:0;font:11pt/1.4 Georgia,'Times New Roman',serif;color:#1d1b18;-webkit-print-color-adjust:exact;print-color-adjust:exact}" +
    "header{border-bottom:3px solid " + ac + ";padding-bottom:8px;margin-bottom:10px;text-align:center}" +
    "header .app{font:700 9pt/1 Arial,sans-serif;letter-spacing:.2em;color:" + ac + ";text-transform:uppercase}" +
    "h1{margin:6px 0 4px;font-size:20pt}header p{margin:0;font:10pt Arial,sans-serif;color:#555}" +
    "section{break-inside:auto;margin-top:12px}h2{break-after:avoid-page;page-break-after:avoid;font:700 10pt Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:" + ac + ";margin:0 0 4px;padding-bottom:3px;border-bottom:1px solid #ddd}" +
    "ol{list-style:none;margin:0;padding:0}li{display:flex;gap:10px;align-items:flex-start;padding:6px 0;border-bottom:1px solid #eee;break-inside:avoid}" +
    ".n{flex:none;width:20px;height:20px;border-radius:50%;background:" + (p.colorido ? ac + "22" : "#eee") + ";color:" + ac + ";font:700 9pt/20px Arial,sans-serif;text-align:center}" +
    ".tx{flex:1}.tx b{display:block;font-size:11pt}.tx small{display:block;font:9.5pt/1.35 Arial,sans-serif;color:#555;margin-top:1px}" +
    ".pg{flex:none;font:700 11pt Georgia,serif;color:" + ac + ";white-space:nowrap}.ck{flex:none;width:14px;height:14px;border:1.5px solid #999;border-radius:3px;margin-top:3px}" +
    "footer{margin-top:14px;font:8.5pt Arial,sans-serif;color:#777;text-align:center}" +
    /* desenhos dos objetos */
    ".fo{flex:none;width:42px;height:42px;border:1px solid " + ac + "55;border-radius:10px;background:#fffdf7}" +
    ".fo *{fill:#fffdf7;stroke:#4a3510;stroke-width:1.5;stroke-linejoin:round;stroke-linecap:round}.fo path:not([class]),.fo .guia{fill:none}" +
    ".fo .m{fill:#e2b84c}.fo .h{fill:#fbf3dc}.fo .p{fill:#fffdf7}.fo .c{fill:" + COR_HEX[cor] + "}.fo .k{fill:#9a6a3e}.fo .r{fill:#8e1f2c}.fo .a{fill:#bfe0f2}.fo .v{fill:#7445ad}.fo .e{fill:#3a3f4a}.fo .n{fill:#fff}" +
    ".fo .f{fill:#ffc54a;stroke:#d9861c}.fo .guia{stroke-width:1.1;opacity:.6}.fo text{fill:" + ac + ";stroke:none;font:700 11px Arial,sans-serif}.fo text.mini{font-size:8px}" +
    /* procissão com os bonequinhos */
    ".proc-sec{break-inside:avoid-page}.nota{margin:2px 0 6px;font:9.5pt Arial,sans-serif;color:#555;text-align:center}" +
    ".proc{border:1px solid #ddd;border-radius:12px;padding:8px 10px;font-family:Arial,sans-serif}.rumo{text-align:center;color:#777;font-size:8.5pt;font-weight:700}" +
    ".fila{text-align:center;border-top:1px dashed #ddd;padding:6px 0;break-inside:avoid}.kind{font-size:7.5pt;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:" + ac + ";margin-bottom:4px}" +
    ".fila .u{color:#666;font-size:8.5pt;margin-top:4px;max-width:60ch;margin-left:auto;margin-right:auto}" +
    ".figs{display:flex;flex-wrap:wrap;justify-content:center;gap:6px}" +
    ".fg{display:inline-flex;align-items:center;gap:5px;border:1px solid #ccc;border-radius:99px;padding:3px 9px 3px 4px;font-size:8.5pt;font-weight:600;background:#fff}" +
    ".fg i{flex:none;width:12px;height:12px;border-radius:50%;background:#a8841c}.fg.cor i{background:#c0392b}.fg.aco i{background:linear-gradient(#fff 0 50%,#1b1d22 50% 100%);border:1px solid #777}" +
    ".fg.min i{background:#fff;border:2px solid #c9a227}.fg.cer i{background:#1b1d22;border:3px solid #c9a227}.fg.lei i{background:#a8841c}.fg.dia i,.fg.pad i{background:" + COR_HEX[corDia] + "}" +
    ".fg.pad.pres{border-color:" + ac + ";border-width:2px}.fg.vara i{background:#c9a227;border-radius:2px;width:5px;height:14px}.fg.vago{border-style:dashed;color:#777}.fg.vago i{background:transparent;border:2px dashed #999}" +
    ".palio{display:inline-flex;flex-direction:column;gap:6px;border:2px dashed #c9a227;border-radius:12px;padding:6px}.palio .figs:nth-child(1),.palio .figs:nth-child(3){justify-content:space-between;gap:24px}" +
    ".leg{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin-top:6px}.leg .fg{font-weight:500}" +
    (p.colorido ? "" : "body{filter:grayscale(1)}") +
    "</style></head><body><header><div class=\"app\">Praesto Sum · Roteiro da celebração</div><h1>" + esc(titulo) + "</h1><p>" + esc(sub) + "</p></header>" +
    html + "<footer>Feito no Praesto Sum. Páginas do Missal Romano (3ª edição típica, Brasil) e do Ritual de Bênçãos (edição em português).</footer></body></html>";
}

/** Planilha CSV (separada por ponto e vírgula, abre direto no Excel e no Google Planilhas). */
export function csvRoteiro(p: PedidoRoteiro, todos: Aviso[]): string {
  const { titulo, sub, linhas } = linhasRoteiro(p, todos);
  const c = (s: string) => '"' + String(s).replace(/"/g, '""') + '"';
  const rows = [[titulo, sub, "", ""], ["Seção", "Item", "Página", "Observação"], ...linhas];
  return "\ufeff" + rows.map((r) => r.slice(0, 4).map((x) => c(x ?? "")).join(";")).join("\r\n") + "\r\n";
}

/** Nome do arquivo: roteiro-2026-12-25-natal-do-senhor. */
export function nomeArquivo(p: PedidoRoteiro, todos: Aviso[]): string {
  const t = linhasRoteiro(p, todos).titulo.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  return "roteiro-" + p.data + "-" + t;
}

/** Formulário da janela "Roteiro para imprimir". */
export function formRoteiroHTML(p: PedidoRoteiro): string {
  const r = diaLiturgico(deISO(p.data));
  const ops = '<option value="-1"' + (p.bencao < 0 ? " selected" : "") + ">Missa do dia: " + esc(r.titulo) + "</option>" +
    '<optgroup label="Bênçãos do Ritual">' + BENCAOS.map((b, i) => '<option value="' + i + '"' + (p.bencao === i ? " selected" : "") + ">" + esc(b.nome) + "</option>").join("") + "</optgroup>";
  const b = p.bencao >= 0 ? BENCAOS[p.bencao] : undefined;
  return '<p class="lead">Monte o roteiro de um dia, com tudo explicado, para imprimir, salvar em PDF ou abrir numa planilha.</p>' +
    '<label class="av-rot" for="ri-data">Dia</label><input type="date" id="ri-data" class="ri-campo" value="' + esc(p.data) + '">' +
    '<label class="av-rot" for="ri-cel">Celebração</label><select id="ri-cel" class="ri-campo">' + ops + "</select>" +
    (b && b.formas.length > 1 ? '<label class="av-rot" for="ri-forma">Forma da bênção</label><select id="ri-forma" class="ri-campo">' + b.formas.map((f, i) => '<option value="' + i + '"' + (p.forma === i ? " selected" : "") + ">" + esc(f.nome) + "</option>").join("") + "</select>" : "") +
    '<div class="ri-ops">' +
    '<label><input type="checkbox" id="ri-tur"' + (p.turibulo ? " checked" : "") + "><span>Turíbulo e naveta" + (ehFestivo(r) && p.bencao < 0 ? "<small>Sugerido: " + esc(r.grau.toLowerCase()) + "</small>" : "") + "</span></label>" +
    (p.bencao < 0 ? '<label><input type="checkbox" id="ri-proc"' + (p.procissao ? " checked" : "") + "><span>Procissão de entrada com os bonequinhos<small>Usa a equipe montada em Ministérios</small></span></label>" : "") +
    '<label><input type="checkbox" id="ri-ado"' + (p.adoracao ? " checked" : "") + "><span>Haverá adoração ao Santíssimo</span></label>" +
    (p.adoracao ? '<label class="ri-sub"><input type="checkbox" id="ri-palio"' + (p.palio ? " checked" : "") + "><span>Pálio (tenda)<small>Em geral, só em Corpus Christi</small></span></label>" : "") +
    '<label><input type="checkbox" id="ri-av"' + (p.avisos ? " checked" : "") + "><span>Incluir os avisos do dia</span></label>" +
    '<label class="ri-num">Âmbulas <input type="number" id="ri-amb" min="1" max="12" value="' + p.ambulas + '"></label></div>' +
    '<label class="av-rot" for="ri-eq">Equipe ou grupo (opcional)</label><input type="text" id="ri-eq" class="ri-campo" maxlength="120" placeholder="Ex.: coroinhas do domingo, 10h" value="' + esc(p.equipe) + '">' +
    '<div class="ri-cores" role="group" aria-label="Cores do PDF"><label><input type="radio" name="ri-cor" value="1"' + (p.colorido ? " checked" : "") + "> Colorido</label>" +
    '<label><input type="radio" name="ri-cor" value="0"' + (p.colorido ? "" : " checked") + "> Preto e branco</label></div>" +
    '<div class="av-linha"><button type="button" class="btn" data-ri-csv="1">Baixar CSV</button><button type="button" class="btn pri" data-ri-pdf="1">Gerar PDF</button></div>' +
    '<p class="lead av-dica">No PDF, escolha “Salvar como PDF” na janela de impressão. O CSV abre no Excel ou no Google Planilhas.</p>';
}
