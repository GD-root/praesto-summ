/* Avisos e anotações: o que a equipe precisa lembrar para um dia (ex.: "o padre pediu a caldeirinha
   para a aspersão") ou anotações gerais, sem data. Ficam só neste aparelho, e há cópia de segurança em arquivo. */
import { dataMedia, deISO, ehISO } from "./liturgia/datas";
import { esc } from "./util/html";

export const CHAVE_AVISOS = "praesto-avisos";

export interface Aviso {
  id: string;
  /** AAAA-MM-DD, ou "" para anotação geral */
  data: string;
  texto: string;
  /** "HH:MM": hora do lembrete no calendário (sem hora = 08:00) */
  hora?: string;
  /** concluído: sai dos avisos paroquiais, do balão e do número no botão */
  feito?: boolean;
}

export const HORA_PADRAO = "08:00";
export function ehHora(v: unknown): v is string {
  return typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
}

export function novoId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/** Avisos de um dia. */
export function avisosDoDia(lista: Aviso[], iso: string): Aviso[] {
  return lista.filter((a) => a.data === iso && !a.feito);
}

/** Avisos ainda não concluídos, do mais urgente ao menos urgente: atrasados, hoje, próximos e, por fim, as anotações sem data. */
export function pendentes(lista: Aviso[]): Aviso[] {
  const abertos = lista.filter((a) => !a.feito);
  const comData = abertos.filter((a) => a.data).sort((a, b) => a.data.localeCompare(b.data) || (a.hora || "").localeCompare(b.hora || ""));
  return comData.concat(abertos.filter((a) => !a.data));
}

/** Situação de um aviso aberto, para o destaque: atrasado, hoje, amanhã, próximo ou sem data. */
export function situacao(a: Aviso, hoje: string): "atrasado" | "hoje" | "amanha" | "proximo" | "geral" {
  if (!a.data) return "geral";
  if (a.data < hoje) return "atrasado";
  if (a.data === hoje) return "hoje";
  const d = deISO(hoje);
  d.setUTCDate(d.getUTCDate() + 1);
  return a.data === d.toISOString().slice(0, 10) ? "amanha" : "proximo";
}

/** Rótulo curto do aviso fixado no alto. */
export function rotuloFixo(a: Aviso, hoje: string): string {
  const s = situacao(a, hoje);
  const h = a.hora && ehHora(a.hora) ? " às " + a.hora : "";
  if (s === "atrasado") return "Pendente desde " + dataMedia(deISO(a.data)).replace(/^[^,]+, /, "");
  if (s === "hoje") return "Hoje" + h;
  if (s === "amanha") return "Amanhã" + h;
  if (s === "proximo") return rotuloAviso(a.data, hoje);
  return "Anotação";
}

/** Aviso fixado no alto de todas as telas, enquanto houver algum pendente. Vazio se não houver. */
export function avisoFixoHTML(lista: Aviso[], hoje: string, fotos: Record<string, string> = {}): string {
  const p = pendentes(lista);
  if (!p.length) return "";
  const a = p[0], s = situacao(a, hoje), resto = p.length - 1;
  return '<button type="button" class="av-fixo ' + s + '" data-avisos="1" aria-haspopup="dialog" aria-label="Aviso pendente: ' + esc(a.texto.slice(0, 120)) +
    (resto ? ". Há mais " + resto + (resto > 1 ? " avisos pendentes" : " aviso pendente") : "") + '. Toque para abrir os avisos">' +
    '<span class="af-topo">' + ICONE_SINO + '<b>' + esc(rotuloFixo(a, hoje)) + "</b>" + (resto ? '<i class="af-mais">+' + resto + "</i>" : "") + "</span>" +
    '<span class="af-texto">' + esc(a.texto.replace(/\s+/g, " ").trim()) + "</span>" + miniatura(a.id, fotos, "af-foto") +
    '<small class="af-dica">Toque para ver, concluir ou acrescentar um aviso</small></button>';
}

