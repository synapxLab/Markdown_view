import { renderMath, type KatexLike } from './katex';
import { renderMermaid, type MermaidLike, type MermaidTheme } from './mermaid';
import { highlight, isHighlightable } from './highlight';

/**
 * Couche d'enrichissement — applique à un fragment de DOM DÉJÀ rendu (par notre
 * parseur OU par Parsedown côté serveur) les traitements client : coloration
 * syntaxique, formules KaTeX, diagrammes Mermaid. C'est la généralisation, en
 * module réutilisable, du script `blog-richmd.js` du blog SynapxLab.
 */

export interface EnrichOptions {
  /** Coloration syntaxique des blocs de code (défaut true). */
  highlight: boolean;
  /** Rendu des formules `.math-tex` (défaut true). */
  math: boolean;
  /** Rendu des diagrammes `language-mermaid` (défaut true). */
  mermaid: boolean;
  /** Instance KaTeX explicite (sinon window.katex). */
  katex?: KatexLike;
  /** Instance Mermaid explicite (sinon window.mermaid). */
  mermaidInstance?: MermaidLike;
  /** Thème Mermaid. */
  mermaidTheme?: MermaidTheme;
}

export const DEFAULT_ENRICH_OPTIONS: EnrichOptions = {
  highlight: true,
  math: true,
  mermaid: true,
};

/**
 * Enrichit `root` en place. Retourne une promesse résolue quand les rendus
 * asynchrones (Mermaid) sont terminés. Idempotent sur les nœuds déjà traités.
 */
export async function enrich(
  root: ParentNode,
  options: Partial<EnrichOptions> = {},
): Promise<void> {
  const opts: EnrichOptions = { ...DEFAULT_ENRICH_OPTIONS, ...options };

  // 1) Coloration syntaxique — AVANT Mermaid (qui retire les blocs mermaid).
  if (opts.highlight) {
    highlightCodeBlocks(root);
  }

  // 2) Maths KaTeX.
  if (opts.math) {
    renderMath(root, opts.katex);
  }

  // 3) Diagrammes Mermaid.
  if (opts.mermaid) {
    await renderMermaid(root, opts.mermaidInstance, opts.mermaidTheme ?? {});
  }
}

function highlightCodeBlocks(root: ParentNode): void {
  const blocks = root.querySelectorAll<HTMLElement>('pre > code[class*="language-"]');
  blocks.forEach((code) => {
    if (code.dataset.highlighted === '1') return;
    const cls = code.className.match(/language-([\w-]+)/);
    const lang = cls?.[1] ?? '';
    if (lang === 'mermaid' || !isHighlightable(lang)) return;
    code.innerHTML = highlight(code.textContent ?? '', lang);
    code.dataset.highlighted = '1';
  });
}
