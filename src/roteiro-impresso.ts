/* PDF da Missa: imprime, para um dia, o roteiro do Missal, a preparação do altar e os Ministérios
   com a procissão, tudo explicado, a partir do que a equipe organizou no app. Também serve a uma
   bênção do Ritual. Sai como PDF (janela de impressão: "Salvar como PDF") ou como planilha CSV. */
import { diaLiturgico, type DiaLiturgico } from "./liturgia/dia";
import { dataLonga, deISO, mais } from "./liturgia/datas";
import { passosMissa } from "./telas/dia";
import { OBJ, lembretes } from "./telas/preparacao";
import { BENCAOS, type Bencao } from "./telas/ritual";
import { avisosDoDia, type Aviso } from "./avisos";
import { esc } from "./util/html";
import { FIG } from "./telas/figuras";
import { procissao, santissimo } from "./telas/ministerios";
import type { Corpo } from "./estado";

export interface PedidoRoteiro {
  /** AAAA-MM-DD */
  data: string;
  /** Missa vespertina (depois das 15h): já é a do domingo ou da solenidade do dia seguinte */
  vespera: boolean;
  /** o que a pessoa escolheu: a Missa (com bênção opcional) ou só uma bênção; "" = ainda nada */
  modo: "" | "missa" | "bencao";
  /** Santa Missa do dia no PDF */
  missa: boolean;
  /** -1 = sem bênção; senão, a bênção do Ritual (sozinha ou junto com a Missa) */
  bencao: number;
  forma: number;
  /** partes da Missa que entram no PDF */
  prep: boolean;
  missal: boolean;
  ministerios: boolean;
  adoracao: boolean;
  /** pálio (tenda) na procissão com o Santíssimo: em geral só em Corpus Christi */
  palio: boolean;
  avisos: boolean;
  /** informação relevante, no alto do PDF (ex.: "Missa do Crisma (cerimoniário: João)") */
  info: string;
  colorido: boolean;
}

/** O que a equipe organizou no app e o PDF aproveita. */
export interface Contexto { avisos: Aviso[]; corpo: Corpo; marcados: Record<string, 1> }

/** Linha: seção, item, página, explicação, desenho e se já está marcado como pronto. */
export type Linha = [secao: string, item: string, pagina: string, obs: string, figura?: string, feito?: boolean];

const FIG_DE: Record<string, string> = { paramentos: "casula", chave: "sacrario" };
/** Nomes curtos dos grupos da Preparação, no PDF. */
const NOME_GRUPO: Record<string, string> = { altar: "Altar e ambão", procissao: "Procissão e incenso", solene: "Missa solene (se for usar)" };
export const SEC_PROC = "Ministérios · Procissão de entrada", SEC_SANT = "Ministérios · Procissão com o Santíssimo";

/** Corpus Christi: o pálio já vem marcado. */
export function ehCorpusChristi(r: DiaLiturgico): boolean {
  return /Corpo e Sangue|Corpus Christi/i.test(r.titulo);
}

/** Sábado: a tarde já pode ter a Missa do domingo. */
export function vesperaDe(iso: string): DiaLiturgico | null {
  /* só no sábado: depois das 15h já se celebra a Missa do domingo */
  const am = mais(deISO(iso), 1);
  return am.getUTCDay() === 0 ? diaLiturgico(am) : null;
}

export const MOMENTOS_TURIBULO: [string, string][] = [
  ["Procissão de entrada", "O turiferário vai à frente, com o turíbulo fumegando e a naveta ao lado. Ao chegar, o padre incensa a cruz e o altar."],
  ["Evangelho", "Antes da proclamação, o padre põe incenso; o Evangeliário (ou o Lecionário) é incensado no ambão."],
  ["Oferendas", "Depois de preparar o pão e o vinho, o padre incensa as oferendas, a cruz e o altar; em seguida, o diácono ou o acólito incensa o padre e o povo. Depois, o turiferário retorna ao seu lugar."],
  ["Consagração", "Durante as elevações da hóstia e do cálice, o turiferário incensa de joelhos (três ductos em cada elevação)."],
];

