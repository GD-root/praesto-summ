/* Fotos dos avisos: uma por aviso, reduzida antes de guardar, no banco do navegador (IndexedDB),
   que aguenta arquivos maiores que o localStorage. Tudo fica só neste aparelho. */

const BANCO = "praesto-sum", TABELA = "fotos";
/** lado maior da foto guardada, em pixels */
export const LADO_MAX = 1280;

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, erro) => {
    const r = indexedDB.open(BANCO, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(TABELA);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
}
function tabela(modo: IDBTransactionMode, f: (t: IDBObjectStore) => IDBRequest | void): Promise<unknown> {
  return abrir().then((db) => new Promise((ok, erro) => {
    const tx = db.transaction(TABELA, modo);
    const r = f(tx.objectStore(TABELA));
    tx.oncomplete = () => { ok(r ? r.result : undefined); db.close(); };
    tx.onerror = () => { erro(tx.error); db.close(); };
  }));
}

/** Todas as fotos: { id do aviso: "data:image/jpeg;base64,..." } */
export async function lerFotos(): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  try {
    await abrir().then((db) => new Promise<void>((ok) => {
      const tx = db.transaction(TABELA, "readonly");
      const c = tx.objectStore(TABELA).openCursor();
      c.onsuccess = () => {
        const k = c.result;
        if (k) { if (typeof k.value === "string") out[String(k.key)] = k.value; k.continue(); }
      };
      tx.oncomplete = () => { db.close(); ok(); };
      tx.onerror = () => { db.close(); ok(); };
    }));
  } catch { /* sem banco: segue sem fotos */ }
  return out;
}
export function gravarFoto(id: string, dados: string): Promise<unknown> {
  return tabela("readwrite", (t) => t.put(dados, id)).catch(() => undefined);
}
export function apagarFoto(id: string): Promise<unknown> {
  return tabela("readwrite", (t) => t.delete(id)).catch(() => undefined);
}

/** Tamanho final mantendo a proporção. */
export function medidas(l: number, a: number, max = LADO_MAX): [number, number] {
  const m = Math.max(l, a);
  if (m <= max) return [l, a];
  const f = max / m;
  return [Math.round(l * f), Math.round(a * f)];
}

/** Lê a foto escolhida (câmera ou galeria), reduz e devolve em JPEG. */
export async function reduzirFoto(arq: File): Promise<string> {
  const url = URL.createObjectURL(arq);
  try {
    const img = await new Promise<HTMLImageElement>((ok, erro) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => erro(new Error("imagem"));
      i.src = url;
    });
    const [l, a] = medidas(img.naturalWidth, img.naturalHeight);
    const cv = document.createElement("canvas");
    cv.width = l; cv.height = a;
    const ctx = cv.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, l, a);
    ctx.drawImage(img, 0, 0, l, a);
    return cv.toDataURL("image/jpeg", 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
}