/** Próximos (do mais perto ao mais longe), gerais e os que já passaram (do mais recente). */
export function separar(lista: Aviso[], hoje: string): { proximos: Aviso[]; gerais: Aviso[]; passados: Aviso[]; feitos: Aviso[] } {
  const abertos = lista.filter((a) => !a.feito);
  const proximos = abertos.filter((a) => a.data && a.data >= hoje).sort((a, b) => a.data.localeCompare(b.data));
  const gerais = abertos.filter((a) => !a.data);
  const passados = abertos.filter((a) => a.data && a.data < hoje).sort((a, b) => b.data.localeCompare(a.data));
  const feitos = lista.filter((a) => a.feito).sort((a, b) => (b.data || "").localeCompare(a.data || ""));
  return { proximos, gerais, passados, feitos };
}

export function rotuloAviso(iso: string, hoje: string): string {
  if (!iso) return "Anotação geral";
  if (iso === hoje) return "Hoje";
  const d = dataMedia(deISO(iso));
  return d.charAt(0).toUpperCase() + d.slice(1);
}

/** Lê uma cópia de segurança. Devolve null se o arquivo não for uma cópia válida. */
export function lerCopia(txt: string): Aviso[] | null {
  try {
    const j = JSON.parse(txt) as { app?: string; avisos?: unknown };
    if (j.app !== "praesto-sum" || !Array.isArray(j.avisos)) return null;
    const ok = j.avisos.filter((a): a is Aviso => !!a && typeof (a as Aviso).id === "string" && typeof (a as Aviso).texto === "string" &&
      typeof (a as Aviso).data === "string" && ((a as Aviso).data === "" || ehISO((a as Aviso).data)));
    return ok.map((a) => {
      const x: Aviso = { id: a.id, data: a.data, texto: a.texto.slice(0, 2000) };
      if (ehHora(a.hora)) x.hora = a.hora;
      if (a.feito === true) x.feito = true;
      return x;
    });
  } catch {
    return null;
  }
}

export function fazerCopia(lista: Aviso[], hoje: string, fotos: Record<string, string> = {}): string {
  const f: Record<string, string> = {};
  for (const a of lista) if (ehFoto(fotos[a.id])) f[a.id] = fotos[a.id];
  return JSON.stringify({ app: "praesto-sum", tipo: "avisos", gerado: hoje, avisos: lista, fotos: f }, null, 1);
}

export function ehFoto(v: unknown): v is string {
  return typeof v === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v);
}
/** Fotos de uma cópia de segurança (só as válidas). */
export function lerFotosCopia(txt: string): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    const j = JSON.parse(txt) as { app?: string; fotos?: Record<string, unknown> };
    if (j.app !== "praesto-sum" || !j.fotos || typeof j.fotos !== "object") return out;
    for (const k of Object.keys(j.fotos)) if (ehFoto(j.fotos[k])) out[k] = j.fotos[k] as string;
  } catch { /* cópia sem fotos */ }
  return out;
}
function miniatura(id: string, fotos: Record<string, string>, cls: string): string {
  return ehFoto(fotos[id]) ? '<img class="' + cls + '" src="' + fotos[id] + '" alt="Foto do aviso: toque para ampliar" data-ver-foto="' + esc(id) + '">' : "";
}

/** Junta a cópia com o que já existe: o mesmo aviso (mesmo id) não se repete. */
export function juntar(atual: Aviso[], copia: Aviso[]): Aviso[] {
  const ids = new Set(atual.map((a) => a.id));
  return atual.concat(copia.filter((a) => !ids.has(a.id)));
}

