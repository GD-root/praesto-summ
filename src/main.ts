/* Praesto Sum: liga as telas à página, cuida da navegação e dos toques. */
import "./estilos.css";
import { ligarInstalar } from "./instalar";
import { TABS, SECOES } from "./telas";
import { viewBuscaCompleta } from "./telas/busca-texto";
import { BENCAOS, viewBuscaRitual } from "./telas/ritual";
import { ligarIGMR } from "./telas/igmr";
import { carregarDadosGrandes, dadosGrandesProntos } from "./dados-grandes";
import { caixaHTML, quadroDia, rotuloData } from "./telas/dia";
import { MIN } from "./telas/ministerios";
import { deISO, ehISO, hojeISO, isoDe, mais } from "./liturgia/datas";
import { CHAVE_CORPO, CHAVE_OBJETOS, estado, gravar, ler } from "./estado";
import { detalheGlossario, listaGlossario } from "./telas/glossario";
import { CHAVE_AVISOS, CHAVE_BALAO_AVISO, avisoFixoHTML, pendentes, lerFotosCopia, balaoAvisoTexto, ehHora, fazerCopia, icsDoAviso, janelaAvisosHTML, juntar, lerCopia, linkGoogleAgenda, novoId, type Aviso } from "./avisos";
import { ehIOS } from "./instalar";
import { montarAssistente } from "./assistente";
import { CONFIG_PRAESTO } from "./assistente-praesto";
import { apagarFoto, gravarFoto, lerFotos, reduzirFoto } from "./fotos";
import { csvRoteiro, formRoteiroHTML, htmlImpressao, nomeArquivo, type Contexto, type PedidoRoteiro } from "./roteiro-impresso";

function el<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}
const view = el<HTMLElement>("view"), busca = el<HTMLInputElement>("busca"), limpar = el<HTMLButtonElement>("limpar"),
  barra = el<HTMLElement>("barra"), barraMissal = el<HTMLElement>("missal-bar"),
  diabox = el<HTMLButtonElement>("diabox"), fundo = el<HTMLElement>("fundo"), cx = el<HTMLElement>("cx"),
  titulo = el<HTMLElement>("titulo"), subtitulo = el<HTMLElement>("subtitulo"), topoEsq = el<HTMLAnchorElement>("topo-esq"), calBtn = el<HTMLButtonElement>("cal-btn");

/* Barra de cima: título centralizado; à esquerda, "sobre" no início e "voltar" nas outras telas */
const ICONE_VOLTAR = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"></path></svg>';
const TITULOS: Record<string, string> = { inicio: "Praesto Sum", objetos: "Preparação", missal: "Missal", corpo: "Ministérios" };
const tabsMissal = el<HTMLElement>("tabs-missal"), tabsRitual = el<HTMLElement>("tabs-ritual"), livroRitual = el<HTMLAnchorElement>("livro-ritual");
const PH_MISSAL = busca.placeholder, PH_RITUAL = "Buscar no Ritual: família, terço, Sl 129…";

/* ---------- Navegação ---------- */
function rota(): string {
  let h = (location.hash || "").replace("#", "");
  if (h === "missal" || h === "calendario") h = "roteiro";
  /* #igmr-106 abre a aba IGMR no número 106 */
  const m = h.match(/^igmr-(\d{1,3})$/);
  estado.igmrSel = m ? +m[1] : 0;
  if (m) h = "igmr";
  /* #bencao-12 abre o roteiro da bênção 12 do Ritual */
  const b = h.match(/^bencao-(\d{1,3})$/);
  const sel = b ? +b[1] : -1;
  if (sel !== estado.bencaoSel) estado.formaSel = 0;
  estado.bencaoSel = sel;
  if (b) h = "ritual";
  return TABS[h] || SECOES[h] ? h : "inicio";
}

