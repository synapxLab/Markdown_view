import type {
  Token,
  ListItem,
  ListToken,
} from './tokens';

/**
 * Lexer de blocs — découpe le Markdown en tokens de haut niveau (ligne par
 * ligne). GFM couvert : titres ATX, code fencé (``` / ~~~), maths bloc $$…$$,
 * citations imbriquées, listes ordonnées/non ordonnées avec cases à cocher,
 * tables, règles horizontales, blocs HTML, paragraphes.
 *
 * L'inline (emphase, liens, code inline, maths inline…) N'est PAS traité ici :
 * il reste brut dans les tokens et sera rendu par l'InlineLexer.
 */

const HR_RE = /^ {0,3}([-*_])(?: *\1){2,} *$/;
const ATX_RE = /^ {0,3}(#{1,6})(?: +(.*?))? *#* *$/;
const FENCE_RE = /^( {0,3})(`{3,}|~{3,}) *([^`\n]*?) *$/;
const MATH_OPEN_RE = /^ {0,3}\$\$/;
const BLOCKQUOTE_RE = /^ {0,3}> ?(.*)$/;
const UL_RE = /^( {0,3})([-*+]) +(.*)$/;
const OL_RE = /^( {0,3})(\d{1,9})([.)]) +(.*)$/;
const TASK_RE = /^\[([ xX])\]\s+(.*)$/;
const TABLE_SEP_RE = /^ {0,3}\|?(?: *:?-+:? *\|)+ *:?-+:? *\|? *$/;
const HTML_BLOCK_RE =
  /^ {0,3}<(\/?)(address|article|aside|blockquote|details|dialog|dd|div|dl|dt|fieldset|figcaption|figure|footer|form|h[1-6]|header|hr|main|nav|ol|p|pre|section|table|ul|script|style)\b/i;
const BLANK_RE = /^[ \t]*$/;

export function lexBlocks(src: string): Token[] {
  const lines = src.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
  return lexLines(lines);
}

