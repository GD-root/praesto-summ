/* Assistente do app (no Praesto Sum, a "Ajuda do Céu"): um chat guiado que responde só com o conteúdo do próprio app (sem inteligência artificial,
   sem internet). A pessoa toca numa pergunta pronta ou escreve palavras; o assistente procura no índice
   do app e mostra as fichas com o botão para abrir a tela certa. Quando não acha, sugere palavras
   parecidas e temas próximos. O mesmo arquivo serve ao Praesto Sum e ao Veritas in Caritate. */

export interface Achado {
  /** tipo, mostrado em letras pequenas acima do título (ex.: "Bênção", "Ficha") */
  tipo: string;
  titulo: string;
  resumo?: string;
  /** página do Missal, quando houver */
  pag?: string;
  /** endereço da tela que abre ao tocar (ex.: "#bencaos") */
  href?: string;
  /** texto a mais em que procurar, sem aparecer (ex.: referências bíblicas) */
  busca?: string;
  /** ação especial tratada pelo app (ex.: "glos:calice" abre a janela do objeto) */
  acao?: string;
}

export interface Resposta {
  texto: string;
  achados?: Achado[];
  /** frase depois dos cartões */
  depois?: string;
  /** true na despedida: a janela fecha sozinha logo depois */
  fim?: boolean;
  chips?: string[];
}

export interface ConfigAssistente {
  /** nome do app, usado no cabeçalho */
  app: string;
  /** nome do assistente (ex.: "Ajuda do Céu") */
  nome: string;
  /** frase embaixo do nome, no topo da conversa */
  subtitulo: string;
  /** imagem redonda do assistente, em public/ */
  rosto: string;
  /** primeira mensagem; padrão "Salve Maria! Como posso te ajudar?..." */
  saudacao?: string;
  /** despedida, quando a pessoa agradece ou diz que achou */
  despedida: string;
  /** perguntas prontas mostradas depois da saudação */
  chips: string[];
  /** temas sugeridos quando nada é encontrado */
  temas: string[];
  /** todas as entradas em que procurar (montado só na primeira pergunta) */
  indice: () => Achado[];
  /** respostas especiais (ex.: "liturgia de hoje"); null para seguir para a busca */
  especial?: (q: string, n: string) => Resposta | null;
  /** busca completa do app, para "ver todos os resultados": um endereço ("#...") ou uma ação para aoAgir */
  buscaHref?: (q: string) => string;
  /** chamado quando a pessoa toca num achado com ação especial */
  aoAgir?: (acao: string) => void;
  /** recados ao abrir a conversa, depois da saudação (ex.: aviso pendente, a próxima Missa de domingo) */
  aoAbrir?: () => Resposta[];
  /** antes da despedida: um último lembrete (ex.: "não esqueça do aviso"); null para despedir direto */
  antesDeSair?: () => Resposta | null;
}

/* ---------------- texto ---------------- */
export function normal(s: string): string {
  return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w\s]/g, " ").replace(/\s+/g, " ").trim();
}
function esc(s: string): string {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

const VAZIAS = new Set(("a o e as os um uma uns umas de da do das dos em na no nas nos por pra pro para com sem que qual quais quem " +
  "como onde quando porque por que pq e eh ser sao foi tem ter ha isso esse essa este esta isto aquele aquela me te se voce vc eu " +
  "meu minha seu sua ao aos nao sim mais muito pouco algo alguma algum sobre quero queria gostaria saber preciso posso pode dizer " +
  "explica explicar fala falar mostra mostrar diz achar encontrar procurar onde fica ficam igreja catolica catolico dia dias hora vez").split(" "));

/** Palavra reduzida, para "bênçãos" achar "bênção" e "santos" achar "santo". */
function raiz(t: string): string {
  if (t.length < 5) return t;
  if (t.length >= 6 && /(oes|aes|aos|ao)$/.test(t)) return t.replace(/(oes|aes|aos|ao)$/, "");
  /* palavras longas valem pelo começo: "preparar" acha "preparado" e "preparação" */
  if (t.length >= 7) return t.slice(0, Math.max(6, t.length - 3));
  return t.replace(/ais$/, "al").replace(/s$/, "");
}

/** Palavras que contam na pergunta (sem "o", "de", "qual"...). */
/* jeitos comuns de dizer a mesma coisa */
const SINONIMOS: [RegExp, string][] = [
  [/\bnossa senhora\b|\bnsa? sra?\b|\bvirgem maria\b|\bmae de deus\b/g, "maria"],
  [/\bhostia(s)?\b/g, "hostia"],
  [/\bpadres? (nao )?(pode(m)? )?(se )?casa(m|r)?\b/g, "celibato"],
  [/\bcoroinha(s)?\b/g, "coroinha"],
];
function palavras(q: string): string[] {
  let n = normal(q);
  for (const [re, por] of SINONIMOS) n = n.replace(re, por);
  return n.split(" ").filter((t) => t.length > 1 && !VAZIAS.has(t));
}
function termos(q: string): string[] {
  return [...new Set(palavras(q).map(raiz))];
}

/** Distância entre duas palavras (quantas letras trocar), para sugerir "você quis dizer". */
function distancia(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const v = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let ant = v[0];
    v[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = v[j];
      v[j] = Math.min(v[j] + 1, v[j - 1] + 1, ant + (a[i - 1] === b[j - 1] ? 0 : 1));
      ant = t;
    }
  }
  return v[b.length];
}

