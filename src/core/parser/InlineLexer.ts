import { escapeHtml, sanitizeUrl } from '../util/escape';

/**
 * Lexer inline — transforme le texte brut d'un bloc en HTML. Ordre de priorité
 * (important) : échappements → code inline → maths inline `$…$` → images →
 * liens → autolinks → strong/em → barré → sauts de ligne forcés.
 *
 * Les maths sont traitées AVANT l'emphase pour qu'un « $a_b$ » ne soit pas lu
 * comme de l'emphase — même raison que le pré-traitement de Blog.php côté PHP,
 * mais fait ici nativement puisque nous maîtrisons tout l'inline.
 */

export interface InlineOptions {
  /** Rendu des maths inline en <span class="math-tex"> (défaut true). */
  math: boolean;
}

const ESCAPABLE = '\\`*_{}[]()#+-.!>~|$';

export function renderInline(src: string, opts: InlineOptions): string {
  let out = '';
  let i = 0;
  const n = src.length;

  while (i < n) {
    const ch = src[i] ?? '';

    // Échappement antislash.
    if (ch === '\\' && i + 1 < n && ESCAPABLE.includes(src[i + 1] ?? '')) {
      out += escapeHtml(src[i + 1] ?? '');
      i += 2;
      continue;
    }

    // Code inline `…` (le nombre de backticks ouvre/ferme).
    if (ch === '`') {
      const run = countRun(src, i, '`');
      const close = findClosingRun(src, i + run, '`', run);
      if (close !== -1) {
        let code = src.slice(i + run, close);
        code = code.replace(/\n/g, ' ');
        if (code.startsWith(' ') && code.endsWith(' ') && code.trim() !== '') {
          code = code.slice(1, -1);
        }
        out += `<code>${escapeHtml(code)}</code>`;
        i = close + run;
        continue;
      }
    }

    // Maths display en ligne $$…$$ (parité avec le rendu serveur du blog).
    if (opts.math && ch === '$' && src[i + 1] === '$') {
      const end = src.indexOf('$$', i + 2);
      if (end !== -1 && end > i + 2) {
        const tex = src.slice(i + 2, end);
        out += `<span class="math-tex" data-display="1">${escapeHtml(tex)}</span>`;
        i = end + 2;
        continue;
      }
    }

    // Maths inline $…$.
    if (opts.math && ch === '$' && src[i + 1] !== '$') {
      const end = findInlineMathEnd(src, i + 1);
      if (end !== -1) {
        const tex = src.slice(i + 1, end);
        out += `<span class="math-tex" data-display="0">${escapeHtml(tex)}</span>`;
        i = end + 1;
        continue;
      }
    }

    // Image ![alt](src "title").
    if (ch === '!' && src[i + 1] === '[') {
      const img = parseLinkLike(src, i + 1);
      if (img) {
        const url = sanitizeUrl(img.url);
        const title = img.title ? ` title="${escapeHtml(img.title)}"` : '';
        out += `<img src="${escapeHtml(url)}" alt="${escapeHtml(stripInline(img.text))}"${title}>`;
        i = img.next;
        continue;
      }
    }

    // Lien [texte](url "title").
    if (ch === '[') {
      const link = parseLinkLike(src, i);
      if (link) {
        const url = sanitizeUrl(link.url);
        const title = link.title ? ` title="${escapeHtml(link.title)}"` : '';
        const inner = renderInline(link.text, opts);
        out += url
          ? `<a href="${escapeHtml(url)}"${title}>${inner}</a>`
          : inner;
        i = link.next;
        continue;
      }
    }

    // Autolink <https://…> ou <mailto:…>.
    if (ch === '<') {
      const auto = /^<((?:https?|mailto):[^ >]+|[^ >@]+@[^ >@]+\.[^ >@]+)>/.exec(
        src.slice(i),
      );
      if (auto) {
        const raw = auto[1] ?? '';
        const isMail = raw.includes('@') && !/^mailto:/i.test(raw);
        const url = isMail ? `mailto:${raw}` : raw;
        out += `<a href="${escapeHtml(sanitizeUrl(url))}">${escapeHtml(raw.replace(/^mailto:/i, ''))}</a>`;
        i += auto[0].length;
        continue;
      }
    }

    // Strong / emphase (** __ * _).
    if (ch === '*' || ch === '_') {
      const emph = parseEmphasis(src, i, ch, opts);
      if (emph) {
        out += emph.html;
        i = emph.next;
        continue;
      }
    }

    // Barré ~~texte~~.
    if (ch === '~' && src[i + 1] === '~') {
      const end = src.indexOf('~~', i + 2);
      if (end !== -1) {
        out += `<del>${renderInline(src.slice(i + 2, end), opts)}</del>`;
        i = end + 2;
        continue;
      }
    }

    // Saut de ligne forcé : deux espaces (ou plus) en fin de ligne, ou « \ ».
    if (ch === '\n') {
      const before = src.slice(0, i);
      if (/ {2,}$/.test(before)) {
        out = out.replace(/ +$/, '');
        out += '<br>\n';
      } else if (src[i - 1] === '\\') {
        out = out.replace(/\\$/, '');
        out += '<br>\n';
      } else {
        out += '\n';
      }
      i++;
      continue;
    }

    out += escapeHtml(ch, true);
    i++;
  }

  return out;
}