function lexLines(lines: string[]): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? '';

    // Lignes vides : séparateurs, ignorées au niveau bloc.
    if (BLANK_RE.test(line)) {
      i++;
      continue;
    }

    // ── Code fencé ```lang … ``` ────────────────────────────────────────────
    const fence = FENCE_RE.exec(line);
    if (fence) {
      const marker = fence[2] ?? '';
      const lang = (fence[3] ?? '').trim().split(/\s+/)[0] ?? '';
      const buf: string[] = [];
      i++;
      while (i < lines.length) {
        const l = lines[i] ?? '';
        if (new RegExp('^ {0,3}' + marker[0] + '{' + marker.length + ',} *$').test(l)) {
          i++;
          break;
        }
        buf.push(l);
        i++;
      }
      tokens.push({ type: 'code', lang, code: buf.join('\n') });
      continue;
    }

    // ── Maths bloc $$ … $$ (sur une ligne OU multi-lignes) ──────────────────
    if (MATH_OPEN_RE.test(line)) {
      const content = line.replace(MATH_OPEN_RE, '');
      const sameLineClose = content.indexOf('$$');
      let tex: string;
      if (sameLineClose !== -1) {
        tex = content.slice(0, sameLineClose);
        i++;
      } else {
        const buf: string[] = [content];
        i++;
        while (i < lines.length) {
          const l = lines[i] ?? '';
          const ci = l.indexOf('$$');
          if (ci !== -1) {
            buf.push(l.slice(0, ci));
            i++;
            break;
          }
          buf.push(l);
          i++;
        }
        tex = buf.join('\n');
      }
      tokens.push({
        type: 'html',
        html: `<div class="math-tex" data-display="1">${escapeForAttrText(tex.trim())}</div>`,
      });
      continue;
    }

    // ── Règle horizontale ───────────────────────────────────────────────────
    if (HR_RE.test(line)) {
      tokens.push({ type: 'hr' });
      i++;
      continue;
    }

    // ── Titre ATX ───────────────────────────────────────────────────────────
    const atx = ATX_RE.exec(line);
    if (atx) {
      const level = (atx[1] ?? '#').length as 1 | 2 | 3 | 4 | 5 | 6;
      tokens.push({ type: 'heading', level, text: (atx[2] ?? '').trim() });
      i++;
      continue;
    }

    // ── Titre Setext (soulignement === ou ---) ──────────────────────────────
    const next = lines[i + 1] ?? '';
    if (
      !BLANK_RE.test(line) &&
      /^ {0,3}=+ *$/.test(next) &&
      !UL_RE.test(line) &&
      !OL_RE.test(line)
    ) {
      tokens.push({ type: 'heading', level: 1, text: line.trim() });
      i += 2;
      continue;
    }
    if (
      !BLANK_RE.test(line) &&
      /^ {0,3}-+ *$/.test(next) &&
      !HR_RE.test(line) &&
      !UL_RE.test(line) &&
      !OL_RE.test(line) &&
      line.trim() !== ''
    ) {
      tokens.push({ type: 'heading', level: 2, text: line.trim() });
      i += 2;
      continue;
    }

    // ── Citation > … (imbriquée) ────────────────────────────────────────────
    if (BLOCKQUOTE_RE.test(line)) {
      const buf: string[] = [];
      while (i < lines.length) {
        const l = lines[i] ?? '';
        const m = BLOCKQUOTE_RE.exec(l);
        if (m) {
          buf.push(m[1] ?? '');
          i++;
        } else if (!BLANK_RE.test(l) && !isBlockStart(l)) {
          // Continuation « paresseuse » d'un paragraphe de citation.
          buf.push(l);
          i++;
        } else {
          break;
        }
      }
      tokens.push({ type: 'blockquote', tokens: lexLines(buf) });
      continue;
    }

    // ── Table GFM ───────────────────────────────────────────────────────────
    if (line.includes('|') && TABLE_SEP_RE.test(next)) {
      const table = tryTable(lines, i);
      if (table) {
        tokens.push(table.token);
        i = table.next;
        continue;
      }
    }

    // ── Listes (ordonnées / non) avec cases à cocher ────────────────────────
    if (UL_RE.test(line) || OL_RE.test(line)) {
      const list = parseList(lines, i);
      tokens.push(list.token);
      i = list.next;
      continue;
    }

    // ── Bloc HTML brut ──────────────────────────────────────────────────────
    if (HTML_BLOCK_RE.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && !BLANK_RE.test(lines[i] ?? '')) {
        buf.push(lines[i] ?? '');
        i++;
      }
      tokens.push({ type: 'html', html: buf.join('\n') });
      continue;
    }

    // ── Paragraphe (jusqu'à ligne vide ou début d'un autre bloc) ────────────
    const para: string[] = [line];
    i++;
    while (i < lines.length) {
      const l = lines[i] ?? '';
      if (BLANK_RE.test(l) || isBlockStart(l)) break;
      // Un soulignement setext termine et requalifie : laissé à l'itération suivante.
      if (/^ {0,3}(=+|-+) *$/.test(l)) break;
      para.push(l);
      i++;
    }
    tokens.push({ type: 'paragraph', text: para.join('\n').trim() });
  }

  return tokens;
}

/** Une ligne démarre-t-elle un bloc de type « conteneur » ? (pour clore un paragraphe) */
function isBlockStart(line: string): boolean {
  return (
    HR_RE.test(line) ||
    ATX_RE.test(line) ||
    FENCE_RE.test(line) ||
    BLOCKQUOTE_RE.test(line) ||
    UL_RE.test(line) ||
    OL_RE.test(line) ||
    HTML_BLOCK_RE.test(line) ||
    MATH_OPEN_RE.test(line)
  );
}

interface TableResult {
  token: Token;
  next: number;
}