function render(): void {
  if (estado.seguirHoje) estado.calSel = hojeISO();
  const t = rota(), noMissal = !!TABS[t], q = noMissal ? busca.value.trim() : "", noRitual = t.startsWith("ritual");
  const qd = quadroDia();
  diabox.className = "diabox cor-" + qd.cor;
  diabox.innerHTML = qd.html;
  /* a cor litúrgica do dia pinta o cartão do dia, o botão escolhido do menu e os destaques */
  document.documentElement.dataset.cor = qd.cor;
  const sec = noMissal ? "missal" : t;
  diabox.hidden = t !== "inicio";
  titulo.textContent = noRitual ? "Ritual de Bênçãos" : TITULOS[sec];
  /* no Ritual, as abas e a busca são as do livro de bênçãos; o livrinho volta ao Missal */
  tabsMissal.hidden = noRitual; tabsRitual.hidden = !noRitual;
  if (busca.placeholder !== (noRitual ? PH_RITUAL : PH_MISSAL)) busca.placeholder = noRitual ? PH_RITUAL : PH_MISSAL;
  busca.setAttribute("aria-label", noRitual ? "Buscar no Ritual de Bênçãos" : "Buscar no Missal");
  livroRitual.href = noRitual ? "#roteiro" : "#ritual";
  livroRitual.setAttribute("aria-label", noRitual ? "Voltar ao Missal" : "Abrir o Ritual de Bênçãos");
  livroRitual.title = noRitual ? "Voltar ao Missal" : "Ritual de Bênçãos";
  livroRitual.classList.toggle("on", noRitual);
  subtitulo.textContent = t === "inicio" ? "Sacristia" : rotuloData();
  /* no Início, o canto esquerdo é do sino dos avisos; nas outras telas, do "voltar" */
  topoEsq.hidden = t === "inicio";
  topoEsq.innerHTML = ICONE_VOLTAR;
  topoEsq.setAttribute("aria-label", "Voltar ao início");

  barra.hidden = !noMissal;
  glosBtn.hidden = t !== "objetos";
  /* na Preparação o canto é do botão dos objetos; a Ajuda do Céu some só ali */
  document.body.dataset.tela = t;
  contarAvisos();
  glosDica.hidden = glosBtn.hidden || glosVisto;
  barraMissal.hidden = !noMissal;
  limpar.hidden = !q;
  document.querySelectorAll<HTMLAnchorElement>("nav.baixo a").forEach((a) => {
    if (a.dataset.sec === sec) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  document.querySelectorAll<HTMLAnchorElement>("nav.tabs a").forEach((a) => {
    if (!q && a.dataset.tab === t) {
      a.setAttribute("aria-current", "page");
      a.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    } else a.removeAttribute("aria-current");
  });
  /* a aba IGMR e a busca usam os dados grandes: carrega e desenha de novo quando chegarem */
  if ((q || t === "igmr") && !dadosGrandesProntos()) carregarDadosGrandes().then(manter).catch(() => {});
  view.innerHTML = ligarIGMR(q ? (noRitual ? viewBuscaRitual(q) : viewBuscaCompleta(q)) : (TABS[t] || SECOES[t])());
}

/** Redesenha sem perder a posição da rolagem. */
function manter(): void {
  const y = window.scrollY;
  render();
  window.scrollTo(0, y);
}

/** busca pedida pela Ajuda do Céu ("ver todos os resultados"), aplicada depois de trocar de tela */
let buscaPendente = "";
window.addEventListener("hashchange", () => {
  busca.value = buscaPendente;
  buscaPendente = "";
  render();
  /* ao abrir um número da IGMR, o cartão dele aparece logo abaixo da barra */
  const aberto = document.getElementById("igmr-aberto");
  window.scrollTo(0, aberto ? Math.max(0, aberto.getBoundingClientRect().top + window.scrollY - 170) : 0);
});
document.querySelectorAll("nav.tabs a").forEach((a) => a.addEventListener("click", () => { if (busca.value) { busca.value = ""; render(); } }));
busca.addEventListener("input", render);
limpar.addEventListener("click", () => { busca.value = ""; render(); busca.focus(); });
el<HTMLFormElement>("busca-form").addEventListener("submit", (e) => { e.preventDefault(); busca.blur(); });

/* ---------- "O que é cada objeto" (botão redondo da Preparação) ----------
   Cada passo entra no histórico: o "voltar" do celular volta da ficha para a lista e depois fecha a janela. */
const glosBtn = el<HTMLButtonElement>("glos-btn"), glosDica = el<HTMLElement>("glos-dica"), glos = el<HTMLDialogElement>("glos"),
  glosCorpo = el<HTMLElement>("glos-corpo"), glosBusca = el<HTMLInputElement>("glos-busca"), glosVoltar = el<HTMLButtonElement>("glos-voltar");
const CHAVE_GLOS = "praesto-objetos-visto";
let glosVisto = !!ler<number>(CHAVE_GLOS, 0);

function glosLista(): void {
  glosVoltar.hidden = true; glosBusca.hidden = false;
  glosCorpo.innerHTML = listaGlossario(glosBusca.value);
}
function glosFicha(id: string): void {
  glosVoltar.hidden = false; glosBusca.hidden = true;
  glosCorpo.innerHTML = detalheGlossario(id);
  glos.scrollTop = 0;
}
function abrirGlos(id?: string): void {
  if (!glosVisto) { glosVisto = true; gravar(CHAVE_GLOS, 1); glosDica.hidden = true; }
  glosBusca.value = "";
  glosLista();
  glos.showModal();
  history.pushState({ glos: 1 }, "");
  if (id) { glosFicha(id); history.pushState({ glos: 2, id }, ""); }
}
function fecharGlos(): void {
  const n = (history.state && history.state.glos) || 0;
  if (n) history.go(-n); else glos.close();
}
window.addEventListener("popstate", () => {
  if (!glos.open) return;
  const st = history.state || {};
  if (st.glos === 2 && st.id) glosFicha(st.id);
  else if (st.glos === 1) glosLista();
  else glos.close();
});
glosBtn.addEventListener("click", () => abrirGlos());
glosDica.addEventListener("click", () => abrirGlos());
el<HTMLButtonElement>("glos-x").addEventListener("click", fecharGlos);
glosVoltar.addEventListener("click", () => history.back());
glos.addEventListener("cancel", (e) => { e.preventDefault(); fecharGlos(); });
glos.addEventListener("click", (e) => {
  if (e.target === glos) { fecharGlos(); return; }
  const b = (e.target as Element).closest<HTMLElement>(".gl-item");
  if (b) { glosFicha(b.dataset.glos!); history.pushState({ glos: 2, id: b.dataset.glos }, ""); }
});
glosBusca.addEventListener("input", glosLista);

/* ---------- Avisos e anotações (botão redondo à esquerda, em todas as telas) ---------- */
const avBtn = el<HTMLButtonElement>("av-btn"), avNum = el<HTMLElement>("av-num"), av = el<HTMLDialogElement>("av"), avCorpo = el<HTMLElement>("av-corpo");
let avEditando: Aviso | undefined;
/** foto do formulário: a que está sendo escolhida, ou null */
let avFoto: string | null = null;
lerFotos().then((f) => { estado.fotos = f; if (Object.keys(f).length) { render(); if (av.open) pintarAvisos(); } });

/** Enquanto houver aviso não concluído, ele fica fixado no alto e o botão "Avisos" sai de cena;
    quando o último é concluído, o aviso some do alto e o botão volta para o seu canto. */
const avFixo = el<HTMLElement>("av-fixo");
function fixarAviso(): void {
  const h = avisoFixoHTML(estado.avisos, hojeISO(), estado.fotos);
  avFixo.innerHTML = h;
  avFixo.hidden = !h;
  /* o sino fica sempre no Início; a bolinha na cor do tempo litúrgico mostra que há aviso pendente */
}
avFixo.addEventListener("click", (e) => {
  const f = (e.target as Element).closest<HTMLElement>("[data-ver-foto]");
  if (f) { e.stopPropagation(); verFoto(f.dataset.verFoto!); return; }
  if ((e.target as Element).closest("[data-avisos]")) abrirAvisos();
});

/** bolinha no sino: há aviso ainda não concluído */
function contarAvisos(): void {
  fixarAviso();
  const n = pendentes(estado.avisos).length;
  avNum.hidden = !n;
  avNum.textContent = "";
  avBtn.setAttribute("aria-label", "Avisos e anotações" + (n ? ", " + n + (n > 1 ? " avisos pendentes" : " aviso pendente") : ""));
}
function gravarAvisos(): void {
  gravar(CHAVE_AVISOS, estado.avisos);
  /* pede ao aparelho para não apagar o que o app guardou */
  try { navigator.storage?.persist?.().catch(() => {}); } catch { /* sem suporte */ }
  render();
}
function pintarAvisos(): void {
  /* guarda o que já foi digitado ao repintar (ex.: depois de escolher a foto) */
  const tx = document.getElementById("av-texto") as HTMLTextAreaElement | null;
  const rasc = tx ? { t: tx.value, d: el<HTMLInputElement>("av-data").value, s: el<HTMLInputElement>("av-sem").checked, h: el<HTMLInputElement>("av-hora").value } : null;
  avCorpo.innerHTML = janelaAvisosHTML(estado.avisos, hojeISO(), estado.calSel || hojeISO(), avEditando, estado.fotos, avFoto);
  if (rasc && manterRascunho) {
    el<HTMLTextAreaElement>("av-texto").value = rasc.t; el<HTMLInputElement>("av-data").value = rasc.d;
    el<HTMLInputElement>("av-sem").checked = rasc.s; el<HTMLInputElement>("av-hora").value = rasc.h;
    el<HTMLInputElement>("av-data").disabled = rasc.s; el<HTMLInputElement>("av-hora").disabled = rasc.s;
  }
  manterRascunho = false;
}
let manterRascunho = false;
function abrirAvisos(): void {
  avEditando = undefined; avFoto = null;
  pintarAvisos();
  av.showModal();
  history.pushState({ av: 1 }, "");
}
function fecharAvisos(): void {
  if (history.state && history.state.av) history.back(); else av.close();
}
window.addEventListener("popstate", () => { if (av.open && !(history.state && history.state.av)) av.close(); });
avBtn.addEventListener("click", abrirAvisos);
el<HTMLButtonElement>("av-x").addEventListener("click", fecharAvisos);
av.addEventListener("cancel", (e) => { e.preventDefault(); fecharAvisos(); });
view.addEventListener("click", (e) => {
  const f = (e.target as Element).closest<HTMLElement>("[data-ver-foto]");
  if (f) { e.stopPropagation(); verFoto(f.dataset.verFoto!); return; }
  if ((e.target as Element).closest("[data-avisos]")) abrirAvisos();
});
/* foto em tela cheia */
const fotoV = el<HTMLDialogElement>("foto-v");
function verFoto(id: string): void {
  if (!estado.fotos[id]) return;
  el<HTMLImageElement>("foto-v-img").src = estado.fotos[id];
  fotoV.showModal();
}
fotoV.addEventListener("click", () => fotoV.close());
av.addEventListener("change", (e) => {
  const t = e.target as HTMLInputElement;
  if (t.id === "av-sem") {
    const d = el<HTMLInputElement>("av-data");
    d.disabled = t.checked; el<HTMLInputElement>("av-hora").disabled = t.checked;
    if (!t.checked && !d.value) d.value = estado.calSel || hojeISO();
  }
  if (t.dataset.avFoto && t.files && t.files[0]) {
    reduzirFoto(t.files[0]).then((d) => { avFoto = d; manterRascunho = true; pintarAvisos(); })
      .catch(() => alertaAv("Não foi possível abrir essa foto. Tente outra."));
  }
  if (t.dataset.avTrazer && t.files && t.files[0]) {
    t.files[0].text().then((txt) => {
      const c = lerCopia(txt);
      if (!c) { alertaAv("Esse arquivo não é uma cópia dos avisos do Praesto Sum."); return; }
      const antes = estado.avisos.length, ids = new Set(estado.avisos.map((a) => a.id));
      const fs = lerFotosCopia(txt);
      for (const a of c) if (!ids.has(a.id) && fs[a.id]) { estado.fotos[a.id] = fs[a.id]; gravarFoto(a.id, fs[a.id]); }
      estado.avisos = juntar(estado.avisos, c);
      gravarAvisos(); pintarAvisos();
      alertaAv((estado.avisos.length - antes) + " anotação(ões) trazida(s) da cópia.");
    }).catch(() => alertaAv("Não foi possível ler o arquivo."));
  }
});
/** iPhone e Mac: arquivo .ics, que o Calendário abre para adicionar com o alarme.
    Android e computador: o Google Agenda já preenchido. */
function lembrarNoCalendario(a: Aviso): void {
  const apple = ehIOS(navigator.userAgent, navigator.maxTouchPoints || 0) || /Macintosh/.test(navigator.userAgent);
  if (!apple) { window.open(linkGoogleAgenda(a), "_blank", "noopener"); return; }
  const agora = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  baixar(icsDoAviso(a, agora), "text/calendar", "aviso-" + a.data + ".ics");
}
function baixar(conteudo: string, tipo: string, nome: string): void {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const l = document.createElement("a");
  l.href = url; l.download = nome;
  document.body.appendChild(l); l.click(); l.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
function alertaAv(msg: string): void {
  const p = document.createElement("p");
  p.className = "av-msg"; p.setAttribute("role", "status"); p.textContent = msg;
  avCorpo.prepend(p);
}
av.addEventListener("submit", (e) => {
  e.preventDefault();
  const texto = el<HTMLTextAreaElement>("av-texto").value.trim();
  if (!texto) return;
  const sem = el<HTMLInputElement>("av-sem").checked, d = el<HTMLInputElement>("av-data").value;
  const data = sem || !ehISO(d) ? "" : d;
  const h = el<HTMLInputElement>("av-hora").value;
  const novo: Aviso = { id: avEditando ? avEditando.id : novoId(), data, texto };
  if (data && ehHora(h)) novo.hora = h;
  if (avEditando && avEditando.feito) novo.feito = true;
  if (avEditando) estado.avisos = estado.avisos.map((a) => (a.id === novo.id ? novo : a));
  else estado.avisos = estado.avisos.concat(novo);
  if (avFoto) { estado.fotos[novo.id] = avFoto; gravarFoto(novo.id, avFoto); }
  else if (estado.fotos[novo.id]) { delete estado.fotos[novo.id]; apagarFoto(novo.id); }
  avEditando = undefined; avFoto = null;
  gravarAvisos(); pintarAvisos();
});
av.addEventListener("click", (e) => {
  if (e.target === av) { fecharAvisos(); return; }
  const vf = (e.target as Element).closest<HTMLElement>("[data-ver-foto]");
  if (vf) { verFoto(vf.dataset.verFoto!); return; }
  const b = (e.target as Element).closest<HTMLElement>("button");
  if (!b) return;
  if (b.dataset.avConcluir || b.dataset.avReabrir) {
    const id = b.dataset.avConcluir || b.dataset.avReabrir, feito = !!b.dataset.avConcluir;
    estado.avisos = estado.avisos.map((a) => {
      if (a.id !== id) return a;
      const x: Aviso = { ...a };
      if (feito) x.feito = true; else delete x.feito;
      return x;
    });
    gravarAvisos(); pintarAvisos();
    return;
  }
  if (b.dataset.avCancelar) { avEditando = undefined; avFoto = null; pintarAvisos(); }
  else if (b.dataset.avSemFoto) { avFoto = null; manterRascunho = true; pintarAvisos(); }
  else if (b.dataset.avEditar) {
    avEditando = estado.avisos.find((a) => a.id === b.dataset.avEditar);
    avFoto = avEditando ? estado.fotos[avEditando.id] || null : null;
    pintarAvisos(); av.scrollTop = 0; el<HTMLTextAreaElement>("av-texto").focus();
  } else if (b.dataset.avApagar) {
    /* apagar pede um segundo toque, sem janela de confirmação */
    if (!b.classList.contains("conf")) { b.classList.add("conf"); b.textContent = "Toque para apagar"; return; }
    estado.avisos = estado.avisos.filter((a) => a.id !== b.dataset.avApagar);
    if (estado.fotos[b.dataset.avApagar]) { delete estado.fotos[b.dataset.avApagar]; apagarFoto(b.dataset.avApagar); }
    gravarAvisos(); pintarAvisos();
  } else if (b.dataset.avCal) {
    const a = estado.avisos.find((x) => x.id === b.dataset.avCal);
    if (a) lembrarNoCalendario(a);
  } else if (b.dataset.riAbrir) {
    fecharAvisos();
    setTimeout(() => abrirRoteiro(), 60);
  } else if (b.dataset.avBaixar) {
    baixar(fazerCopia(estado.avisos, hojeISO(), estado.fotos), "application/json", "praesto-sum-avisos-" + hojeISO() + ".json");
  }
});


/* ---------- PDF da Missa (PDF ou CSV) ---------- */
const ri = el<HTMLDialogElement>("ri"), riCorpo = el<HTMLElement>("ri-corpo");
let pedido: PedidoRoteiro;
const ctxPDF = (): Contexto => ({ avisos: estado.avisos, corpo: estado.corpo, marcados: estado.marcados });
/** Com a Missa, já escolhe a forma da bênção "dentro da Missa", quando o Ritual tem uma. */
function formaPadrao(bencao: number, missa: boolean): number {
  const b = BENCAOS[bencao];
  if (!b || !missa) return 0;
  const i = b.formas.findIndex((f) => /Missa/.test(f.nome) && !/fora da Missa|sem /i.test(f.nome));
  return i < 0 ? 0 : i;
}
function pedidoPadrao(data: string, bencao = -1): PedidoRoteiro {
  /* tudo começa desmarcado: a pessoa escolhe o que vai no PDF */
  return { data, vespera: false, modo: bencao >= 0 ? "bencao" : "missa", missa: bencao < 0, bencao, forma: formaPadrao(bencao, bencao < 0), prep: false, missal: false, ministerios: false, adoracao: false, palio: false, avisos: false, info: "", colorido: true };
}
function lerForm(): void {
  const marcado = (id: string, padrao: boolean) => { const x = document.getElementById(id) as HTMLInputElement | null; return x ? x.checked : padrao; };
  const data = el<HTMLInputElement>("ri-data").value;
  const modo = el<HTMLSelectElement>("ri-modo").value as PedidoRoteiro["modo"];
  const sel = document.getElementById("ri-cel") as HTMLSelectElement | null;
  /* ao trocar para Bênção, já fica a primeira da lista; ao voltar para Missa, "Sem bênção" */
  const primeira = +(BENCAOS.map((x, i) => [x.curto, i] as [string, number]).sort((a, c) => a[0].localeCompare(c[0], "pt-BR"))[0][1]);
  const bencao = modo !== pedido.modo ? (modo === "bencao" ? (pedido.bencao >= 0 ? pedido.bencao : primeira) : pedido.bencao) : sel ? +sel.value : -1;
  const missa = modo === "missa";
  const mudouDia = ehISO(data) && data !== pedido.data, mudouCel = bencao !== pedido.bencao || modo !== pedido.modo;
  const antes = JSON.stringify([pedido.ministerios, pedido.adoracao]);
  if (mudouDia) { const info = pedido.info, cores = pedido.colorido; pedido = { ...pedidoPadrao(data, bencao), modo, info, colorido: cores }; }
  pedido.bencao = bencao;
  pedido.missa = missa;
  pedido.modo = modo;
  const f = document.getElementById("ri-forma") as HTMLSelectElement | null;
  pedido.forma = mudouCel || !f ? formaPadrao(bencao, missa) : +f.value;
  if (!mudouDia) {
    pedido.vespera = (riCorpo.querySelector<HTMLInputElement>('input[name="ri-hora"]:checked')?.value ?? "0") === "1";
    pedido.prep = marcado("ri-prep", pedido.prep); pedido.missal = marcado("ri-missal", pedido.missal); pedido.ministerios = marcado("ri-min", pedido.ministerios);
    pedido.adoracao = marcado("ri-ado", pedido.adoracao); pedido.palio = marcado("ri-palio", pedido.palio);
  }
  pedido.avisos = marcado("ri-av", pedido.avisos);
  pedido.info = el<HTMLInputElement>("ri-info").value;
  pedido.colorido = (riCorpo.querySelector<HTMLInputElement>('input[name="ri-cor"]:checked')?.value ?? "1") === "1";
  if (mudouDia || mudouCel || antes !== JSON.stringify([pedido.ministerios, pedido.adoracao])) riCorpo.innerHTML = formRoteiroHTML(pedido, ctxPDF());
}
function abrirRoteiro(bencao = -1, data = ""): void {
  pedido = pedidoPadrao(ehISO(data) ? data : estado.calSel || hojeISO(), bencao);
  riCorpo.innerHTML = formRoteiroHTML(pedido, ctxPDF());
  ri.showModal();
}
function imprimirRoteiro(): void {
  const html = htmlImpressao(pedido, ctxPDF());
  /* imprime de um quadro escondido: a janela do aparelho oferece "Salvar como PDF" */
  const fr = document.createElement("iframe");
  fr.setAttribute("aria-hidden", "true");
  fr.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(fr);
  const doc = fr.contentDocument!;
  doc.open(); doc.write(html); doc.close();
  const ir = () => { try { fr.contentWindow!.focus(); fr.contentWindow!.print(); } catch { baixar(html, "text/html", nomeArquivo(pedido, ctxPDF()) + ".html"); } setTimeout(() => fr.remove(), 60000); };
  setTimeout(ir, 250);
}
ri.addEventListener("change", lerForm);
ri.addEventListener("input", (e) => { if ((e.target as HTMLElement).id === "ri-info") lerForm(); });
ri.addEventListener("click", (e) => {
  if (e.target === ri) { ri.close(); return; }
  /* os links do aviso ("Preparação do altar", "Ministérios") fecham a janela e levam à tela */
  if ((e.target as Element).closest("a[href]")) { ri.close(); return; }
  const b = (e.target as Element).closest<HTMLElement>("button");
  if (!b) return;
  const nadaMissa = pedido.missa && pedido.bencao < 0 && !pedido.prep && !pedido.missal && !pedido.ministerios;
  if ((b.dataset.riPdf || b.dataset.riCsv) && (nadaMissa || (!pedido.missa && pedido.bencao < 0))) {
    riCorpo.querySelector(".av-msg")?.remove();
    const m = document.createElement("p");
    m.className = "av-msg"; m.setAttribute("role", "status");
    m.textContent = nadaMissa ? "Marque o que vai no PDF: preparação do altar, roteiro do Missal ou Ministérios." : "Escolha a bênção que vai no PDF.";
    riCorpo.querySelector(".ri-ops")?.before(m);
    return;
  }
  if (b.dataset.riPdf) { lerForm(); imprimirRoteiro(); }
  else if (b.dataset.riCsv) { lerForm(); baixar(csvRoteiro(pedido, ctxPDF()), "text/csv;charset=utf-8", nomeArquivo(pedido, ctxPDF()) + ".csv"); }
});
el<HTMLButtonElement>("ri-x").addEventListener("click", () => ri.close());

/* Balãozinho do aviso de hoje, ao abrir o app: some sozinho ou no X (no X, só volta amanhã) */
function balaoAviso(): void {
  const hoje = hojeISO();
  const txt = balaoAvisoTexto(estado.avisos, hoje, ler<string | null>(CHAVE_BALAO_AVISO, null));
  if (!txt) return;
  const b = document.createElement("div");
  b.className = "instalar balao-aviso";
  b.setAttribute("role", "status");
  b.innerHTML = '<span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6"/><path d="M10 19a2 2 0 0 0 4 0"/></svg></span>' +
    '<div class="tx"><b>Avisos paroquiais</b><span></span></div><button type="button" class="inst-ok">Ver</button>' +
    '<button type="button" class="inst-x" aria-label="Fechar"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>';
  b.querySelector(".tx span")!.textContent = txt;
  document.body.appendChild(b);
  let relogio = 0;
  const some = () => { clearTimeout(relogio); b.classList.remove("on"); setTimeout(() => b.remove(), 350); };
  requestAnimationFrame(() => requestAnimationFrame(() => b.classList.add("on")));
  b.querySelector(".inst-x")!.addEventListener("click", () => { gravar(CHAVE_BALAO_AVISO, hoje); some(); });
  b.querySelector(".inst-ok")!.addEventListener("click", () => { gravar(CHAVE_BALAO_AVISO, hoje); some(); abrirAvisos(); });
  relogio = window.setTimeout(some, 15000);
}
setTimeout(balaoAviso, 1200);

/* ---------- Caixa do calendário ---------- */
function pintarCaixa(): void {
  const c = caixaHTML();
  cx.className = "cx cor-" + c.cor;
  cx.innerHTML = c.html;
}
let abriuCaixa: HTMLElement = diabox;
function abrirCaixa(this: HTMLElement | void): void {
  abriuCaixa = this instanceof HTMLElement ? this : diabox;
  estado.modalSel = estado.calSel;
  pintarCaixa();
  fundo.hidden = false;
  document.body.classList.add("travado");
  cx.querySelector<HTMLElement>("[data-fechar]")?.focus();
}
function fecharCaixa(): void {
  fundo.hidden = true;
  document.body.classList.remove("travado");
  abriuCaixa.focus();
}
diabox.addEventListener("click", abrirCaixa);
calBtn.addEventListener("click", abrirCaixa);
topoEsq.addEventListener("click", (e) => {
  if (rota() !== "inicio") return;
  e.preventDefault();
  document.querySelector(".sobre")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
});
fundo.addEventListener("click", (e) => {
  const alvo = e.target as HTMLElement;
  if (alvo === fundo) { fecharCaixa(); return; }
  const b = alvo.closest<HTMLElement>("[data-passo]");
  if (b) {
    const n = +b.dataset.passo!;
    estado.modalSel = n ? isoDe(mais(deISO(estado.modalSel), n)) : hojeISO();
    pintarCaixa();
    return;
  }
  if (alvo.closest("[data-fechar]")) { fecharCaixa(); return; }
  if (alvo.closest("[data-usar]")) {
    estado.calSel = estado.modalSel;
    estado.seguirHoje = estado.calSel === hojeISO();
    fecharCaixa();
    manter();
  }
});
fundo.addEventListener("change", (e) => {
  const alvo = e.target as HTMLInputElement;
  if (alvo && alvo.id === "dia" && ehISO(alvo.value)) { estado.modalSel = alvo.value; pintarCaixa(); }
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !fundo.hidden) fecharCaixa(); });

/* Vira o dia sozinho: confere a data ao voltar para o aplicativo e a cada minuto */
function conferirDia(): void {
  if (estado.seguirHoje && estado.calSel !== hojeISO() && fundo.hidden) manter();
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) conferirDia(); });
window.addEventListener("focus", conferirDia);
setInterval(conferirDia, 60000);

