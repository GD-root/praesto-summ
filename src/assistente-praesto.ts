/* O que a Ajuda do Céu do Praesto Sum sabe: o dia litúrgico, o Missal (prefácios, orações eucarísticas,
   bênçãos, santos, mapa), os objetos litúrgicos, a preparação do altar, os ministérios e a IGMR. */
import type { Achado, ConfigAssistente, Resposta } from "./assistente";
import { IGMR } from "./dados-grandes";
import { diaLiturgico } from "./liturgia/dia";
import { CELEB } from "./liturgia/santos";
import { GLOS } from "./telas/glossario";
import { paginaIGMR } from "./telas/igmr";
import { MIN } from "./telas/ministerios";
import { BEN, MAPA, OE, PREF } from "./telas/missal";
import { OBJ } from "./telas/preparacao";

function indice(): Achado[] {
  const a: Achado[] = [];
  GLOS.forEach((g) => g.itens.forEach((it) =>
    a.push({ tipo: "Objeto litúrgico · " + g.nome, titulo: it.nome + (it.outros?.length ? " (" + it.outros.join(", ") + ")" : ""), resumo: it.texto, acao: "glos:" + it.id })));
  OBJ.forEach((g) => {
    a.push({ tipo: "Preparação do altar", titulo: g.nome, resumo: g.uso, href: "#objetos" });
    g.itens.forEach((it) => a.push({ tipo: "Preparação · " + g.nome, titulo: it.nome, resumo: it.uso, href: "#objetos" }));
  });
  PREF.forEach((s) => s.grupos.forEach((g) => g.itens.forEach((it) => a.push({
    tipo: "Prefácio · " + g.nome,
    titulo: (/prefácio/i.test(it.titulo) ? "" : "Prefácio " + (it.numeral ? it.numeral + " " : "") + "do " + g.nome + ": ") + it.titulo,
    resumo: it.uso || g.uso, pag: it.paginas, href: "#prefacios",
  }))));
  OE.forEach((f) => f.oracoes.forEach((o) =>
    a.push({ tipo: "Oração Eucarística", titulo: o.nome + " · " + o.subtitulo, resumo: o.quando, pag: o.de + "–" + o.ate, href: "#oracoes" })));
  BEN.forEach((s) => s.grupos.forEach((g) => g.itens.forEach((it) =>
    a.push({ tipo: "Bênção · " + g.nome, titulo: it.titulo, resumo: it.quando || g.uso, pag: it.paginas, href: "#bencaos" }))));
  CELEB.forEach((c) => a.push({ tipo: "Santos e festas", titulo: c.nome, resumo: c.data, pag: String(c.pagina), href: "#santos" }));
  MAPA.forEach((m) => {
    a.push({ tipo: "Parte do Missal", titulo: m.nome, resumo: "Páginas " + m.de + " a " + m.ate, pag: String(m.de), href: "#mapa" });
    m.subitens.forEach((s) => a.push({ tipo: "Missal · " + m.nome, titulo: s.nome, pag: String(s.pagina), href: "#mapa" }));
  });
  MIN.grupos.forEach((g) => g.opcoes.forEach((o) => a.push({ tipo: "Ministérios · " + g.nome, titulo: o.nome, resumo: "Monte a procissão e veja quem faz o quê.", href: "#corpo" })));
  if (IGMR) IGMR.numeros.forEach((n) => a.push({
    tipo: "IGMR " + n.n + " · " + (n.secao || n.capitulo).split(" › ").pop(),
    titulo: n.texto.length > 110 ? n.texto.slice(0, n.texto.lastIndexOf(" ", 110)) + "…" : n.texto,
    pag: paginaIGMR(n) || undefined, href: "#igmr-" + n.n,
  }));
  return a;
}

const sn = (b: boolean) => (b ? "sim" : "não");

/** "Qual a liturgia de hoje?", "cor de hoje", "prefácio de hoje"... */
function especial(_q: string, n: string): Resposta | null {
  if (!/\b(hoje|amanha|do dia|de hoje)\b/.test(n) && !/^(cor|liturgia|cor liturgica)$/.test(n)) return null;
  const dt = new Date();
  if (/amanha/.test(n)) dt.setDate(dt.getDate() + 1);
  const r = diaLiturgico(dt);
  const quando = /amanha/.test(n) ? "Amanhã" : "Hoje";
  return {
    texto: `${quando} é <b>${r.titulo}</b>. A cor é <b>${r.cor[1].toLowerCase()}</b> e a Missa começa na p. ${r.pagina}. ` +
      `Prefácio: ${r.prefacio[0]} (p. ${r.prefacio[1]}). Glória: ${sn(r.gloria)}. Creio: ${sn(r.creio)}.`,
    achados: [{ tipo: "Roteiro da Missa", titulo: "Ver o roteiro completo do dia", resumo: "Leituras, prefácio, oração eucarística e bênção, com as páginas do Missal.", href: "#roteiro" }],
    chips: ["Como preparar o altar?", "Bênção solene"],
  };
}

export const CONFIG_PRAESTO: ConfigAssistente = {
  app: "Praesto Sum",
  nome: "Ajuda do Céu",
  subtitulo: "Sua ajuda do céu chegou!",
  rosto: "carlo-rosto.png",
  despedida: "Que bom que ajudei! Que Deus te abençoe e bom serviço no altar. Como dizia São Carlo Acutis: <i>“A Eucaristia é a minha autoestrada para o céu.”</i>",
  chips: ["Qual é a liturgia de hoje?", "O que é a âmbula?", "Como preparar o cálice?", "Bênção solene", "Prefácio do Advento", "Oração Eucarística II"],
  temas: ["Liturgia de hoje", "Turíbulo", "Galhetas", "Bênçãos", "Prefácios", "Santos", "Cerimoniário"],
  indice,
  especial,
  buscaHref: (q) => "busca:" + q,
};
