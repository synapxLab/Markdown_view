import { parseMarkdown } from './parser/Parser';
import { enrich } from './enrich/enrich';
import type {
  MarkdownViewOptions,
  PreviewOptions,
  PreviewHandle,
} from './MarkdownView.types';

/**
 * Façade publique de la lib. Trois usages :
 *
 *   1. Preview / rendu autonome (navigateur) :
 *        const html = MarkdownView.render('# Bonjour $E=mc^2$');
 *        MarkdownView.renderInto(el, markdown);      // parse + enrichit
 *
 *   2. Aperçu en direct relié à un éditeur :
 *        MarkdownView.preview(target, { source: textarea });
 *
 *   3. Enrichissement seul d'un HTML déjà rendu (ex. blog PHP/Parsedown) :
 *        MarkdownView.enrich(document.querySelector('.article-body'));
 */
export class MarkdownView {
  /** Markdown (chaîne) → HTML (chaîne). Pas d'enrichissement (pas de DOM). */
  static render(markdown: string, options: MarkdownViewOptions = {}): string {
    return parseMarkdown(markdown, options.parse ?? {});
  }

  /**
   * Parse `markdown`, injecte le HTML dans `target`, puis enrichit
   * (KaTeX/Mermaid/coloration) sauf si `applyEnrich` est false.
   */
  static async renderInto(
    target: HTMLElement,
    markdown: string,
    options: MarkdownViewOptions = {},
  ): Promise<void> {
    target.innerHTML = MarkdownView.render(markdown, options);
    if (options.applyEnrich !== false) {
      await enrich(target, options.enrich ?? {});
    }
  }

  /** Enrichit un fragment de DOM déjà rendu (délègue à la couche enrich). */
  static enrich = enrich;

  /** Parse seul, exposé pour un usage bas niveau. */
  static parse = parseMarkdown;

  /**
   * Monte un aperçu en direct : à chaque frappe dans `source`, le Markdown est
   * re-rendu (anti-rebond) dans `target`.
   */
  static preview(
    target: HTMLElement,
    options: PreviewOptions = {},
  ): PreviewHandle {
    const source = options.source ?? null;
    const eventName = options.event ?? 'input';
    const delay = options.debounce ?? 120;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const read = (): string => {
      if (!source) return '';
      if (
        source instanceof HTMLTextAreaElement ||
        source instanceof HTMLInputElement
      ) {
        return source.value;
      }
      return source.textContent ?? '';
    };

    const run = (markdown?: string): void => {
      void MarkdownView.renderInto(target, markdown ?? read(), options);
    };

    const onInput = (): void => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => run(), delay);
    };

    if (source) source.addEventListener(eventName, onInput);
    run(); // premier rendu immédiat

    return {
      update: (markdown?: string) => run(markdown),
      destroy: () => {
        if (timer) clearTimeout(timer);
        if (source) source.removeEventListener(eventName, onInput);
      },
    };
  }
}