const rotulos = (figs: string[]) => figs.map((f) => (f.match(/<\/i>([^<]*)<\/span>/) || ["", ""])[1]).join(", ");

/** Equipe com as escolhas deste PDF (adoração e pálio). */
function corpoDoPedido(p: PedidoRoteiro, ctx: Contexto): Corpo {
  return { coroinhas: 0, acolitos: 0, ministros: 0, leitores: 0, conc: 0, diacono: 0, ...ctx.corpo, ador: p.adoracao ? 1 : 0, sPalio: p.palio ? 1 : 0 };
}

/** Todas as linhas, na ordem: base do PDF e do CSV. */
export function linhasRoteiro(p: PedidoRoteiro, ctx: Contexto): { titulo: string; sub: string; cor: string; corDia: string; linhas: Linha[] } {
  const dt0 = deISO(p.data), L: Linha[] = [];
  const b: Bencao | undefined = p.bencao >= 0 ? BENCAOS[p.bencao] : undefined;
  const am = p.vespera && p.missa ? vesperaDe(p.data) : null;
  const dt = am ? mais(dt0, 1) : dt0;
  let r = diaLiturgico(dt);
  let titulo = "", sub = "";
  const incenso = !!ctx.corpo.incenso || !!ctx.marcados.turibulo;
  /* a bênção entra depois da Missa (quando as duas vão juntas) ou sozinha */
  /* a bênção vem numa seção só: o Ritual marcado, os passos, a fórmula e as leituras, cada um no seu item */
  const bencaoLinhas = () => {
    if (!b) return;
    const f = b.formas[Math.min(p.forma, b.formas.length - 1)];
    const sec = p.missa ? b.nome : "Roteiro da bênção";
    L.push([sec, "Ritual de Bênçãos marcado", String(f.p), "Leve o livro aberto na página da bênção" + (b.formas.length > 1 ? " (" + f.nome.toLowerCase() + ")" : "") + "."]);
    /* sozinha, a bênção diz o que separar; com a Missa, isso já está na preparação do altar */
    if (!p.missa) b.preparar.forEach((x) => L.push([sec, x, "", "Deixe à mão, perto de quem preside.", /aspers/i.test(x) ? "caldeirinha" : /turíbulo/i.test(x) ? "turibulo" : undefined]));
    const leituras = () => f.leit.forEach((l) => L.push([sec, "Leitura: " + l.r, l.ap ? String(l.ap) : "", (l.t ? "“" + l.t + "”. " : "") + (l.ap ? "Texto no Apêndice do Ritual." : "Texto no Lecionário ou na Bíblia.")]));
    if (f.partes.length) f.partes.forEach((x) => {
      const nome = x.t === "Oração de bênção" ? "Fórmula da bênção" : x.t;
      L.push([sec, nome, String(x.p), x.d + (x.n ? " (n. " + x.n + ")" : "")]);
      if (x.t === "Leitura da Palavra") leituras();
    });
    else {
      L.push([sec, p.missa ? "Momento da bênção na Missa" : "Seguir o texto do Ritual", String(f.p), p.missa ? "A bênção entra no momento que o Ritual indica nesta página (em geral, depois da homilia ou antes da bênção final)." : "Esta forma segue o texto da página indicada."]);
      L.push([sec, "Fórmula da bênção", String(f.p), "A oração de bênção está nesta mesma parte do Ritual."]);
      if (f.leit.length) leituras();
      else {
        /* dentro da Missa, as leituras podem ser as do dia ou as que o Ritual indica para esta bênção */
        const base = b.formas.find((x) => x.leit.length);
        if (base) base.leit.forEach((l) => L.push([sec, "Leitura (opção): " + l.r, l.ap ? String(l.ap) : "", (l.t ? "“" + l.t + "”. " : "") + "Indicada pelo Ritual para esta bênção. Na Missa, quem decide as leituras é o presidente."]));
      }
    }
  };
  if (!p.missa && b) {
    const f = b.formas[Math.min(p.forma, b.formas.length - 1)];
    titulo = b.nome;
    sub = dataLonga(dt0) + (b.formas.length > 1 ? " · " + f.nome : "") + " · Ritual de Bênçãos, p. " + f.p + (b.n ? ", n. " + b.n : "");
    bencaoLinhas();
  } else if (p.missa) {
    /* Missa vespertina: usa o formulário da vigília, quando o Missal tem um próprio */
    const vig = am ? +((r.tempo.obs || "").match(/vigília p\. (\d+)/) || [])[1] || 0 : 0;
    if (vig) r = { ...r, pagina: vig };
    titulo = r.titulo + (am ? " · Missa vespertina" : "") + (b ? " + " + b.nome : "");
    sub = dataLonga(dt0) + (am ? ", depois das 15h" : "") + " · " + r.grau + " · Cor: " + r.cor[1].toLowerCase() + " · Glória: " + (r.gloria ? "sim" : "não") + " · Creio: " + (r.creio ? "sim" : "não");
    if (p.missal) {
      if (r.semMissa) L.push(["Roteiro do Missal", "Neste dia não se celebra a Missa", "", r.avisos.join(" ")]);
      else passosMissa(r).forEach((x) => L.push(["Roteiro do Missal", x[0], String(x[1]), x[2]]));
      if (am) L.push(["Observações do dia", "Missa vespertina", "", "Depois das 15h já se celebra a Missa " + (vig ? "da vigília, p. " + vig : "do domingo") + "."]);
      r.avisos.forEach((x) => L.push(["Observações do dia", x, "", ""]));
    }
    if (p.prep) {
      /* a cor já está no alto; "combinar cruz, tochas e incenso" vai para o fim, com o presidente */
      lembretes(r, dt).filter((x) => !/^Cor do dia|^Combine com o celebrante/.test(x)).forEach((x) => L.push(["Preparação do altar · Lembretes do dia", x, "", ""]));
      /* essenciais sempre; cruz e tochas sempre (lembrete); os demais, só se foram marcados na Preparação */
      OBJ.forEach((g) => g.itens.forEach((it) => {
        const sempre = it.essencial || it.id === "cruzproc" || it.id === "tochas" || it.id === "turibulo";
        if (!sempre && !ctx.marcados[it.id]) return;
        let obs = it.uso, nome = it.nome;
        if (g.id === "sacristia") obs = "Cor " + r.cor[1].toLowerCase() + ". Sempre oriente o presidente sobre a cor do dia: às vezes o padre já sabe, mas o cerimoniário precisa saber.";
        if (it.id === "cruzproc" || it.id === "tochas") obs = "Obrigatório na procissão. " + obs;
        if (it.id === "turibulo") { nome = "Turíbulo e naveta (opcional)"; obs = (incenso ? "Previsto em Ministérios. " : "") + "Confirme com o presidente se haverá incenso. Se houver, acenda o carvão com antecedência."; }
        const f = FIG_DE[it.id] || it.id;
        L.push(["Preparação do altar · " + (NOME_GRUPO[g.id] || g.nome), nome, "", obs, FIG[f] ? f : undefined, !!ctx.marcados[it.id]]);
      }));
    }
    if (p.ministerios) {
      const c = corpoDoPedido(p, ctx), e = procissao(c);
      e.linhas.forEach((l) => L.push([SEC_PROC, l.n || "", "", rotulos(l.f) + (l.u ? ". " + l.u : "")]));
      e.notas.forEach((x) => L.push([SEC_PROC, "Atenção", "", x]));
      if (incenso) {
        MOMENTOS_TURIBULO.forEach(([m, o]) => L.push(["Ministérios · Turíbulo e naveta: quando entram", m, "", o]));
        L.push(["Ministérios · Turíbulo e naveta: quando entram", "Atenção: saída", "", "Confirme sempre com o presidente se a procissão de saída vai com o turíbulo ou não."]);
      }
      if (p.adoracao) {
        L.push(["Ministérios · Adoração ao Santíssimo", "Confirmar com o presidente", "", "Haverá exposição: combine antes o momento, os cantos e quem conduz."]);
        L.push(["Ministérios · Adoração ao Santíssimo", "Ostensório e luneta", "", "Limpos e prontos na credência ou junto ao sacrário.", "custodia"]);
        L.push(["Ministérios · Adoração ao Santíssimo", "Véu umeral", "", "Para levar o Santíssimo e para a bênção, se houver.", "umeral"]);
        L.push(["Ministérios · Adoração ao Santíssimo", "Velas no altar", "", "Acesas durante toda a exposição.", "velas"]);
        if (p.palio) L.push(["Ministérios · Adoração ao Santíssimo", "Pálio (tenda) com as quatro varas", "", "Mais 4 pessoas, uma em cada vara. Em geral, só na procissão de Corpus Christi.", "palio"]);
        const s2 = santissimo(c);
        s2.linhas.forEach((l) => L.push([SEC_SANT, l.n || "", "", rotulos(l.palio ? [...l.topo!, ...l.f] : l.f) + (l.u ? ". " + l.u : "")]));
      }
    }
  }
  if (p.missa) bencaoLinhas();
  if (p.avisos) avisosDoDia(ctx.avisos, p.data).forEach((a) => L.push(["Avisos do dia", a.texto, "", a.hora ? "às " + a.hora : ""]));
  if (p.missa) L.push(["Lembrete", "Combine com o presidente", "", "Se haverá cruz, tochas e incenso, e a cor dos paramentos."]);
  L.push(["Lembrete", "Confirme sempre com o presidente da celebração", "", "O roteiro é uma ajuda; quem decide é quem preside."]);
  return { titulo, sub, cor: p.missa ? r.cor[0] : "branco", corDia: r.cor[0], linhas: L };
}

