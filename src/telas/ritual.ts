/* Ritual de Bênçãos: o livro do padre para as bênçãos fora da Missa, no mesmo jeito da parte do Missal.
   Abas: Bênçãos (com o roteiro de cada uma), Leituras, Salmos, Orientações e Mapa.
   Só o esqueleto do livro: páginas da edição em português e números (n.), sem o texto das orações. */
import ritual from "../dados/ritual.json";
import { CHEV, esc, norm, passo, pg } from "../util/html";
import { estado } from "../estado";

export interface LeituraBencao { r: string; t?: string; ap: number | null }
export interface ParteBencao { t: string; p: number; n?: number; d: string }
export interface FormaBencao { nome: string; p: number; partes: ParteBencao[]; leit: LeituraBencao[] }
export interface Bencao { nome: string; curto: string; cat: string; pag: number; n?: number; preparar: string[]; formas: FormaBencao[] }
export interface LeituraApendice { r: string; uso: string; p: number }
interface Orientacao { t: string; p: number; n: string; d: string }
interface ParteLivro { nome: string; de: number; ate: number }

const R = ritual as { bencaos: Bencao[]; leituras: Record<string, LeituraApendice[]>; orientacoes: Orientacao[]; partes: ParteLivro[] };
export const BENCAOS = R.bencaos;
export const LEITURAS = R.leituras;

const GRUPOS = ["Pessoas e família", "Objetos e vestes litúrgicas", "Igreja e lugares sagrados", "Casas e edifícios", "Trabalho e criação", "Devoção", "Circunstâncias"];

/** Endereço do roteiro de uma bênção. */
export function linkBencao(b: Bencao): string {
  return "#bencao-" + BENCAOS.indexOf(b);
}

function cartaoBencao(b: Bencao): string {
  const info = (b.formas.length > 1 ? b.formas.length + " formas · " : "") + "p. " + b.pag;
  return '<a class="item" href="' + linkBencao(b) + '"><div class="txt"><div class="t">' + esc(b.nome) + '</div><div class="u">' + info + "</div></div>" + CHEV + "</a>";
}

export function viewRitual(): string {
  if (estado.bencaoSel >= 0 && BENCAOS[estado.bencaoSel]) return roteiroBencao(BENCAOS[estado.bencaoSel]);
  let h = '<p class="lead">As ' + BENCAOS.length + " bênçãos do Ritual, agrupadas como no índice do livro. Abra uma para ver o roteiro: as páginas e a ordem em que abrir.</p>";
  GRUPOS.forEach((g) => {
    const it = BENCAOS.filter((b) => b.cat === g);
    if (!it.length) return;
    h += '<p class="eyebrow">' + esc(g) + '</p><div class="list">' + it.map(cartaoBencao).join("") + "</div>";
  });
  return h + NOTA;
}

const NOTA = '<div class="aviso"><b>De onde vem.</b> Ritual Romano, Celebração das Bênçãos (edição em português). As páginas são dessa edição; o número (n.) vale em qualquer edição. O app mostra só a ordem e as páginas, não o texto das orações.</div>';

function roteiroBencao(b: Bencao): string {
  const fi = Math.min(estado.formaSel, b.formas.length - 1), f = b.formas[fi];
  let h = '<p class="lead">Como deixar o Ritual marcado para esta bênção: as páginas e a ordem em que abrir.</p>';
  h += '<div class="rb-card"><div class="txt"><p class="eyebrow">' + esc(b.cat) + "</p><h3>" + esc(b.nome) + "</h3><small>" + (b.n ? "Ritual de Bênçãos, n. " + b.n : "Suplemento da edição") + "</small></div>" + pg(f.p) + "</div>";
  h += '<div class="aviso rb-prep"><b>O que preparar</b><p>O Ritual marcado na p. ' + f.p + (b.preparar.length ? ". Tenha à mão: " + esc(b.preparar.join(" e ").toLowerCase()) : "") + ".</p></div>";
  if (b.formas.length > 1) {
    h += '<p class="eyebrow">Formas da bênção</p><div class="rb-formas">' +
      b.formas.map((x, i) => '<button type="button" data-forma="' + i + '" aria-pressed="' + (i === fi) + '">' + esc(x.nome) + "</button>").join("") + "</div>";
  }
  h += "<h2>Roteiro da bênção</h2>";
  if (f.partes.length) {
    h += '<div class="list">' + f.partes.map((s, i) => {
      let uso = s.d + (s.n ? " (n. " + s.n + ")" : "");
      if (s.t === "Leitura da Palavra" && f.leit.length) uso += " Leituras: " + f.leit.map((l) => l.r + (l.ap ? " (p. " + l.ap + ")" : "")).join("; ") + ".";
      return passo(s.t, s.p, uso, i + 1);
    }).join("") + "</div>";
  } else h += '<div class="list">' + passo("Abrir o Ritual nesta página", f.p, "Esta forma segue o texto da página indicada.", 1) + "</div>";
  h += '<button type="button" class="ri-abrir" data-ri-bencao="' + BENCAOS.indexOf(b) + '"><b>Imprimir esta bênção</b><span>O roteiro, o que preparar e os avisos do dia, em PDF ou CSV.</span></button>';
  h += '<p class="rb-voltar"><a href="#ritual">Ver todas as bênçãos</a></p>';
  return h + NOTA;
}

