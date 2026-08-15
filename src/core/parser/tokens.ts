/**
 * Représentation intermédiaire du Markdown : le lexer de blocs produit une
 * liste de Token, que le Renderer transforme en HTML. Les portions inline
 * (texte des paragraphes, cellules, titres…) restent brutes dans les tokens
 * et sont traitées par l'InlineLexer au moment du rendu.
 */

export interface HeadingToken {
  type: 'heading';
  level: 1 | 2 | 3 | 4 | 5 | 6;
  text: string;
}

export interface ParagraphToken {
  type: 'paragraph';
  text: string;
}

export interface CodeToken {
  type: 'code';
  lang: string;
  /** Code brut, non échappé (le Renderer échappe). */
  code: string;
}

export interface BlockquoteToken {
  type: 'blockquote';
  /** Contenu Markdown interne, re-parsé récursivement. */
  tokens: Token[];
}

export interface ListItem {
  /** Contenu Markdown de l'item, re-parsé récursivement. */
  tokens: Token[];
  /** null = item normal ; true/false = case à cocher GFM. */
  checked: boolean | null;
}

export interface ListToken {
  type: 'list';
  ordered: boolean;
  start: number;
  /** true si au moins un item est séparé par une ligne vide (rendu « loose »). */
  loose: boolean;
  items: ListItem[];
}

export interface TableToken {
  type: 'table';
  header: string[];
  align: Array<'left' | 'center' | 'right' | null>;
  rows: string[][];
}

export interface HrToken {
  type: 'hr';
}

export interface HtmlToken {
  type: 'html';
  html: string;
}

export type Token =
  | HeadingToken
  | ParagraphToken
  | CodeToken
  | BlockquoteToken
  | ListToken
  | TableToken
  | HrToken
  | HtmlToken;