/** Desenho da procissão, com os mesmos bonequinhos da tela Ministérios. */
function procHTML(p: PedidoRoteiro, ctx: Contexto, qual: "entrada" | "santissimo"): string {
  const c = corpoDoPedido(p, ctx);
  const fila = (l: { n: string; f: string[]; u?: string; palio?: boolean; topo?: string[]; base?: string[] }) =>
    '<div class="fila">' + (l.n ? '<div class="kind">' + esc(l.n) + "</div>" : "") +
    (l.palio ? '<div class="palio"><div class="figs">' + l.topo!.join("") + '</div><div class="figs">' + l.f.join("") + '</div><div class="figs">' + l.base!.join("") + "</div></div>" : '<div class="figs">' + l.f.join("") + "</div>") +
    (l.u ? '<div class="u">' + esc(l.u) + "</div>" : "") + "</div>";
  if (qual === "entrada") {
    const e = procissao(c);
    return '<section class="proc-sec"><h2>' + SEC_PROC + '</h2><p class="nota">' + e.total + " pessoas, da frente para o fim, como está em Ministérios.</p>" +
      (e.notas.length ? '<p class="nota">' + e.notas.map(esc).join(" ") + "</p>" : "") +
      '<div class="proc"><div class="rumo">↑ Altar (frente da procissão)</div>' + e.linhas.map(fila).join("") + '<div class="rumo">↓ Porta da igreja</div></div>' +
      '<div class="leg">' + [["cor", "Coroinha"], ["aco", "Acólito"], ["min", "Ministro da Eucaristia"], ["cer", "Cerimoniário"], ["lei", "Leitor"], ["dia", "Diácono"], ["pad", "Sacerdote"]].map(([t, n]) => '<span class="fg ' + t + '"><i></i>' + n + "</span>").join("") + "</div></section>";
  }
  const s = santissimo(c);
  return '<section class="proc-sec"><h2>' + SEC_SANT + '</h2><p class="nota">' + s.total + (s.total === 1 ? " pessoa" : " pessoas") + " além do sacerdote." + (p.palio ? " Com pálio." : " Sem pálio.") + "</p>" +
    (s.notas.length ? '<p class="nota">' + s.notas.map(esc).join(" ") + "</p>" : "") +
    '<div class="proc"><div class="rumo">↑ Frente da procissão</div>' + s.linhas.map(fila).join("") + '<div class="rumo">↓ Fim da procissão</div></div></section>';
}