/* ---------------- procura ---------------- */
interface Entrada { a: Achado; t: string; k: string; x: string }

export function criarProcura(indice: () => Achado[]) {
  let E: Entrada[] | null = null;
  let vocab: string[] = [];
  const montar = () => {
    if (E) return E;
    E = indice().map((a) => ({ a, t: " " + normal(a.titulo) + " ", k: " " + normal(a.tipo) + " ", x: " " + normal((a.resumo || "") + " " + (a.busca || "")) + " " }));
    const v = new Set<string>();
    E.forEach((e) => e.t.split(" ").forEach((w) => { if (w.length >= 4 && !VAZIAS.has(w)) v.add(w); }));
    vocab = [...v];
    return E;
  };
  /** Achados em ordem: quem tem mais palavras da pergunta, e no título, vem primeiro. */
  const procurar = (q: string, solto = false): Achado[] => {
    const ts = termos(q);
    if (!ts.length) return [];
    const precisa = solto ? 1 : ts.length <= 3 ? ts.length : Math.ceil(ts.length * 0.7);
    /* palavras curtas (como "II" ou "fé") só valem inteiras; as outras valem também como começo de palavra */
    const tem = (txt: string, t: string) => (t.length <= 3 ? txt.includes(" " + t + " ") : txt.includes(" " + t) || (t.length >= 6 && txt.includes(t)));
    const lista = montar();
    /* palavra rara vale mais que palavra comum ("natal" pesa mais que "bênção") */
    const peso = ts.map((t) => { const q = lista.filter((e) => tem(e.t, t) || tem(e.k, t)).length; return 1 + Math.log((lista.length + 1) / (q + 1)); });
    return lista
      .map((e) => {
        let n = 0, p = 0;
        ts.forEach((t, i) => {
          if (tem(e.t, t)) { n++; p += (e.t.includes(" " + t + " ") ? 5 : 4) * peso[i]; }
          else if (tem(e.k, t)) { n++; p += 2 * peso[i]; }
          else if (tem(e.x, t)) { n++; p += peso[i]; }
        });
        return { e, n, p };
      })
      .filter((r) => r.n >= precisa)
      .sort((a, b) => (solto ? b.p - a.p || b.n - a.n : b.n - a.n || b.p - a.p) || a.e.a.titulo.length - b.e.a.titulo.length)
      .map((r) => r.e.a);
  };
  /** Palavras do app parecidas com as que a pessoa escreveu (para quando nada é encontrado). */
  const parecidas = (q: string): string[] => {
    montar();
    const out: string[] = [];
    for (const t of palavras(q)) {
      if (t.length < 4) continue;
      let melhor = "", d = 9;
      for (const w of vocab) {
        const k = distancia(t, w);
        if (k < d || (k === d && w.length < melhor.length)) { d = k; melhor = w; }
      }
      if (melhor && d > 0 && d <= (t.length >= 7 ? 2 : 1)) out.push(melhor);
    }
    return out;
  };
  /** Monta o índice de novo (quando chegam dados que antes não estavam carregados). */
  const renovar = () => { E = null; };
  return { procurar, parecidas, renovar };
}

/* ---------------- tela ---------------- */
const ENVIAR = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12l16-8-6 16-2.5-6.5z"/></svg>';
const SAUDACOES = /^(oi+|ola|ola+|opa|bom dia|boa tarde|boa noite|salve maria|salve|e ai|tudo bem|hey|eae)( .*)?$/;
const AGRADECE = /^(obrigad[oa]|obg|valeu|vlw|deus (te|lhe) pague|amem|muito obrigad[oa])( .*)?$/;
const MAX = 4;

