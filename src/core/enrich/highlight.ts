import { escapeHtml } from '../util/escape';

/**
 * Coloration syntaxique maison, zéro dépendance. Volontairement légère : un
 * tokeniseur générique (commentaires, chaînes, nombres, mots-clés, fonctions,
 * ponctuation) paramétré par langage. Le but est un rendu lisible pour les
 * langages courants du blog, pas l'exhaustivité d'un Prism/highlight.js.
 *
 * Produit du HTML échappé où chaque lexème est enveloppé dans
 * <span class="tok-xxx">. Le thème vit dans le SCSS de la lib.
 */

interface LangSpec {
  keywords: Set<string>;
  /** Marqueurs de commentaire ligne (ex. //, #). */
  lineComment: string[];
  /** Paires de commentaire bloc (ex. ['/*','*​/']). */
  blockComment: Array<[string, string]>;
  /** Délimiteurs de chaîne. */
  strings: string[];
}

const KW = (s: string): Set<string> => new Set(s.split(/\s+/).filter(Boolean));

const JS_KW = KW(
  'break case catch class const continue debugger default delete do else export extends finally for function if import in instanceof new return super switch this throw try typeof var void while with yield let static async await of get set null true false undefined',
);

const SPECS: Record<string, LangSpec> = {
  js: { keywords: JS_KW, lineComment: ['//'], blockComment: [['/*', '*/']], strings: ['"', "'", '`'] },
  ts: { keywords: new Set([...JS_KW, 'interface', 'type', 'enum', 'implements', 'namespace', 'declare', 'readonly', 'public', 'private', 'protected', 'as', 'keyof', 'infer']), lineComment: ['//'], blockComment: [['/*', '*/']], strings: ['"', "'", '`'] },
  php: { keywords: KW('abstract and array as break callable case catch class clone const continue declare default do echo else elseif empty endfor endforeach endif endswitch endwhile enum extends final finally fn for foreach function global goto if implements include include_once instanceof insteadof interface isset list match namespace new or print private protected public readonly require require_once return static switch throw trait try unset use var while xor yield true false null $this'), lineComment: ['//', '#'], blockComment: [['/*', '*/']], strings: ['"', "'"] },
  python: { keywords: KW('and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield True False None self'), lineComment: ['#'], blockComment: [], strings: ['"', "'"] },
  bash: { keywords: KW('if then else elif fi for while do done case esac function in select until echo export local return source alias set unset cd'), lineComment: ['#'], blockComment: [], strings: ['"', "'"] },
  json: { keywords: KW('true false null'), lineComment: [], blockComment: [], strings: ['"'] },
  sql: { keywords: KW('SELECT FROM WHERE INSERT INTO VALUES UPDATE SET DELETE CREATE TABLE ALTER DROP JOIN LEFT RIGHT INNER OUTER ON AND OR NOT NULL PRIMARY KEY FOREIGN REFERENCES INDEX ORDER BY GROUP HAVING LIMIT OFFSET AS DISTINCT UNION ALL COUNT SUM AVG MIN MAX BETWEEN LIKE IN IS DEFAULT AUTO_INCREMENT'), lineComment: ['--'], blockComment: [['/*', '*/']], strings: ["'"] },
  css: { keywords: new Set<string>(), lineComment: [], blockComment: [['/*', '*/']], strings: ['"', "'"] },
};

const ALIASES: Record<string, string> = {
  javascript: 'js',
  jsx: 'js',
  typescript: 'ts',
  tsx: 'ts',
  py: 'python',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  scss: 'css',
  yml: 'yaml',
};

/** Langages effectivement colorés (les autres → rendu brut échappé). */
export function isHighlightable(lang: string): boolean {
  const key = ALIASES[lang] ?? lang;
  return key in SPECS;
}

const IDENT_RE = /[A-Za-z_$][\w$]*/y;
const NUMBER_RE = /0[xX][0-9a-fA-F]+|(?:\d[\d_]*\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y;

export function highlight(code: string, lang: string): string {
  const key = ALIASES[lang] ?? lang;
  const spec = SPECS[key];
  if (!spec) return escapeHtml(code);

  let out = '';
  let i = 0;
  const n = code.length;

  const wrap = (cls: string, text: string): string =>
    `<span class="tok-${cls}">${escapeHtml(text)}</span>`;

  while (i < n) {
    const ch = code[i] ?? '';

    // Commentaires bloc.
    let matchedBlock = false;
    for (const [open, close] of spec.blockComment) {
      if (code.startsWith(open, i)) {
        const end = code.indexOf(close, i + open.length);
        const stop = end === -1 ? n : end + close.length;
        out += wrap('comment', code.slice(i, stop));
        i = stop;
        matchedBlock = true;
        break;
      }
    }
    if (matchedBlock) continue;

    // Commentaires ligne.
    let matchedLine = false;
    for (const marker of spec.lineComment) {
      if (code.startsWith(marker, i)) {
        const end = code.indexOf('\n', i);
        const stop = end === -1 ? n : end;
        out += wrap('comment', code.slice(i, stop));
        i = stop;
        matchedLine = true;
        break;
      }
    }
    if (matchedLine) continue;

    // Chaînes.
    if (spec.strings.includes(ch)) {
      let j = i + 1;
      while (j < n) {
        if (code[j] === '\\') {
          j += 2;
          continue;
        }
        if (code[j] === ch) {
          j++;
          break;
        }
        j++;
      }
      out += wrap('string', code.slice(i, j));
      i = j;
      continue;
    }

    // Nombres.
    NUMBER_RE.lastIndex = i;
    const num = NUMBER_RE.exec(code);
    if (num && num.index === i && /[\d.]/.test(ch)) {
      out += wrap('number', num[0]);
      i += num[0].length;
      continue;
    }

    // Identifiants / mots-clés / appels de fonction.
    IDENT_RE.lastIndex = i;
    const id = IDENT_RE.exec(code);
    if (id && id.index === i) {
      const word = id[0];
      const isKw =
        spec.keywords.has(word) ||
        (key === 'sql' && spec.keywords.has(word.toUpperCase()));
      if (isKw) {
        out += wrap('keyword', word);
      } else if (code[i + word.length] === '(') {
        out += wrap('function', word);
      } else {
        out += escapeHtml(word);
      }
      i += word.length;
      continue;
    }

    // Ponctuation « signifiante ».
    if ('{}()[];,.:'.includes(ch)) {
      out += wrap('punct', ch);
      i++;
      continue;
    }

    out += escapeHtml(ch);
    i++;
  }

  return out;
}