function tryTable(lines: string[], start: number): TableResult | null {
  const headerLine = lines[start] ?? '';
  const sepLine = lines[start + 1] ?? '';
  const header = splitRow(headerLine);
  const aligns = splitRow(sepLine).map((c) => {
    const left = c.startsWith(':');
    const right = c.endsWith(':');
    if (left && right) return 'center' as const;
    if (right) return 'right' as const;
    if (left) return 'left' as const;
    return null;
  });
  if (header.length === 0) return null;

  const rows: string[][] = [];
  let i = start + 2;
  while (i < lines.length) {
    const l = lines[i] ?? '';
    if (BLANK_RE.test(l) || !l.includes('|')) break;
    rows.push(splitRow(l));
    i++;
  }
  return {
    token: { type: 'table', header, align: aligns, rows },
    next: i,
  };
}

/** Découpe une ligne de table en cellules, en respectant les \| échappés. */
function splitRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|')) s = s.slice(0, -1);
  const cells: string[] = [];
  let cur = '';
  for (let k = 0; k < s.length; k++) {
    const ch = s[k];
    if (ch === '\\' && s[k + 1] === '|') {
      cur += '|';
      k++;
    } else if (ch === '|') {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

interface ListResult {
  token: ListToken;
  next: number;
}

function parseList(lines: string[], start: number): ListResult {
  const first = lines[start] ?? '';
  const ordered = OL_RE.test(first);
  const startNum = ordered ? parseInt(OL_RE.exec(first)?.[2] ?? '1', 10) : 1;
  const items: ListItem[] = [];
  let loose = false;
  let i = start;
  let sawBlankBetween = false;

  while (i < lines.length) {
    const line = lines[i] ?? '';
    const m = ordered ? OL_RE.exec(line) : UL_RE.exec(line);
    if (!m) {
      // Ligne vide : tolérée entre items (marque le mode « loose »).
      if (BLANK_RE.test(line)) {
        sawBlankBetween = true;
        i++;
        continue;
      }
      break;
    }

    if (sawBlankBetween) loose = true;
    sawBlankBetween = false;

    const indent = (m[1] ?? '').length;
    const markerLen = ordered ? (m[2] ?? '').length + 1 : 1;
    const contentIndent = indent + markerLen + 1;
    let rest = (ordered ? m[4] : m[3]) ?? '';

    // Case à cocher GFM : « [ ] » / « [x] » en tête d'item.
    let checked: boolean | null = null;
    const task = TASK_RE.exec(rest);
    if (task) {
      checked = (task[1] ?? ' ').toLowerCase() === 'x';
      rest = task[2] ?? '';
    }

    const itemLines: string[] = [rest];
    i++;
    // Lignes de continuation : indentées d'au moins contentIndent, ou vides.
    while (i < lines.length) {
      const l = lines[i] ?? '';
      if (BLANK_RE.test(l)) {
        // On regarde si l'item continue après la ligne vide.
        const following = lines[i + 1] ?? '';
        const stillItem =
          following.length - following.trimStart().length >= contentIndent &&
          !BLANK_RE.test(following);
        if (stillItem) {
          itemLines.push('');
          i++;
          continue;
        }
        break;
      }
      const lead = l.length - l.trimStart().length;
      if (lead >= contentIndent) {
        itemLines.push(l.slice(contentIndent));
        i++;
      } else if (
        !isBlockStart(l) &&
        !(ordered ? OL_RE.test(l) : UL_RE.test(l))
      ) {
        // Continuation paresseuse (texte simple non indenté).
        itemLines.push(l);
        i++;
      } else {
        break;
      }
    }

    const innerTokens = lexLines(itemLines);
    items.push({ tokens: innerTokens, checked });
  }

  return {
    token: { type: 'list', ordered, start: startNum, loose, items },
    next: i,
  };
}

/** Échappe le texte destiné à un nœud .math-tex (le JS relit textContent). */
function escapeForAttrText(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