/* ---------- Lembrete no calendário do celular ---------- */
function tituloEvento(a: Aviso): string {
  const t = a.texto.replace(/\s+/g, " ").trim();
  return "Praesto Sum: " + (t.length > 60 ? t.slice(0, 57).trimEnd() + "…" : t);
}
/** "2026-12-13" + "08:00" → ["20261213T080000", "20261213T083000"] (hora local, 30 min) */
function intervalo(a: Aviso): [string, string] {
  const h = ehHora(a.hora) ? a.hora : HORA_PADRAO;
  const d = a.data.replace(/-/g, "");
  const [hh, mm] = h.split(":").map(Number);
  const fim = hh * 60 + mm + 30;
  const p = (n: number) => String(n).padStart(2, "0");
  const fimTxt = fim >= 1440 ? d + "T235900" : d + "T" + p(Math.floor(fim / 60)) + p(fim % 60) + "00";
  return [d + "T" + p(hh) + p(mm) + "00", fimTxt];
}
function escICS(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}
/** quebra as linhas longas, como pede o formato do calendário (máx. 75 caracteres) */
function dobrar(l: string): string {
  const out: string[] = [];
  let r = l;
  while (r.length > 74) { out.push(r.slice(0, 74)); r = " " + r.slice(74); }
  out.push(r);
  return out.join("\r\n");
}
/** Arquivo .ics com alarme na hora do lembrete (iPhone, Mac e outros calendários). */
export function icsDoAviso(a: Aviso, carimbo: string): string {
  const [ini, fim] = intervalo(a);
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Praesto Sum//Avisos//PT", "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
    "UID:" + a.id + "@praesto-sum", "DTSTAMP:" + carimbo, "DTSTART:" + ini, "DTEND:" + fim,
    "SUMMARY:" + escICS(tituloEvento(a)), "DESCRIPTION:" + escICS(a.texto),
    "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + escICS(tituloEvento(a)), "TRIGGER:PT0M", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR"].map(dobrar).join("\r\n") + "\r\n";
}
/** Link que abre o Google Agenda com o evento preenchido (Android e computador). */
export function linkGoogleAgenda(a: Aviso): string {
  const [ini, fim] = intervalo(a);
  return "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(tituloEvento(a)) +
    "&dates=" + ini + "/" + fim + "&details=" + encodeURIComponent(a.texto);
}

/* ---------- Balão do aviso ao abrir o app ---------- */
export const CHAVE_BALAO_AVISO = "praesto-avisos-balao";
/** Texto do balão: o aviso de hoje (ou quantos são). Vazio se não houver ou se já foi fechado hoje. */
export function balaoAvisoTexto(lista: Aviso[], hoje: string, fechadoEm: string | null): string {
  if (fechadoEm === hoje) return "";
  const a = avisosDoDia(lista, hoje);
  if (!a.length) return "";
  if (a.length > 1) return a.length + " avisos para hoje. Toque em Ver para conferir.";
  const t = a[0].texto.replace(/\s+/g, " ").trim();
  return t.length > 110 ? t.slice(0, 107).trimEnd() + "…" : t;
}

const ICONE_SINO = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6"/><path d="M10 19a2 2 0 0 0 4 0"/></svg>';
const ICONE_OK = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const ICONE_CAMERA = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
const ICONE_AVISO = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h11l3 3v13H5z"/><path d="M8 10h8M8 14h8M8 18h5"/></svg>';

/** Caixa "Aviso para este dia" no início e na Preparação. Vazio se não houver. */
export function avisoDiaHTML(lista: Aviso[], iso: string, _hoje: string, fotos: Record<string, string> = {}): string {
  const a = avisosDoDia(lista, iso);
  if (!a.length) return "";
  return '<button type="button" class="aviso-dia" data-avisos="1">' + ICONE_AVISO + '<span class="txt"><b>Avisos paroquiais</b>' +
    a.map((x) => '<span class="ad-item"><span>' + esc(x.texto) + "</span>" + miniatura(x.id, fotos, "ad-foto") + "</span>").join("") + "</span></button>";
}

