/* Balãozinho "Instalar o app": aparece no alto da tela, some sozinho ou no X.
   Android e computador: o botão abre a instalação do próprio aparelho.
   iPhone e iPad: a Apple não deixa abrir a instalação, então o balão ensina o caminho. */

const CHAVE = "instalar-balao";
const DIA = 86400000;
/** depois do X, só volta depois de 14 dias */
export const PAUSA_FECHOU = 14 * DIA;
/** se sumiu sozinho, volta depois de 3 dias */
export const PAUSA_SUMIU = 3 * DIA;
const ESPERA = 4000;
const DURACAO = 15000;

type Plataforma = "ios" | "outro";

/** O balão pode aparecer? (não aparece no app já instalado nem durante a pausa) */
export function podeMostrar(agora: number, voltaEm: number | null, instalado: boolean): boolean {
  if (instalado) return false;
  return voltaEm === null || agora >= voltaEm;
}

export function ehIOS(ua: string, toques: number): boolean {
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && toques > 1);
}

const COMPARTILHAR = '<svg viewBox="0 0 24 24" width="15" height="15" aria-label="Compartilhar" role="img"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M6 11H5v10h14V11h-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export function balaoHTML(nome: string, p: Plataforma): string {
  const texto = p === "ios"
    ? "Toque em " + COMPARTILHAR + " e depois em <b>Adicionar à Tela de Início</b>."
    : "Abre mais rápido e funciona sem internet.";
  return '<img src="icone-altar-192.png" alt="" width="36" height="36">' +
    '<div class="tx"><b>Instale o ' + nome + "</b><span>" + texto + "</span></div>" +
    (p === "ios" ? "" : '<button type="button" class="inst-ok">Instalar</button>') +
    '<button type="button" class="inst-x" aria-label="Fechar"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>';
}

interface PedidoInstalacao extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }

function lerPausa(): number | null {
  try { const v = localStorage.getItem(CHAVE); return v ? Number(v) : null; } catch { return null; }
}
function pausar(ms: number): void {
  try { localStorage.setItem(CHAVE, String(Date.now() + ms)); } catch { /* sem armazenamento: só não lembra */ }
}

export function ligarInstalar(nome: string): void {
  const instalado = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  if (!podeMostrar(Date.now(), lerPausa(), instalado)) return;

  let pedido: PedidoInstalacao | null = null;
  let balao: HTMLElement | null = null;
  let relogio = 0;

  const esconder = (pausa: number) => {
    clearTimeout(relogio);
    pausar(pausa);
    if (!balao) return;
    const b = balao; balao = null;
    b.classList.remove("on");
    setTimeout(() => b.remove(), 350);
  };

  const mostrar = (p: Plataforma) => {
    /* outro balão já na tela (ex.: aviso do dia): não empilha */
    if (balao || document.querySelector(".instalar")) return;
    balao = document.createElement("div");
    balao.className = "instalar";
    balao.setAttribute("role", "status");
    balao.innerHTML = balaoHTML(nome, p);
    document.body.appendChild(balao);
    requestAnimationFrame(() => requestAnimationFrame(() => balao?.classList.add("on")));
    balao.querySelector(".inst-x")!.addEventListener("click", () => esconder(PAUSA_FECHOU));
    balao.querySelector(".inst-ok")?.addEventListener("click", async () => {
      const ped = pedido; pedido = null;
      esconder(PAUSA_SUMIU);
      if (!ped) return;
      await ped.prompt();
      const r = await ped.userChoice;
      if (r.outcome === "dismissed") pausar(PAUSA_FECHOU);
    });
    relogio = window.setTimeout(() => esconder(PAUSA_SUMIU), DURACAO);
  };

  if (ehIOS(navigator.userAgent, navigator.maxTouchPoints || 0)) {
    setTimeout(() => mostrar("ios"), ESPERA);
    return;
  }
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    pedido = e as PedidoInstalacao;
    setTimeout(() => mostrar("outro"), ESPERA);
  });
  window.addEventListener("appinstalled", () => esconder(365 * DIA));
}
