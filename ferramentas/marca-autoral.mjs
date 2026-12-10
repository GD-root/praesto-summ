/*
 * Marca de autoria (só na versão publicada; os testes e o código-fonte não mudam).
 *  - assina de forma invisível os textos longos de src/dados: uma sequência de caracteres de largura zero
 *    no fim de cada texto, que não aparece na tela mas vai junto quando alguém copia o texto;
 *  - põe o aviso de direitos no <head> do index.html e no começo de cada arquivo .js publicado.
 * Para conferir se um texto copiado veio deste app: node ferramentas/marca-autoral.mjs "texto colado"
 */
export const AVISO = "© 2026 GD-root. Todos os direitos reservados.";

export function assinatura(id) {
  let s = "⁠";
  for (let i = 31; i >= 0; i--) s += (id >>> i) & 1 ? "‌" : "​";
  return s + "⁠";
}

export function lerAssinatura(texto) {
  const m = String(texto).match(/⁠([​‌]{32})⁠/);
  return m ? parseInt([...m[1]].map((c) => (c === "‌" ? "1" : "0")).join(""), 2).toString(16) : null;
}

export default function marcaAutoral({ app, id }) {
  const sig = assinatura(id);
  const cod = id.toString(16);
  const marca = (v) =>
    typeof v === "string"
      ? v.length > 80 && /\s/.test(v) && !/^https?:/.test(v) && !v.includes("⁠") ? v + sig : v
      : Array.isArray(v)
        ? v.map(marca)
        : v && typeof v === "object"
          ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, marca(x)]))
          : v;
  return {
    name: "marca-autoral",
    apply: "build",
    enforce: "pre",
    transform(code, arquivo) {
      if (!/[\\/]src[\\/]dados[\\/].*\.json$/.test(arquivo.split("?")[0])) return null;
      return { code: JSON.stringify(marca(JSON.parse(code))), map: null };
    },
    transformIndexHtml(html) {
      return html.replace(
        /<head[^>]*>/,
        (h) => `${h}\n  <!-- ${AVISO} ${app} · ${cod} -->\n  <meta name="author" content="GD-root">\n  <meta name="copyright" content="${AVISO}">`,
      );
    },
    generateBundle(_, bundle) {
      for (const f of Object.values(bundle))
        if (f.type === "chunk")
          f.code = `/*! ${AVISO} ${app} · ${cod}. Cópia, redistribuição ou uso comercial proibidos sem autorização. */\n` + f.code;
    },
  };
}

/* uso pela linha de comando: confere a assinatura de um texto */
if (typeof process !== "undefined" && process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop())) {
  const r = lerAssinatura(process.argv.slice(2).join(" "));
  const nomes = { "5fb1a32f": "Praesto Sum", "72675fb4": "Veritas in Caritate", "7fc8feaa": "Shadowboxing", "4df2bea3": "Liber Animae", "46d650dd": "página GD-root" };
  console.log(r ? `Assinatura encontrada: ${nomes[r] || "código " + r}` : "Nenhuma assinatura neste texto.");
}
