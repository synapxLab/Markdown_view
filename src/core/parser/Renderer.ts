import type { Token, ListToken, TableToken } from './tokens';
import { renderInline, type InlineOptions } from './InlineLexer';
import { escapeHtml, slugify } from '../util/escape';

/**
 * Renderer — sérialise une liste de tokens en HTML. Émet les mêmes conventions
 * que le rendu serveur du blog SynapxLab, pour que la couche d'enrichissement
 * (KaTeX/Mermaid/coloration) fonctionne indifféremment sur du HTML produit ici
 * ou par Parsedown :
 *   - maths   → <span|div class="math-tex" data-display="0|1">tex échappé</…>
 *   - mermaid → <pre><code class="language-mermaid">source</code></pre>
 *   - code    → <pre><code class="language-xxx">code échappé</code></pre>
 */

export interface RenderOptions extends InlineOptions {
  /** Ajoute un id (slug) sur les titres, pour l'ancrage. Défaut true. */
  headingIds: boolean;
}

export function renderTokens(tokens: Token[], opts: RenderOptions): string {
  return tokens.map((t) => renderToken(t, opts)).join('\n');
}

function renderToken(token: Token, opts: RenderOptions): string {
  switch (token.type) {
    case 'heading': {
      const inner = renderInline(token.text, opts);
      const id = opts.headingIds ? ` id="${slugify(token.text)}"` : '';
      return `<h${token.level}${id}>${inner}</h${token.level}>`;
    }
    case 'paragraph':
      return `<p>${renderInline(token.text, opts)}</p>`;
    case 'code': {
      const lang = token.lang ? ` class="language-${escapeHtml(token.lang)}"` : '';
      return `<pre><code${lang}>${escapeHtml(token.code)}</code></pre>`;
    }
    case 'blockquote':
      return `<blockquote>\n${renderTokens(token.tokens, opts)}\n</blockquote>`;
    case 'list':
      return renderList(token, opts);
    case 'table':
      return renderTable(token, opts);
    case 'hr':
      return '<hr>';
    case 'html':
      return token.html;
  }
}

function renderList(list: ListToken, opts: RenderOptions): string {
  const tag = list.ordered ? 'ol' : 'ul';
  const startAttr =
    list.ordered && list.start !== 1 ? ` start="${list.start}"` : '';
  const items = list.items
    .map((item) => {
      let body: string;
      if (list.loose) {
        body = renderTokens(item.tokens, opts);
      } else {
        // Liste « tight » : le paragraphe unique est rendu sans <p>.
        body = item.tokens
          .map((t) =>
            t.type === 'paragraph'
              ? renderInline(t.text, opts)
              : renderToken(t, opts),
          )
          .join('\n');
      }
      if (item.checked !== null) {
        const box = `<input type="checkbox" disabled${item.checked ? ' checked' : ''}> `;
        return `<li class="task-list-item">${box}${body}</li>`;
      }
      return `<li>${body}</li>`;
    })
    .join('\n');
  const cls = list.items.some((it) => it.checked !== null)
    ? ' class="contains-task-list"'
    : '';
  return `<${tag}${startAttr}${cls}>\n${items}\n</${tag}>`;
}

function renderTable(table: TableToken, opts: RenderOptions): string {
  const styleFor = (i: number): string => {
    const a = table.align[i];
    return a ? ` style="text-align:${a}"` : '';
  };
  const head = table.header
    .map((c, i) => `<th${styleFor(i)}>${renderInline(c, opts)}</th>`)
    .join('');
  const body = table.rows
    .map((row) => {
      const cells = table.header
        .map(
          (_, i) =>
            `<td${styleFor(i)}>${renderInline(row[i] ?? '', opts)}</td>`,
        )
        .join('');
      return `<tr>${cells}</tr>`;
    })
    .join('\n');
  return `<table>\n<thead>\n<tr>${head}</tr>\n</thead>\n<tbody>\n${body}\n</tbody>\n</table>`;
}
