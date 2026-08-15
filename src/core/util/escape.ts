/**
 * Échappement HTML — mêmes règles que htmlspecialchars(ENT_QUOTES) côté PHP,
 * afin que le rendu navigateur soit cohérent avec le rendu serveur (Parsedown)
 * du blog SynapxLab.
 */
const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#039;',
};

const ESCAPE_RE = /[&<>"']/g;
// N'échappe pas les entités déjà formées (&amp;, &#123;, &nbsp;…) : évite le
// double-échappement du texte inline déjà partiellement encodé.
const ESCAPE_NO_ENTITIES_RE = /[<>"']|&(?![#\w]+;)/g;

export function escapeHtml(input: string, allowEntities = false): string {
  const re = allowEntities ? ESCAPE_NO_ENTITIES_RE : ESCAPE_RE;
  return input.replace(re, (ch) => HTML_ESCAPES[ch] ?? ch);
}

/**
 * Nettoie une URL destinée à href/src : neutralise les schémas dangereux
 * (javascript:, vbscript:, data: non-image) — équivalent du safe mode Parsedown.
 */
export function sanitizeUrl(url: string): string {
  const trimmed = url.trim();
  // Retire espaces/contrôles (tab inclus) avant de tester le schéma :
  // déjoue les esquives type « java\tscript: ».
  const lower = trimmed.replace(/[\x00-\x20]+/g, '').toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    (lower.startsWith('data:') && !lower.startsWith('data:image/'))
  ) {
    return '';
  }
  return trimmed;
}

/** Slug ASCII pour les ancres de titres (id des <h1>…<h6>). */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // retire les diacritiques
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}
