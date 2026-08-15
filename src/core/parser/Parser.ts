import { lexBlocks } from './BlockLexer';
import { renderTokens, type RenderOptions } from './Renderer';

/**
 * Point d'entrée du parseur : Markdown (chaîne) → HTML (chaîne).
 * Aucune dépendance runtime. Le HTML produit est prêt à être enrichi par la
 * couche `enrich()` (KaTeX / Mermaid / coloration syntaxique).
 */
export interface ParseOptions {
  /** Traiter `$…$` / `$$…$$` comme des maths (défaut true). */
  math: boolean;
  /** Ajouter un id d'ancrage sur les titres (défaut true). */
  headingIds: boolean;
}

export const DEFAULT_PARSE_OPTIONS: ParseOptions = {
  math: true,
  headingIds: true,
};

export function parseMarkdown(
  src: string,
  options: Partial<ParseOptions> = {},
): string {
  const opts: RenderOptions = {
    math: options.math ?? DEFAULT_PARSE_OPTIONS.math,
    headingIds: options.headingIds ?? DEFAULT_PARSE_OPTIONS.headingIds,
  };
  const tokens = lexBlocks(src ?? '');
  return renderTokens(tokens, opts);
}
