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
import { BENCAOS, LEITURAS, linkBencao } from "./telas/ritual";
import { criarProcura, normal } from "./assistente";
import { estado } from "./estado";
import { pendentes } from "./avisos";
import { dataLonga, deISO, hojeISO, isoDe, mais } from "./liturgia/datas";

/* Palavras do dia a dia que levam a cada bênção do Ritual ("mudei de casa" → Bênção de uma nova casa). */
const PALAVRAS_BENCAO: [RegExp, string][] = [
  [/familia/, "familia lar pais filhos casa parentes"],
  [/familias nas casas/, "visita anual casa lar pascoa"],
  [/esposos/, "casal casados marido mulher esposa casamento bodas aniversario de casamento matrimonio"],
  [/criancas|filhos/, "crianca filho filha bebe menino menina batizado batismo infancia"],
  [/noivos/, "noivo noiva noivado casamento vao casar"],
  [/parto/, "gravida gestante gravidez gestacao bebe mae nascimento parto"],
  [/idosos/, "idoso idosa avo avos velhinho acamado nao sai de casa terceira idade"],
  [/enfermos/, "doente doenca enfermo hospital cirurgia operacao saude tratamento"],
  [/anunciar o evangelho/, "missionario missao envio evangelizar"],
  [/catequistas|catequese/, "catequese catequista crisma eucaristia primeira comunhao grupo de oracao"],
  [/associacoes de auxilio/, "voluntarios caridade pastoral social assistencia"],
  [/peregrinos/, "romaria romeiro santuario peregrinacao"],
  [/viajar|veiculos/, "viagem viajar carro moto caminhao onibus veiculo estrada transito motorista"],
  [/comeco de uma obra/, "obra construcao pedra fundamental reforma inicio"],
  [/nova casa/, "casa nova apartamento mudanca mudei morar lar imovel"],
  [/seminario|casa religiosa/, "convento seminario comunidade religiosa vocacao"],
  [/escola|universidade/, "escola colegio faculdade universidade alunos professores estudo"],
  [/biblioteca/, "livros biblioteca leitura"],
  [/hospital/, "hospital clinica posto de saude"],
  [/oficina|comercio/, "loja empresa comercio negocio escritorio servico oficina inauguracao trabalho"],
  [/comunicacao/, "radio tv jornal internet midia estudio"],
  [/esportivas/, "quadra campo de futebol academia ginasio esporte"],
  [/instrumentos tecnicos|instrumentos de trabalho/, "ferramentas maquinas computador equipamento trabalho profissao"],
  [/animais/, "animal pet cachorro gato cavalo gado sao francisco"],
  [/campos|frutos novos/, "plantacao colheita lavoura roca sementes agricultura frutas"],
  [/mesa|alimentos/, "comida refeicao alimento ceia almoco jantar bebida pao"],
  [/fonte batismal/, "pia batismal batisterio batismo"],
  [/catedra/, "ambao sacrario confessionario cadeira presidencial"],
  [/porta/, "porta da igreja entrada portal"],
  [/cruz/, "crucifixo cruz"],
  [/imagens|coroacao/, "imagem estatua santo santa nossa senhora maria coroacao"],
  [/sinos/, "sino campanario"],
  [/orgao/, "orgao musica instrumento musical coral"],
  [/objetos e vestes/, "alva tunica estola casula paramento toalha vestes objetos liturgicos ambula ostensorio turibulo"],
  [/agua/, "agua benta"],
  [/via sacra/, "via sacra estacoes quaresma"],
  [/cemiterio/, "cemiterio tumulo sepultura falecidos finados"],
  [/objetos de piedade/, "medalha medalhinha rosario terco crucifixo santinho"],
  [/tercos/, "terco rosario"],
  [/escapulario/, "escapulario carmo nossa senhora do carmo"],
  [/acao de gracas/, "agradecer agradecimento gratidao graca alcancada"],
  [/bandeira/, "bandeira estandarte"],
  [/formatura/, "formatura formandos conclusao curso"],
  [/calice/, "calice patena vasos sagrados"],
];

function indiceRitual(): Achado[] {
  const a: Achado[] = BENCAOS.map((b) => {
    const nb = normal(b.nome);
    const extra = PALAVRAS_BENCAO.filter(([re]) => re.test(nb)).map(([, w]) => w).join(" ");
    return {
      tipo: "Bênção do Ritual · " + b.cat, titulo: b.nome,
      resumo: (b.formas.length > 1 ? b.formas.length + " formas. " : "") + "Abra para ver o roteiro com as páginas.",
      pag: String(b.pag), href: linkBencao(b), busca: extra + " " + b.formas.flatMap((f) => f.leit.map((l) => l.r)).join(" "),
    };
  });
  Object.values(LEITURAS).flat().forEach((x) => a.push({ tipo: "Ritual · leitura do Apêndice", titulo: x.r, resumo: x.uso, pag: String(x.p), href: /^Sl|^Is 38|^Ap 15/.test(x.r) ? "#ritual-salmos" : "#ritual-leituras" }));
  return a;
}
const ritual = criarProcura(() => indiceRitual().slice(0, BENCAOS.length));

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
  indiceRitual().forEach((x) => a.push(x));
  MIN.grupos.forEach((g) => g.opcoes.forEach((o) => a.push({ tipo: "Ministérios · " + g.nome, titulo: o.nome, resumo: "Monte a procissão e veja quem faz o quê.", href: "#corpo" })));
  if (IGMR) IGMR.numeros.forEach((n) => a.push({
    tipo: "IGMR " + n.n + " · " + (n.secao || n.capitulo).split(" › ").pop(),
    titulo: n.texto.length > 110 ? n.texto.slice(0, n.texto.lastIndexOf(" ", 110)) + "…" : n.texto,
    pag: paginaIGMR(n) || undefined, href: "#igmr-" + n.n,
  }));
  return a;
}

