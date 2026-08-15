// ─── Façade principale ────────────────────────────────────────────────────────
export { MarkdownView } from './core/MarkdownView';

// ─── API bas niveau ───────────────────────────────────────────────────────────
export { parseMarkdown, DEFAULT_PARSE_OPTIONS } from './core/parser/Parser';
export { enrich, DEFAULT_ENRICH_OPTIONS } from './core/enrich/enrich';
export { highlight, isHighlightable } from './core/enrich/highlight';
export { renderMath } from './core/enrich/katex';
export { renderMermaid } from './core/enrich/mermaid';

// ─── Types publics ────────────────────────────────────────────────────────────
export type {
  MarkdownViewOptions,
  PreviewOptions,
  PreviewHandle,
  ParseOptions,
  EnrichOptions,
} from './core/MarkdownView.types';
export type { KatexLike } from './core/enrich/katex';
export type { MermaidLike, MermaidTheme } from './core/enrich/mermaid';

// ─── Styles ───────────────────────────────────────────────────────────────────
import './styles/markdown-view.scss';