/** Rend une chaîne en texte inline puis retire les balises (pour alt d'image). */
function stripInline(text: string): string {
  return text.replace(/[*_~`]/g, '');
}

function countRun(src: string, pos: number, ch: string): number {
  let n = 0;
  while (src[pos + n] === ch) n++;
  return n;
}

function findClosingRun(
  src: string,
  from: number,
  ch: string,
  len: number,
): number {
  let i = from;
  while (i < src.length) {
    if (src[i] === ch) {
      const run = countRun(src, i, ch);
      if (run === len) return i;
      i += run;
    } else {
      i++;
    }
  }
  return -1;
}

/** Fin d'un math inline : premier `$` non échappé, non collé à un chiffre. */
function findInlineMathEnd(src: string, from: number): number {
  for (let i = from; i < src.length; i++) {
    if (src[i] === '\n') return -1;
    if (src[i] === '$' && src[i - 1] !== '\\') {
      // « $ » suivi d'un chiffre = probablement une devise, pas une fermeture.
      if (/\d/.test(src[i + 1] ?? '')) continue;
      if (i === from) return -1; // math vide
      return i;
    }
  }
  return -1;
}

interface LinkLike {
  text: string;
  url: string;
  title: string;
  next: number;
}

/** Parse « [texte](url "title") » à partir du crochet ouvrant en `pos`. */
function parseLinkLike(src: string, pos: number): LinkLike | null {
  if (src[pos] !== '[') return null;
  // Texte entre crochets équilibrés.
  let depth = 1;
  let i = pos + 1;
  while (i < src.length && depth > 0) {
    const c = src[i];
    if (c === '\\') {
      i += 2;
      continue;
    }
    if (c === '[') depth++;
    else if (c === ']') depth--;
    if (depth === 0) break;
    i++;
  }
  if (depth !== 0) return null;
  const text = src.slice(pos + 1, i);
  i++; // saute le ']'
  if (src[i] !== '(') return null;
  i++;
  // URL éventuellement <…>, puis titre optionnel.
  let url = '';
  if (src[i] === '<') {
    const gt = src.indexOf('>', i);
    if (gt === -1) return null;
    url = src.slice(i + 1, gt);
    i = gt + 1;
  } else {
    let pdepth = 1;
    const startUrl = i;
    while (i < src.length) {
      const c = src[i];
      if (c === '\\') {
        i += 2;
        continue;
      }
      if (c === '(') pdepth++;
      else if (c === ')') {
        pdepth--;
        if (pdepth === 0) break;
      } else if (c === ' ' || c === '\t' || c === '\n') {
        break;
      }
      i++;
    }
    url = src.slice(startUrl, i).trim();
  }
  // Titre "..." ou '...'.
  let title = '';
  while (src[i] === ' ' || src[i] === '\t' || src[i] === '\n') i++;
  const q = src[i];
  if (q === '"' || q === "'") {
    const end = src.indexOf(q, i + 1);
    if (end !== -1) {
      title = src.slice(i + 1, end);
      i = end + 1;
    }
  }
  while (src[i] === ' ' || src[i] === '\t' || src[i] === '\n') i++;
  if (src[i] !== ')') return null;
  return { text, url, title, next: i + 1 };
}

interface EmphasisResult {
  html: string;
  next: number;
}

/** Gère * / _ : run de 2 = <strong>, run de 1 = <em>, run de 3 = les deux. */
function parseEmphasis(
  src: string,
  pos: number,
  marker: string,
  opts: InlineOptions,
): EmphasisResult | null {
  const run = countRun(src, pos, marker);
  // « _ » intra-mot ne compte pas (foo_bar_baz) — règle GFM.
  if (marker === '_' && /\w/.test(src[pos - 1] ?? '')) return null;
  if (src[pos + run] === ' ' || src[pos + run] === undefined) return null;

  const close = findClosingRun(src, pos + run, marker, run);
  if (close === -1) {
    // Tente une fermeture plus courte : ***x** → strong+em partiels.
    const single = findClosingRun(src, pos + 1, marker, 1);
    if (run >= 2 && single !== -1) {
      const inner = renderInline(src.slice(pos + 1, single), opts);
      return { html: `<em>${inner}</em>`, next: single + 1 };
    }
    return null;
  }
  const inner = renderInline(src.slice(pos + run, close), opts);
  let html: string;
  if (run >= 3) html = `<strong><em>${inner}</em></strong>`;
  else if (run === 2) html = `<strong>${inner}</strong>`;
  else html = `<em>${inner}</em>`;
  return { html, next: close + run };
}