const sn = (b: boolean) => (b ? "sim" : "não");

/** Próxima Missa de domingo (ou festa/solenidade antes dele), a partir de amanhã. */
function proximaCelebracao(): { iso: string; texto: string } {
  const hoje = deISO(hojeISO());
  for (let i = 1; i <= 7; i++) {
    const d = mais(hoje, i), r = diaLiturgico(d);
    if (d.getUTCDay() === 0 || /Solenidade|Festa/.test(r.grau)) return { iso: isoDe(d), texto: dataLonga(d) + " (" + r.titulo + ")" };
  }
  return { iso: isoDe(mais(hoje, 7)), texto: dataLonga(mais(hoje, 7)) };
}

/** "Quero abençoar o carro", "bênção para quem vai casar", "montar roteiro em PDF". */
function especialRitual(q: string, n0: string): Resposta | null {
  const n = normal(n0);
  if (/\b(roteiro|pdf|csv|imprimir|planilha)\b/.test(n) && !/\bmissal\b/.test(n)) {
    const p = proximaCelebracao();
    return {
      texto: "Monto o roteiro completo para você: Missa ou bênção, objetos, turíbulo e naveta, âmbulas, equipe e avisos do dia. Sai em PDF (colorido ou preto e branco) ou em CSV.",
      achados: [
        { tipo: "Roteiro para imprimir", titulo: "Para o dia escolhido no app", resumo: dataLonga(deISO(estado.calSel || hojeISO())), acao: "roteiro:" + (estado.calSel || hojeISO()) },
        { tipo: "Roteiro para imprimir", titulo: "Para a próxima celebração", resumo: p.texto, acao: "roteiro:" + p.iso },
      ],
    };
  }
  if (!/\b(bencao|bencaos|bencoes|abencoar|abencoe|abencoa|benzer|benze|benzo|benca)\b/.test(n)) return null;
  /* bênçãos da Missa (solene, final, do tempo) ficam com o Missal */
  if (/\b(solene|solenes|final|missa|natal|pascoa|advento|quaresma|ramos|cinzas|tempo comum|povo)\b/.test(n)) return null;
  const resto = q.replace(/b[êe]n[çc][ãaõo]o?s?|aben[çc]o\w*|benz\w*|ben[çc]a/gi, " ");
  const r = ritual.procurar(resto, true);
  if (!r.length) return null;
  return {
    texto: r.length === 1 ? "No Ritual de Bênçãos, esta é a que se encaixa no que você falou:" : "No Ritual de Bênçãos, estas se encaixam melhor no que você falou:",
    achados: r.slice(0, 3),
    depois: "Dentro de cada uma está o roteiro com as páginas, e dá para montar o PDF para imprimir.",
    chips: ["Montar roteiro em PDF", "Não era isso"],
  };
}

/** Recados ao abrir: aviso pendente e a próxima Missa de domingo. */
function aoAbrir(): Resposta[] {
  const out: Resposta[] = [];
  const pend = pendentes(estado.avisos);
  if (pend.length) out.push({
    texto: pend.length === 1 ? "Antes de tudo: tem um aviso esperando por você." : "Antes de tudo: tem " + pend.length + " avisos esperando por você.",
    achados: [{ tipo: "Aviso" + (pend[0].data ? " · " + dataLonga(deISO(pend[0].data)) : ""), titulo: pend[0].texto.length > 90 ? pend[0].texto.slice(0, 88) + "…" : pend[0].texto, acao: "avisos" }],
  });
  const p = proximaCelebracao();
  out.push({ texto: "E aí, já organizou a próxima celebração? É " + p.texto + ".", chips: ["Montar roteiro em PDF", "Qual é a liturgia de amanhã?"] });
  return out;
}

/** Antes de se despedir, lembra do aviso pendente. */
function antesDeSair(): Resposta | null {
  const pend = pendentes(estado.avisos);
  if (!pend.length) return null;
  return {
    texto: "Só mais uma coisinha antes de ir: não esqueça do aviso!",
    achados: [{ tipo: "Aviso pendente", titulo: pend[0].texto.length > 90 ? pend[0].texto.slice(0, 88) + "…" : pend[0].texto, acao: "avisos" }],
    chips: ["Já vi, obrigado!"],
  };
}

/** "Qual a liturgia de hoje?", "cor de hoje", "prefácio de hoje"... */
function especial(q: string, n: string): Resposta | null {
  const rit = especialRitual(q, n);
  if (rit) return rit;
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
  chips: ["Qual é a liturgia de hoje?", "Quero abençoar uma casa nova", "Montar roteiro em PDF", "O que é a âmbula?", "Como preparar o cálice?", "Bênção solene", "Prefácio do Advento"],
  temas: ["Liturgia de hoje", "Turíbulo", "Galhetas", "Bênçãos do Ritual", "Prefácios", "Santos", "Cerimoniário"],
  indice,
  especial,
  aoAbrir,
  antesDeSair,
  buscaHref: (q) => "busca:" + q,
};