export function montarAssistente(cfg: ConfigAssistente): { abrir: () => void; botao: HTMLButtonElement; renovar: () => void } {
  const { procurar, parecidas, renovar } = criarProcura(cfg.indice);
  const ROSTO = cfg.rosto;

  const botao = document.createElement("button");
  botao.type = "button";
  botao.className = "ast-btn";
  botao.setAttribute("aria-haspopup", "dialog");
  botao.setAttribute("aria-label", cfg.nome + ": tire suas dúvidas com o assistente do app");
  botao.innerHTML = `<img src="${ROSTO}" alt="" width="56" height="56"><span>${esc(cfg.nome)}</span>`;

  const dlg = document.createElement("dialog");
  dlg.className = "ast";
  dlg.setAttribute("aria-labelledby", "ast-tit");
  dlg.innerHTML =
    `<div class="ast-top"><img src="${ROSTO}" alt="" width="40" height="40"><div><h2 id="ast-tit">${esc(cfg.nome)}</h2><small>${esc(cfg.subtitulo)}</small></div>` +
    '<button type="button" class="ast-x" aria-label="Fechar">×</button></div>' +
    '<div class="ast-msgs" role="log" aria-live="polite"></div>' +
    `<form class="ast-form"><input type="text" enterkeyhint="send" autocomplete="off" placeholder="Escreva sua dúvida ou uma palavra…" aria-label="Sua dúvida"><button type="submit" aria-label="Enviar">${ENVIAR}</button></form>`;
  document.body.append(botao, dlg);

  const msgs = dlg.querySelector<HTMLElement>(".ast-msgs")!;
  const form = dlg.querySelector<HTMLFormElement>(".ast-form")!;
  const campo = form.querySelector("input")!;
  const devagar = !matchMedia("(prefers-reduced-motion: reduce)").matches;

  const rolar = () => { msgs.scrollTop = msgs.scrollHeight; };

  function chipsHTML(lista: string[]): string {
    return lista.length ? '<div class="ast-chips">' + lista.map((c) => `<button type="button" class="ast-chip" data-q="${esc(c)}">${esc(c)}</button>`).join("") + "</div>" : "";
  }

  function cartao(a: Achado): string {
    const corpo = `<span class="ast-tipo">${esc(a.tipo)}</span><b>${esc(a.titulo)}</b>` +
      (a.resumo ? `<span class="ast-resumo">${esc(a.resumo)}</span>` : "") +
      `<span class="ast-ir">${a.pag ? `<i>p. ${esc(a.pag)}</i>` : ""}${a.href || a.acao ? "Abrir ›" : ""}</span>`;
    if (a.acao) return `<button type="button" class="ast-card" data-acao="${esc(a.acao)}">${corpo}</button>`;
    if (a.href) return `<a class="ast-card" href="${esc(a.href)}">${corpo}</a>`;
    return `<div class="ast-card">${corpo}</div>`;
  }

  function dizer(r: Resposta): void {
    const el = document.createElement("div");
    el.className = "ast-msg bot";
    el.innerHTML = `<img src="${ROSTO}" alt="" width="30" height="30"><div class="ast-bal"><p>${r.texto}</p>` +
      (r.achados && r.achados.length ? '<div class="ast-cards">' + r.achados.map(cartao).join("") + "</div>" : "") +
      (r.depois ? `<p class="ast-depois">${r.depois}</p>` : "") + chipsHTML(r.chips || []) + "</div>";
    msgs.append(el);
    /* a resposta aparece a partir do começo, para ler de cima para baixo */
    const antes = el.previousElementSibling as HTMLElement | null;
    msgs.scrollTop = Math.max(0, (antes && antes.classList.contains("eu") ? antes : el).offsetTop - msgs.offsetTop - 8);
  }

  function pessoa(t: string): void {
    const el = document.createElement("div");
    el.className = "ast-msg eu";
    el.innerHTML = `<div class="ast-bal">${esc(t)}</div>`;
    msgs.append(el);
    rolar();
  }

  let lembrou = false;
  /** A resposta do assistente para o que a pessoa escreveu. */
  function responder(q: string): Resposta {
    const n = normal(q);
    if (!n) return { texto: "Pode escrever sua dúvida, ou tocar numa das perguntas abaixo.", chips: cfg.chips };
    if (SAUDACOES.test(n) && termos(n.replace(SAUDACOES, "")).length === 0)
      return { texto: "Salve Maria! Estou aqui para ajudar. Sobre o que você quer saber?", chips: cfg.chips };
    if (/^(quero ver outros temas|outros temas|temas|menu|ajuda|opcoes|o que voce sabe)$/.test(n))
      return { texto: "Posso ajudar com estes assuntos. Toque num deles ou escreva sua dúvida:", chips: [...cfg.chips, ...cfg.temas] };
    if (AGRADECE.test(n) || /^sim( era isso)?$/.test(n) || /^(ja vi|tudo certo)( obrigad[oa])?$/.test(n)) {
      /* antes de se despedir, lembra uma vez do que está pendente */
      const lem = !lembrou && cfg.antesDeSair ? cfg.antesDeSair() : null;
      if (lem) { lembrou = true; return lem; }
      return { texto: cfg.despedida, fim: true };
    }
    if (/^nao( era isso)?$/.test(n))
      return { texto: "Tudo bem! Tente escrever com outras palavras, ou veja se algum destes temas ajuda:", chips: cfg.temas };
    const esp = cfg.especial && cfg.especial(q, n);
    if (esp) return esp;
    const r = procurar(q);
    if (r.length) {
      const alvo = r.length > MAX && cfg.buscaHref ? cfg.buscaHref(q) : "";
      const rot = `Ver todos os ${r.length} resultados ›`;
      const mais = !alvo ? "" : alvo.startsWith("#") ? ` <a class="ast-todos" href="${esc(alvo)}">${rot}</a>` : ` <button type="button" class="ast-todos" data-acao="${esc(alvo)}">${rot}</button>`;
      return {
        texto: r.length === 1 ? "Encontrei o que você procura!" + mais
          : r.length <= MAX ? "Encontrei isto para você:" + mais
          : "Separei para você as respostas mais próximas da sua pergunta:" + mais,
        depois: "Era isso que você procurava?",
        chips: ["Sim, era isso!", "Não era isso"],
        achados: r.slice(0, MAX),
      };
    }
    const p = parecidas(q);
    if (p.length) {
      const sugestao = palavras(q).map((w) => p.find((x) => distancia(w, x) <= 2) || w).join(" ");
      const achouSugestao = procurar(sugestao).length > 0;
      if (achouSugestao) return { texto: "Não encontrei exatamente isso. Você quis dizer…", chips: [sugestao, "Não era isso"] };
    }
    const perto = termos(q).length >= 2 ? procurar(q, true) : [];
    if (perto.length)
      return { texto: "Não encontrei exatamente isso, mas talvez seja um destes:", achados: perto.slice(0, MAX), depois: "Era isso que você procurava?", chips: ["Sim, era isso!", "Não era isso"] };
    return {
      texto: "Não encontrei isso no app. Tente com outras palavras, ou veja se algum destes temas ajuda:",
      chips: cfg.temas,
    };
  }

  /** Responde e, se for a despedida, fecha a janela depois de dar tempo de ler. */
  function concluir(r: Resposta): void {
    dizer(r);
    if (r.fim) { campo.disabled = true; setTimeout(() => dlg.close(), 3200); }
  }

  function perguntar(q: string): void {
    const t = q.trim();
    if (!t || campo.disabled) return;
    pessoa(t);
    campo.value = "";
    if (!devagar) { concluir(responder(t)); return; }
    const dig = document.createElement("div");
    dig.className = "ast-msg bot";
    dig.innerHTML = `<img src="${ROSTO}" alt="" width="30" height="30"><div class="ast-bal ast-dig" aria-label="Digitando"><i></i><i></i><i></i></div>`;
    msgs.append(dig);
    rolar();
    setTimeout(() => { dig.remove(); concluir(responder(t)); }, 450);
  }

  function abrir(): void {
    if (!msgs.childElementCount) {
      const recados = cfg.aoAbrir ? cfg.aoAbrir() : [];
      dizer({ texto: cfg.saudacao || "Salve Maria! Como posso te ajudar? Escreva sua dúvida ou toque numa das perguntas abaixo.", chips: recados.length ? [] : cfg.chips });
      recados.forEach((r, i) => dizer(i === recados.length - 1 ? { ...r, chips: [...new Set([...(r.chips || []), ...cfg.chips.slice(0, 4)])].slice(0, 5) } : r));
      msgs.scrollTop = 0;
    }
    dlg.showModal();
    if (matchMedia("(pointer: fine)").matches) campo.focus();
  }

  botao.addEventListener("click", abrir);
  /* toda vez que a janela fecha, a conversa recomeça do zero na próxima vez (nada fica guardado) */
  dlg.addEventListener("close", () => { msgs.innerHTML = ""; campo.value = ""; campo.disabled = false; lembrou = false; });
  dlg.querySelector(".ast-x")!.addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", (e) => {
    const alvo = e.target as HTMLElement;
    if (alvo === dlg) { dlg.close(); return; } /* toque fora da janela */
    const chip = alvo.closest<HTMLElement>("[data-q]");
    if (chip) { perguntar(chip.dataset.q || ""); return; }
    const acao = alvo.closest<HTMLElement>("[data-acao]");
    if (acao) { dlg.close(); cfg.aoAgir?.(acao.dataset.acao || ""); return; }
    if (alvo.closest("a[href]")) dlg.close();
  });
  form.addEventListener("submit", (e) => { e.preventDefault(); perguntar(campo.value); });

  return { abrir, botao, renovar };
}