/* ---------- Toques dentro da tela ---------- */
function marcar(id: string, v: boolean): void {
  if (v) estado.marcados[id] = 1;
  else delete estado.marcados[id];
  gravar(CHAVE_OBJETOS, estado.marcados);
  manter();
}
view.addEventListener("change", (e) => {
  const alvo = e.target as HTMLInputElement;
  if (!alvo) return;
  if (alvo.dataset.obj) { marcar(alvo.dataset.obj, alvo.checked); return; }
  if (alvo.dataset.preside) { estado.corpo.bispo = +alvo.dataset.preside; gravar(CHAVE_CORPO, estado.corpo); manter(); return; }
  if (alvo.dataset.corpoT) { estado.corpo[alvo.dataset.corpoT] = alvo.checked ? 1 : 0; gravar(CHAVE_CORPO, estado.corpo); manter(); }
});
/* lembra se "Qual é a sequência correta?" está aberto, para não fechar ao marcar uma peça */
view.addEventListener("toggle", (e) => {
  const d = e.target as HTMLDetailsElement;
  if (d.dataset && d.dataset.seq) estado.seqCalice = d.open;
}, true);
view.addEventListener("keydown", (e) => {
  const g = (e.target as Element).closest?.<SVGGElement>("g[data-obj]");
  if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); marcar(g.dataset.obj!, !estado.marcados[g.dataset.obj!]); }
});
view.addEventListener("submit", (e) => {
  const form = (e.target as HTMLElement).closest<HTMLFormElement>("[data-igmr-ir]");
  if (!form) return;
  e.preventDefault();
  const n = +(form.querySelector<HTMLInputElement>("input")?.value || 0);
  if (n >= 1 && n <= 399) location.hash = "igmr-" + n;
});
view.addEventListener("click", (e) => {
  const alvo = e.target as Element;
  const info = alvo.closest<HTMLElement>("[data-glos]");
  if (info) { e.preventDefault(); abrirGlos(info.dataset.glos!); return; }
  const g = alvo.closest<SVGGElement>("g[data-obj]");
  if (g) { marcar(g.dataset.obj!, !estado.marcados[g.dataset.obj!]); return; }
  const zr = alvo.closest<HTMLButtonElement>("[data-zerar]");
  if (zr) {
    /* um toque só já zera */
    if (zr.dataset.zerar === "objetos") { estado.marcados = {}; gravar(CHAVE_OBJETOS, estado.marcados); }
    else {
      const c = { ...estado.corpo };
      for (const k of Object.keys(c)) c[k] = 0;
      estado.corpo = c;
      gravar(CHAVE_CORPO, estado.corpo);
    }
    manter();
    return;
  }
  if (alvo.closest("[data-limpar]")) { estado.marcados = {}; gravar(CHAVE_OBJETOS, estado.marcados); manter(); return; }
  let b = alvo.closest<HTMLElement>("[data-corpo]");
  if (b) {
    const k = b.dataset.corpo!, lim = MIN.contagens.find((f) => f.id === k)?.max ?? 0;
    estado.corpo[k] = Math.max(0, Math.min(lim, estado.corpo[k] + +b.dataset.d!));
    gravar(CHAVE_CORPO, estado.corpo);
    manter();
    return;
  }
  b = alvo.closest<HTMLElement>("[data-mes]");
  if (b) { estado.mesSel = +b.dataset.mes!; manter(); return; }
  if (alvo.closest("[data-ri-abrir]")) { abrirRoteiro(); return; }
  b = alvo.closest<HTMLElement>("[data-ri-bencao]");
  if (b) { abrirRoteiro(+b.dataset.riBencao!); return; }
  b = alvo.closest<HTMLElement>("[data-forma]");
  if (b) { estado.formaSel = +b.dataset.forma!; manter(); return; }
  b = alvo.closest<HTMLElement>("[data-rmapa]");
  if (b) { estado.ritualMapa = +b.dataset.rmapa!; manter(); return; }
  b = alvo.closest<HTMLElement>("[data-mapa]");
  if (b) { estado.mapaSel = +b.dataset.mapa!; manter(); return; }
  b = alvo.closest<HTMLElement>("[data-go]");
  if (b) {
    const alvoGo = document.getElementById(b.dataset.go!);
    if (alvoGo) {
      const top = alvoGo.getBoundingClientRect().top + window.scrollY - 170;
      window.scrollTo({ top, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  }
});

/* ---------- Ajuda do Céu (chat guiado com o conteúdo do app) ---------- */
const ast = montarAssistente({
  ...CONFIG_PRAESTO,
  aoAgir(acao) {
    if (acao.startsWith("glos:")) abrirGlos(acao.slice(5));
    else if (acao === "avisos") abrirAvisos();
    else if (acao.startsWith("roteiro:")) abrirRoteiro(-1, acao.slice(8));
    else if (acao.startsWith("busca:")) {
      if (location.hash !== "#roteiro") { buscaPendente = acao.slice(6); location.hash = "roteiro"; }
      else { busca.value = acao.slice(6); render(); }
      window.scrollTo(0, 0);
    }
  },
});
/* a IGMR e o índice do Missal chegam depois: quando chegarem, o assistente passa a procurar neles também */
ast.botao.addEventListener("click", () => { if (!dadosGrandesProntos()) carregarDadosGrandes().then(ast.renovar).catch(() => {}); });

render();

/* ---------- Funcionamento sem internet ---------- */
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  window.addEventListener("load", () => {
    /* versão nova publicada: o service worker novo assume e a página recarrega uma vez, sozinha */
    const tinha = !!navigator.serviceWorker.controller;
    let recarregou = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (tinha && !recarregou) { recarregou = true; location.reload(); } });
    navigator.serviceWorker.register("sw.js").then((r) => r.update()).catch(() => {});
    /* apaga o cache da versão antiga (praesto-v1 ... v14), que guardava o index.html inteiro */
    if ("caches" in window) caches.keys().then((ks) => ks.filter((k) => /^praesto-v\d+$/.test(k)).forEach((k) => caches.delete(k))).catch(() => {});
  });
}

/* Balãozinho "Instalar o app" (só no navegador, nunca no app já instalado) */
ligarInstalar("Praesto Sum");