/** Conteúdo da janela: formulário e lista. */
export function janelaAvisosHTML(lista: Aviso[], hoje: string, dataPadrao: string, editando?: Aviso, fotos: Record<string, string> = {}, fotoForm: string | null = null): string {
  const e = editando;
  const semData = e ? !e.data : false;
  let h = '<form class="av-form" id="av-form">' +
    '<label class="av-rot" for="av-texto">' + (e ? "Editar anotação" : "O que precisa lembrar?") + "</label>" +
    '<textarea id="av-texto" rows="3" maxlength="2000" required placeholder="Ex.: o padre pediu a caldeirinha com água benta para a aspersão.">' + (e ? esc(e.texto) : "") + "</textarea>" +
    '<div class="av-linha"><input type="date" id="av-data" aria-label="Para qual dia" value="' + (semData ? "" : e ? e.data : dataPadrao) + '"' + (semData ? " disabled" : "") + ">" +
    '<label class="av-sem"><input type="checkbox" id="av-sem"' + (semData ? " checked" : "") + "> Sem data</label></div>" +
    '<div class="av-foto-form">' + (ehFoto(fotoForm) ? '<img src="' + fotoForm + '" alt="Foto escolhida" class="av-prev">' +
      '<button type="button" class="av-bt" data-av-sem-foto="1">Remover foto</button>' : "") +
      '<label class="av-bt foto">' + ICONE_CAMERA + (ehFoto(fotoForm) ? "Trocar foto" : "Adicionar foto") + '<input type="file" accept="image/*" data-av-foto="1" hidden></label></div>' +
    '<div class="av-linha av-hora"><label for="av-hora">Lembrar às</label><input type="time" id="av-hora" value="' + (e && ehHora(e.hora) ? e.hora : HORA_PADRAO) + '"' + (semData ? " disabled" : "") + "></div>" +
    '<div class="av-linha">' + (e ? '<button type="button" class="btn" data-av-cancelar="1">Cancelar</button>' : "") +
    '<button type="submit" class="btn pri">' + (e ? "Salvar alteração" : "Salvar") + "</button></div></form>";
  const s = separar(lista, hoje);
  /* o aviso que está fixado no alto da tela ganha a marcação mais forte */
  const fixo = pendentes(lista)[0];
  const marca = (a: Aviso): string => {
    if (a.feito) return "";
    const st = situacao(a, hoje);
    return (a === fixo ? " fixo" : "") + (st === "atrasado" || st === "hoje" || st === "amanha" ? " forte " + st : "");
  };
  const selo = (a: Aviso): string => {
    if (a.feito) return "";
    const st = situacao(a, hoje);
    const t = a === fixo ? "No alto da tela" : st === "atrasado" ? "Pendente" : st === "hoje" ? "Hoje" : st === "amanha" ? "Amanhã" : "";
    return t ? '<span class="av-selo">' + t + "</span>" : "";
  };
  const bloco = (titulo: string, xs: Aviso[], cls = "") => xs.length ? (titulo ? '<p class="eyebrow">' + titulo + "</p>" : "") + '<div class="av-lista' + cls + '">' + xs.map((a) =>
    '<div class="av-item' + marca(a) + '">' + selo(a) + (a.data ? '<span class="av-data">' + esc(rotuloAviso(a.data, hoje)) + "</span>" : "") + "<p>" + esc(a.texto) + "</p>" + miniatura(a.id, fotos, "av-mini") + '<span class="av-acoes">' +
    (a.feito ? '<button type="button" class="av-bt" data-av-reabrir="' + esc(a.id) + '">Reabrir</button>'
      : '<button type="button" class="av-bt ok" data-av-concluir="' + esc(a.id) + '">' + ICONE_OK + "Concluído</button>") +
    (!a.feito && a.data && a.data >= hoje ? '<button type="button" class="av-bt cal" data-av-cal="' + esc(a.id) + '">' + ICONE_SINO + "Lembrar às " + esc(ehHora(a.hora) ? a.hora : HORA_PADRAO) + "</button>" : "") +
    '<button type="button" class="av-bt" data-av-editar="' + esc(a.id) + '">Editar</button>' +
    '<button type="button" class="av-bt" data-av-apagar="' + esc(a.id) + '">Apagar</button></span></div>').join("") + "</div>" : "";
  if (!lista.length) h += '<p class="lead av-vazio">Nenhuma anotação ainda. Enquanto houver um aviso não concluído, ele fica no alto da tela.</p>';
  /* os que já passaram sem ser concluídos continuam pendentes: vêm primeiro, em destaque */
  h += bloco("Pendentes de dias anteriores", s.passados.slice().reverse()) + bloco("Próximos", s.proximos) + bloco("Anotações gerais", s.gerais);
  if (s.feitos.length) h += '<details class="av-feitos"><summary>Concluídos (' + s.feitos.length + ")</summary>" + bloco("", s.feitos, " velho feito") + "</details>";
  if (s.proximos.length) h += '<p class="lead av-dica">“Lembrar às” coloca o aviso no calendário do celular, que toca o alarme na hora mesmo com o app fechado.</p>';
  h += '<button type="button" class="ri-abrir" data-ri-abrir="1"><b>Montar roteiro para imprimir</b><span>Missa ou bênção do dia, objetos, turíbulo, âmbulas e estes avisos, em PDF ou CSV.</span></button>';
  h += '<div class="av-copia"><p>As anotações ficam só neste aparelho. Para levar a outro celular, guarde uma cópia.</p>' +
    '<button type="button" class="btn" data-av-baixar="1"' + (lista.length ? "" : " disabled") + '>Guardar cópia</button>' +
    '<label class="btn">Trazer cópia<input type="file" accept="application/json,.json" data-av-trazer="1" hidden></label></div>';
  return h;
}