const COR_HEX: Record<string, string> = { roxo: "#6d3fa6", verde: "#2f7d4d", vermelho: "#b3261e", branco: "#a8841c", rosa: "#c2507a", preto: "#333333", varia: "#a8841c" };

/** Página pronta para imprimir ou salvar como PDF. Pintada na cor litúrgica do dia (no branco das festas, dourado). */
export function htmlImpressao(p: PedidoRoteiro, ctx: Contexto): string {
  const { titulo, sub, cor, corDia, linhas } = linhasRoteiro(p, ctx);
  const ac = p.colorido ? COR_HEX[cor] || "#8a6a1c" : "#222222";
  let html = "", secao = "", n = 0;
  linhas.forEach(([s, it, pag, obs, fg, feito]) => {
    if (s !== secao) {
      html += secao && secao !== SEC_PROC && secao !== SEC_SANT ? "</ol></section>" : "";
      secao = s; n = 0;
      if (s === SEC_PROC) { html += procHTML(p, ctx, "entrada"); return; }
      if (s === SEC_SANT) { html += procHTML(p, ctx, "santissimo"); return; }
      html += "<section><h2>" + esc(s) + "</h2><ol>";
    }
    if (s === SEC_PROC || s === SEC_SANT) return;
    n++;
    html += '<li><span class="n">' + n + "</span>" + (fg ? '<svg class="fo" viewBox="0 0 120 120" aria-hidden="true">' + FIG[fg] + "</svg>" : "") + '<span class="tx"><b>' + esc(it) + "</b>" + (obs ? "<small>" + esc(obs) + "</small>" : "") + "</span>" + (pag ? '<span class="pg">pág. ' + esc(pag) + "</span>" : '<span class="ck' + (feito ? " ok" : "") + '">' + (feito ? "✓" : "") + "</span>") + "</li>";
  });
  if (secao !== SEC_PROC && secao !== SEC_SANT) html += "</ol></section>";
  const info = p.info.trim() ? '<div class="info">' + esc(p.info.trim()) + "</div>" : "";
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>' + esc(titulo) + " · Praesto Sum</title><style>" +
    "@page{size:A4;margin:14mm}*{box-sizing:border-box}body{margin:0;font:11pt/1.4 Georgia,'Times New Roman',serif;color:#1d1b18;-webkit-print-color-adjust:exact;print-color-adjust:exact}" +
    "header{border-bottom:3px solid " + ac + ";padding:10px 12px 8px;margin-bottom:10px;text-align:center;border-radius:10px 10px 0 0;background:" + (p.colorido ? ac + "14" : "transparent") + "}" +
    "header .app{font:700 9pt/1 Arial,sans-serif;letter-spacing:.2em;color:" + ac + ";text-transform:uppercase}" +
    "h1{margin:6px 0 4px;font-size:20pt}header p{margin:0;font:10pt Arial,sans-serif;color:#555}" +
    "section{break-inside:auto;margin-top:12px}h2{text-align:center;break-after:avoid-page;page-break-after:avoid;font:700 10pt Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:" + ac + ";margin:0 0 4px;padding-bottom:3px;border-bottom:1px solid #ddd}" +
    "ol{list-style:none;margin:0;padding:0}li{display:flex;gap:10px;align-items:flex-start;padding:6px 0;border-bottom:1px solid #eee;break-inside:avoid}" +
    ".n{flex:none;width:20px;height:20px;border-radius:50%;background:" + (p.colorido ? ac + "22" : "#eee") + ";color:" + ac + ";font:700 9pt/20px Arial,sans-serif;text-align:center}" +
    ".tx{flex:1;text-align:center}.tx b{display:block;font-size:11pt}.tx small{display:block;font:9.5pt/1.35 Arial,sans-serif;color:#555;margin-top:1px}" +
    ".pg{flex:none;font:700 11pt Georgia,serif;color:" + ac + ";white-space:nowrap}.ck{flex:none;width:14px;height:14px;border:1.5px solid #999;border-radius:3px;margin-top:3px;font:700 10px/12px Arial,sans-serif;text-align:center;color:#fff}.ck.ok{background:" + ac + ";border-color:" + ac + "}" +
    ".info{margin:8px auto 0;max-width:80%;padding:6px 12px;border-radius:8px;background:" + ac + "18;border:1px solid " + ac + "55;font:700 10.5pt Arial,sans-serif;color:#1d1b18}" +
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
    "</style></head><body><header><div class=\"app\">Praesto Sum · PDF da Missa</div><h1>" + esc(titulo) + "</h1><p>" + esc(sub) + "</p>" + info + "</header>" +
    html + "<footer>Feito no Praesto Sum. Páginas do Missal Romano (3ª edição típica, Brasil) e do Ritual de Bênçãos (edição em português).</footer></body></html>";
}

