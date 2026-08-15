/**
 * Intégration Mermaid (peer optionnel). Convertit les blocs
 * `<pre><code class="language-mermaid">` en `<div class="mermaid">` puis lance
 * le rendu. Mermaid n'est pas embarqué : utilisé via instance passée ou
 * `window.mermaid`. Reprend la configuration du blog (securityLevel strict).
 */

export interface MermaidLike {
  initialize(config: Record<string, unknown>): void;
  run(options?: { querySelector?: string; nodes?: HTMLElement[] }): Promise<void>;
}

export interface MermaidTheme {
  theme?: string;
  fontFamily?: string;
}

function resolveMermaid(explicit?: MermaidLike): MermaidLike | null {
  if (explicit) return explicit;
  const g = globalThis as { mermaid?: MermaidLike };
  return g.mermaid ?? null;
}

let initialized = false;

/**
 * Transforme et rend les diagrammes Mermaid sous `root`. Idempotent : ne
 * retraite pas un `.mermaid` déjà généré.
 */
export async function renderMermaid(
  root: ParentNode,
  explicit?: MermaidLike,
  theme: MermaidTheme = {},
): Promise<void> {
  const codes = root.querySelectorAll<HTMLElement>('pre > code.language-mermaid');
  if (codes.length === 0) return;
  const mermaid = resolveMermaid(explicit);
  if (!mermaid) return;

  if (!initialized) {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: theme.theme ?? 'neutral',
      fontFamily: theme.fontFamily ?? 'inherit',
    });
    initialized = true;
  }

  const holders: HTMLElement[] = [];
  codes.forEach((code) => {
    const pre = code.parentNode as HTMLElement | null;
    if (!pre || !pre.parentNode) return;
    const holder = document.createElement('div');
    holder.className = 'mermaid';
    holder.textContent = code.textContent ?? ''; // source décodée
    pre.parentNode.replaceChild(holder, pre);
    holders.push(holder);
  });

  try {
    await mermaid.run({ nodes: holders });
  } catch {
    /* échec Mermaid : les sources restent visibles en texte. */
  }
}
