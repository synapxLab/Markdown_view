/**
 * Intégration KaTeX (peer optionnel). La lib n'embarque PAS KaTeX : elle
 * l'utilise s'il est fourni, soit via une instance passée en option, soit via
 * `window.katex` (script auto-hébergé, comme sur le blog SynapxLab). Sinon,
 * les formules restent affichées en texte brut (dégradation silencieuse).
 */

export interface KatexLike {
  render(
    tex: string,
    element: HTMLElement,
    options?: {
      displayMode?: boolean;
      throwOnError?: boolean;
      errorColor?: string;
    },
  ): void;
}

function resolveKatex(explicit?: KatexLike): KatexLike | null {
  if (explicit) return explicit;
  const g = globalThis as { katex?: KatexLike };
  return g.katex ?? null;
}

/**
 * Rend toutes les formules `.math-tex` sous `root`. Idempotent : un nœud déjà
 * rendu (data-rendered="1") est ignoré.
 */
export function renderMath(root: ParentNode, explicit?: KatexLike): void {
  const katex = resolveKatex(explicit);
  if (!katex) return;
  const nodes = root.querySelectorAll<HTMLElement>('.math-tex');
  nodes.forEach((el) => {
    if (el.dataset.rendered === '1') return;
    try {
      katex.render(el.textContent ?? '', el, {
        displayMode: el.getAttribute('data-display') === '1',
        throwOnError: false,
        errorColor: '#b91c1c',
      });
      el.dataset.rendered = '1';
    } catch {
      /* échec KaTeX : on laisse la formule en texte brut. */
    }
  });
}
