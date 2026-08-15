import type { ParseOptions } from './parser/Parser';
import type { EnrichOptions } from './enrich/enrich';

/** Options combinées parseur + enrichissement pour un rendu « tout compris ». */
export interface MarkdownViewOptions {
  parse?: Partial<ParseOptions>;
  enrich?: Partial<EnrichOptions>;
  /** false = ne pas enrichir (HTML brut du parseur seulement). Défaut true. */
  applyEnrich?: boolean;
}

/** Options d'un aperçu en direct relié à une source éditable. */
export interface PreviewOptions extends MarkdownViewOptions {
  /**
   * Élément source du Markdown. `<textarea>`/`<input>` → lit `.value` ;
   * tout autre élément → lit `.textContent`. Si absent, `update()` manuel.
   */
  source?: HTMLElement | null;
  /** Événement d'écoute sur la source (défaut « input »). */
  event?: string;
  /** Anti-rebond en millisecondes avant re-rendu (défaut 120). */
  debounce?: number;
}

/** Poignée retournée par un aperçu monté : pilotage puis libération. */
export interface PreviewHandle {
  /** Force un re-rendu à partir d'un Markdown fourni ou relu de la source. */
  update(markdown?: string): void;
  /** Détache les écouteurs (le contenu rendu reste en place). */
  destroy(): void;
}

export type { ParseOptions, EnrichOptions };