/** Planilha CSV (separada por ponto e vírgula, abre direto no Excel e no Google Planilhas). */
export function csvRoteiro(p: PedidoRoteiro, ctx: Contexto): string {
  const { titulo, sub, linhas } = linhasRoteiro(p, ctx);
  const c = (s: string) => '"' + String(s).replace(/"/g, '""') + '"';
  const rows: string[][] = [[titulo, sub, "", ""]];
  if (p.info.trim()) rows.push(["Informação relevante", p.info.trim(), "", ""]);
  rows.push(["Seção", "Item", "Página", "Observação"]);
  linhas.forEach((l) => rows.push([l[0], l[1] + (l[5] ? " (pronto)" : ""), l[2], l[3]]));
  return "\ufeff" + rows.map((r) => r.map(c).join(";")).join("\r\n") + "\r\n";
}

/** Nome do arquivo: missa-2026-12-25-natal-do-senhor. */
export function nomeArquivo(p: PedidoRoteiro, ctx: Contexto): string {
  const t = linhasRoteiro(p, ctx).titulo.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  return (p.missa ? "missa-" : "bencao-") + p.data + "-" + t;
}

const chk = (id: string, on: boolean, txt: string, sub = "", cls = "") =>
  '<label' + (cls ? ' class="' + cls + '"' : "") + '><input type="checkbox" id="' + id + '"' + (on ? " checked" : "") + "><span>" + txt + (sub ? "<small>" + sub + "</small>" : "") + "</span></label>";

/** Formulário da janela "PDF da Missa". */
export function formRoteiroHTML(p: PedidoRoteiro, ctx: Contexto): string {
  const r = diaLiturgico(deISO(p.data)), am = vesperaDe(p.data);
  const b = p.bencao >= 0 ? BENCAOS[p.bencao] : undefined;
  /* bênçãos pelo nome curto, em ordem alfabética, para achar mais fácil */
  const lista = BENCAOS.map((x, i) => [x.curto, i] as [string, number]).sort((a, c) => a[0].localeCompare(c[0], "pt-BR"));
  const opsBencao = (vazio: string) => '<option value="-1"' + (p.bencao < 0 ? " selected" : "") + ">" + vazio + "</option>" + lista.map(([n, k]) => '<option value="' + k + '"' + (p.bencao === k ? " selected" : "") + ">" + esc(n) + "</option>").join("");
  const modo = (v: string, t: string, sub: string) => '<label><input type="radio" name="ri-modo" value="' + v + '"' + (p.modo === v ? " checked" : "") + "><span>" + t + "<small>" + sub + "</small></span></label>";
  const preparados = Object.keys(ctx.marcados).length, equipe = (ctx.corpo.coroinhas || 0) + (ctx.corpo.acolitos || 0);
  let h = '<p class="lead">Imprima o roteiro da Missa do dia com tudo explicado: a preparação do altar, o roteiro do Missal e os Ministérios com a procissão. Salve em PDF ou, se quiser, abra numa planilha.</p>' +
    '<div class="ri-atencao"><b>Antes de gerar</b><span>Organize a <a href="#objetos">Preparação do altar</a> e os <a href="#corpo">Ministérios</a> do dia: o PDF usa o que estiver marcado lá. O roteiro do Missal sai sozinho.</span>' +
    "<small>Agora: " + preparados + (preparados === 1 ? " item marcado" : " itens marcados") + " na Preparação · " + equipe + " coroinhas e acólitos em Ministérios</small></div>" +
    '<label class="av-rot" for="ri-data">Dia</label><input type="date" id="ri-data" class="ri-campo" value="' + esc(p.data) + '">' +
    '<p class="av-rot">O que vai ser impresso</p><div class="ri-hora ri-modo" role="radiogroup" aria-label="Missa ou bênção">' +
    modo("missa", "Missa", "Com uma bênção, se quiser") + modo("bencao", "Bênção", "Só a bênção escolhida") + "</div>";
  if (p.modo === "missa") h += '<label class="av-rot" for="ri-cel">Bênção junto com a Missa (opcional)</label><select id="ri-cel" class="ri-campo">' + opsBencao("Nenhuma") + "</select>";
  if (p.modo === "bencao") h += '<label class="av-rot" for="ri-cel">Qual bênção</label><select id="ri-cel" class="ri-campo">' + opsBencao("Escolha a bênção") + "</select>";
  if (p.missa && am) h += '<div class="ri-hora" role="radiogroup" aria-label="Horário da Missa">' +
    '<label><input type="radio" name="ri-hora" value="0"' + (p.vespera ? "" : " checked") + "><span>Antes das 15h<small>" + esc(r.titulo) + "</small></span></label>" +
    '<label><input type="radio" name="ri-hora" value="1"' + (p.vespera ? " checked" : "") + "><span>Depois das 15h<small>" + esc(am.titulo) + " (Missa vespertina)</small></span></label></div>";
  if (b && b.formas.length > 1) h += '<label class="av-rot" for="ri-forma">Forma da bênção</label><select id="ri-forma" class="ri-campo">' + b.formas.map((f, i) => '<option value="' + i + '"' + (p.forma === i ? " selected" : "") + ">" + esc(f.nome) + "</option>").join("") + "</select>";
  h += '<div class="ri-ops">';
  if (p.missa) {
    h += '<p class="av-rot">O que vai no PDF</p>' + chk("ri-prep", p.prep, "Preparação do altar", "Objetos com desenhos e os lembretes do dia") +
      chk("ri-missal", p.missal, "Roteiro do Missal", "Páginas na ordem em que abrir") +
      chk("ri-min", p.ministerios, "Ministérios com a procissão", "Os bonequinhos na ordem da procissão");
    if (p.ministerios) {
      h += chk("ri-ado", p.adoracao, "Haverá adoração ao Santíssimo?", "", "ri-sub");
      if (p.adoracao) h += chk("ri-palio", p.palio, "Pálio (tenda)", "Em geral, só em Corpus Christi", "ri-sub2");
    }
  }
  h += chk("ri-av", p.avisos, "Incluir os avisos do dia") + "</div>" +
    '<label class="av-rot" for="ri-info">Informação relevante (opcional)</label><input type="text" id="ri-info" class="ri-campo" maxlength="140" placeholder="Ex.: Missa do Crisma (cerimoniário: João)" value="' + esc(p.info) + '">' +
    '<div class="ri-cores" role="group" aria-label="Cores do PDF"><label><input type="radio" name="ri-cor" value="1"' + (p.colorido ? " checked" : "") + "> Colorido</label>" +
    '<label><input type="radio" name="ri-cor" value="0"' + (p.colorido ? "" : " checked") + "> Preto e branco</label></div>" +
    '<div class="av-linha"><button type="button" class="btn" data-ri-csv="1">Baixar CSV</button><button type="button" class="btn pri" data-ri-pdf="1">Gerar PDF</button></div>' +
    '<p class="lead av-dica">No PDF, escolha “Salvar como PDF” na janela de impressão. O CSV abre no Excel ou no Google Planilhas.</p>';
  return h;
}
