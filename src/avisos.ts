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
}

export function novoId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/** Avisos de um dia. */
export function avisosDoDia(lista: Aviso[], iso: string): Aviso[] {
  return lista.filter((a) => a.data === iso);
}

/** Próximos (do mais perto ao mais longe), gerais e os que já passaram (do mais recente). */
export function separar(lista: Aviso[], hoje: string): { proximos: Aviso[]; gerais: Aviso[]; passados: Aviso[] } {
  const proximos = lista.filter((a) => a.data && a.data >= hoje).sort((a, b) => a.data.localeCompare(b.data));
  const gerais = lista.filter((a) => !a.data);
  const passados = lista.filter((a) => a.data && a.data < hoje).sort((a, b) => b.data.localeCompare(a.data));
  return { proximos, gerais, passados };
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
    return ok.map((a) => ({ id: a.id, data: a.data, texto: a.texto.slice(0, 2000) }));
  } catch {
    return null;
  }
}

export function fazerCopia(lista: Aviso[], hoje: string): string {
  return JSON.stringify({ app: "praesto-sum", tipo: "avisos", gerado: hoje, avisos: lista }, null, 1);
}

/** Junta a cópia com o que já existe: o mesmo aviso (mesmo id) não se repete. */
export function juntar(atual: Aviso[], copia: Aviso[]): Aviso[] {
  const ids = new Set(atual.map((a) => a.id));
  return atual.concat(copia.filter((a) => !ids.has(a.id)));
}

const ICONE_AVISO = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h11l3 3v13H5z"/><path d="M8 10h8M8 14h8M8 18h5"/></svg>';

/** Caixa "Aviso para este dia" no início e na Preparação. Vazio se não houver. */
export function avisoDiaHTML(lista: Aviso[], iso: string, hoje: string): string {
  const a = avisosDoDia(lista, iso);
  if (!a.length) return "";
  return '<button type="button" class="aviso-dia" data-avisos="1">' + ICONE_AVISO + '<span class="txt"><b>' + (a.length > 1 ? "Avisos" : "Aviso") + " para " + (iso === hoje ? "hoje" : "este dia") + "</b>" +
    a.map((x) => "<span>" + esc(x.texto) + "</span>").join("") + "</span></button>";
}

/** Conteúdo da janela: formulário e lista. */
export function janelaAvisosHTML(lista: Aviso[], hoje: string, dataPadrao: string, editando?: Aviso): string {
  const e = editando;
  const semData = e ? !e.data : false;
  let h = '<form class="av-form" id="av-form">' +
    '<label class="av-rot" for="av-texto">' + (e ? "Editar anotação" : "O que precisa lembrar?") + "</label>" +
    '<textarea id="av-texto" rows="3" maxlength="2000" required placeholder="Ex.: o padre pediu a caldeirinha com água benta para a aspersão.">' + (e ? esc(e.texto) : "") + "</textarea>" +
    '<div class="av-linha"><input type="date" id="av-data" aria-label="Para qual dia" value="' + (semData ? "" : e ? e.data : dataPadrao) + '"' + (semData ? " disabled" : "") + ">" +
    '<label class="av-sem"><input type="checkbox" id="av-sem"' + (semData ? " checked" : "") + "> Sem data</label></div>" +
    '<div class="av-linha">' + (e ? '<button type="button" class="btn" data-av-cancelar="1">Cancelar</button>' : "") +
    '<button type="submit" class="btn pri">' + (e ? "Salvar alteração" : "Salvar") + "</button></div></form>";
  const s = separar(lista, hoje);
  const bloco = (titulo: string, xs: Aviso[], cls = "") => xs.length ? '<p class="eyebrow">' + titulo + '</p><div class="av-lista' + cls + '">' + xs.map((a) =>
    '<div class="av-item">' + (a.data ? '<span class="av-data">' + esc(rotuloAviso(a.data, hoje)) + "</span>" : "") + "<p>" + esc(a.texto) + '</p><span class="av-acoes">' +
    '<button type="button" class="av-bt" data-av-editar="' + esc(a.id) + '">Editar</button>' +
    '<button type="button" class="av-bt" data-av-apagar="' + esc(a.id) + '">Apagar</button></span></div>').join("") + "</div>" : "";
  if (!lista.length) h += '<p class="lead av-vazio">Nenhuma anotação ainda. O aviso de um dia aparece no início e na Preparação quando esse dia chegar.</p>';
  h += bloco("Próximos", s.proximos) + bloco("Anotações gerais", s.gerais) + bloco("Já passaram", s.passados, " velho");
  h += '<div class="av-copia"><p>As anotações ficam só neste aparelho. Para levar a outro celular, guarde uma cópia.</p>' +
    '<button type="button" class="btn" data-av-baixar="1"' + (lista.length ? "" : " disabled") + '>Guardar cópia</button>' +
    '<label class="btn">Trazer cópia<input type="file" accept="application/json,.json" data-av-trazer="1" hidden></label></div>';
  return h;
}