function viewApendice(chaves: [string, string][], intro: string, unidade: string): string {
  let h = '<p class="lead">' + intro + "</p>";
  chaves.forEach(([k, nome]) => {
    const it = LEITURAS[k] || [];
    if (!it.length) return;
    const de = Math.min(...it.map((x) => x.p)), ate = Math.max(...it.map((x) => x.p));
    h += '<details class="grp"><summary><span class="gname"><b>' + esc(nome) + "</b><small>" + it.length + " " + unidade + (it.length > 1 ? "s" : "") + " · pp. " + de + "–" + ate + "</small></span>" + CHEV + '</summary><div class="items">' +
      it.map((x) => '<div class="item"><div class="txt"><div class="t">' + esc(x.r) + '</div><div class="u">' + esc(x.uso) + "</div></div>" + pg(x.p) + "</div>").join("") + "</div></details>";
  });
  return h + NOTA;
}

export function viewRitualLeituras(): string {
  return viewApendice([["Antigo Testamento", "Antigo Testamento"], ["Novo Testamento", "Novo Testamento"], ["Evangelhos", "Evangelhos"]],
    "As leituras que o Ritual traz por extenso no Apêndice. Abra um grupo para ver a página e em que bênção se usa.", "leitura");
}

export function viewRitualSalmos(): string {
  return viewApendice([["Salmos", "Salmos responsoriais"], ["Cânticos", "Cânticos bíblicos"]],
    "Os salmos e cânticos que o Ritual traz por extenso no Apêndice. Abra um grupo para ver a página e em que bênção se usa.", "texto");
}

export function viewRitualOrientacoes(): string {
  return '<p class="lead">O que o Ritual ensina antes das bênçãos, nas Preliminares gerais. Bom para ler antes de preparar qualquer celebração.</p><div class="list">' +
    R.orientacoes.map((o) => '<div class="item"><div class="txt"><div class="t">' + esc(o.t) + '</div><div class="u">' + esc(o.d) + ' <b class="rb-n">Preliminares gerais, nn. ' + esc(o.n) + "</b></div></div>" + pg(o.p) + "</div>").join("") + "</div>" + NOTA;
}

export function viewRitualMapa(): string {
  const P = R.partes, sel = Math.min(estado.ritualMapa, P.length - 1);
  const fim = P[P.length - 1].ate, max = Math.max(...P.map((m) => m.ate - m.de + 1));
  let h = '<p class="lead">O Ritual inteiro numa vista só. Cada barra é uma parte do livro, na ordem em que aparece; o tamanho mostra quantas páginas ela ocupa. Toque para ver o que há dentro.</p>';
  h += '<div class="chart"><h3>Onde cada parte fica no livro</h3><p class="cap">Da página 1 à ' + fim + '. A parte escolhida aparece em destaque.</p><div class="strip" aria-hidden="true">' +
    P.map((m, i) => '<span class="' + (i === sel ? "on" : "") + '" style="flex:' + (m.ate - m.de + 1) + ' 0 0"></span>').join("") +
    '</div><div class="stripcap"><span>pág. 1</span><span>pág. ' + fim + '</span></div><div class="bars">' +
    P.map((m, i) => {
      const n = m.ate - m.de + 1;
      return '<button type="button" class="bar' + (i === sel ? " on" : "") + '" data-rmapa="' + i + '" aria-pressed="' + (i === sel) + '"><span class="l">' + esc(m.nome) + '</span><span class="track"><span class="fill" style="width:' + (n / max) * 100 + '%"></span></span><span class="v">' + n + "</span></button>";
    }).join("") + "</div></div>";
  const m = P[sel], it = BENCAOS.filter((b) => b.pag >= m.de && b.pag <= m.ate);
  h += "<h2>" + esc(m.nome) + '</h2><p class="lead">Páginas ' + m.de + " a " + m.ate + ".</p>";
  if (it.length) h += '<div class="list">' + it.map((b) => '<a class="item" href="' + linkBencao(b) + '"><div class="txt"><div class="t">' + esc(b.nome) + "</div></div>" + pg(b.pag) + "</a>").join("") + "</div>";
  else if (m.de === 587) h += '<p class="lead"><a href="#ritual-leituras">Ver as leituras</a> · <a href="#ritual-salmos">ver os salmos</a></p>';
  else h += '<p class="lead">Orientações e consulta. Veja a aba <a href="#ritual-orientacoes">Orientações</a>.</p>';
  return h;
}

/** Busca no Ritual: nome das bênçãos, leituras e salmos. */
export function buscarRitual(q: string): { bencaos: Bencao[]; leituras: LeituraApendice[] } {
  const n = norm(q).trim();
  if (!n) return { bencaos: [], leituras: [] };
  const bencaos = BENCAOS.filter((b) => norm(b.nome + " " + b.cat).includes(n) || b.formas.some((f) => f.leit.some((l) => norm(l.r).includes(n))));
  const leituras = Object.values(LEITURAS).flat().filter((x) => norm(x.r + " " + x.uso).includes(n));
  return { bencaos, leituras };
}

export function viewBuscaRitual(q: string): string {
  const r = buscarRitual(q);
  if (!r.bencaos.length && !r.leituras.length) return '<p class="lead">Nada encontrado no Ritual para “' + esc(q) + '”. Tente uma palavra mais curta: família, terço, cálice, casa.</p>';
  let h = "";
  if (r.bencaos.length) h += '<p class="eyebrow">Bênçãos</p><div class="list">' + r.bencaos.map(cartaoBencao).join("") + "</div>";
  if (r.leituras.length) h += '<p class="eyebrow">Leituras e salmos do Apêndice</p><div class="list">' + r.leituras.slice(0, 40).map((x) => '<div class="item"><div class="txt"><div class="t">' + esc(x.r) + '</div><div class="u">' + esc(x.uso) + "</div></div>" + pg(x.p) + "</div>").join("") + "</div>";
  return h;
}
