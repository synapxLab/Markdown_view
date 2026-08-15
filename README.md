# @synapxlab/markdown-view

Librairie navigateur pour afficher du Markdown enrichi, sans dépendance runtime, avec un rendu autonome côté client et une couche d’enrichissement réutilisable sur du HTML déjà produit.

## Fonctionnalités

- Parseur Markdown maison compatible GFM pour les titres ATX et Setext, l’emphase, le gras, le barré, le code inline, les blocs fenced, les listes ordonnées et non ordonnées, les cases à cocher, les tables avec alignement, les citations imbriquées, les règles horizontales, les liens, les images, les autolinks, les maths inline `$...$` et les blocs `$$...$$`.
- Deux modes d’utilisation complémentaires : rendu complet d’une chaîne Markdown vers du HTML, ou enrichissement seul d’un DOM déjà rendu.
- Enrichissements côté navigateur : formules KaTeX, diagrammes Mermaid et coloration syntaxique maison.
- Bundle Vite en ESM et UMD, écrit en TypeScript et SCSS.
- Styles séparés, appliqués sous la classe `.markdown-view`.
- Licence MIT, Node.js `>= 18`.

## Installation

```bash
npm install @synapxlab/markdown-view
```

Importez la feuille de style séparément dans l’application consommatrice :

```js
import '@synapxlab/markdown-view/style';
```

KaTeX et Mermaid sont des `peerDependencies` optionnelles. Elles ne sont pas embarquées dans le bundle.

## Démarrage rapide

### 1. Rendu Markdown vers HTML

`MarkdownView.render(markdown: string, options?): string` transforme une chaîne Markdown en HTML. Cette méthode ne lance aucun enrichissement et ne requiert pas de DOM.

```ts
import { MarkdownView } from '@synapxlab/markdown-view';

const markdown = `
# Titre

Du **texte** avec une formule $a^2 + b^2 = c^2$.

\`\`\`ts
const ready = true;
\`\`\`
`;

const html = MarkdownView.render(markdown);
```

Le même parseur est disponible via l’export bas niveau :

```ts
import { parseMarkdown } from '@synapxlab/markdown-view';

const html = parseMarkdown(markdown);
```

### 2. Rendu dans un élément

`MarkdownView.renderInto(target: HTMLElement, markdown: string, options?): Promise<void>` parse le Markdown, injecte le HTML dans la cible, puis applique les enrichissements, sauf si `options.applyEnrich === false`.

```ts
import { MarkdownView } from '@synapxlab/markdown-view';
import '@synapxlab/markdown-view/style';

const target = document.querySelector<HTMLElement>('#preview');

if (target) {
  await MarkdownView.renderInto(target, markdown);
}
```

Pour obtenir uniquement le HTML brut du parseur :

```ts
await MarkdownView.renderInto(target, markdown, {
  applyEnrich: false,
});
```

### 3. Enrichissement d’un HTML déjà rendu

`MarkdownView.enrich(root: ParentNode, options?): Promise<void>` applique KaTeX, Mermaid et la coloration syntaxique sur un DOM existant. C’est le mode adapté à un article déjà rendu côté serveur, par exemple avec Parsedown/PHP.

```ts
import { MarkdownView } from '@synapxlab/markdown-view';
import '@synapxlab/markdown-view/style';

const article = document.querySelector<HTMLElement>('.markdown-view');

if (article) {
  await MarkdownView.enrich(article);
}
```

L’export bas niveau équivalent est disponible :

```ts
import { enrich } from '@synapxlab/markdown-view';

await enrich(article);
```

### 4. Aperçu en direct

`MarkdownView.preview(target, options)` relie une source éditable à une cible de rendu. `options.source` peut être un `<textarea>`, un `<input>` ou tout autre élément ; l’anti-rebond `options.debounce` vaut `120` ms par défaut. La méthode retourne une poignée `{ update(), destroy() }`.

```ts
import { MarkdownView } from '@synapxlab/markdown-view';
import '@synapxlab/markdown-view/style';

const source = document.querySelector<HTMLTextAreaElement>('#editor');
const target = document.querySelector<HTMLElement>('#preview');

if (source && target) {
  const preview = MarkdownView.preview(target, {
    source,
    debounce: 120,
  });

  preview.update();
}
```

Pour libérer les écouteurs :

```ts
preview.destroy();
```

## KaTeX & Mermaid

KaTeX et Mermaid sont optionnels. Si aucune instance n’est disponible, la librairie dégrade gracieusement le rendu : les formules et diagrammes restent visibles en texte brut.

Les instances peuvent être exposées globalement :

```html
<script src="/vendor/katex/katex.min.js"></script>
<script src="/vendor/mermaid/mermaid.min.js"></script>
<script type="module">
  import { MarkdownView } from '@synapxlab/markdown-view';

  await MarkdownView.enrich(document.querySelector('.markdown-view'));
</script>
```

La librairie utilise alors `window.katex` et `window.mermaid` si ces objets existent.

Vous pouvez aussi fournir les instances explicitement :

```ts
import katex from 'katex';
import mermaid from 'mermaid';
import { MarkdownView } from '@synapxlab/markdown-view';

await MarkdownView.enrich(document, {
  katex,
  mermaidInstance: mermaid,
});
```

Le même principe fonctionne avec `renderInto` :

```ts
await MarkdownView.renderInto(target, markdown, {
  enrich: {
    katex,
    mermaidInstance: mermaid,
  },
});
```

## Coloration syntaxique

La coloration syntaxique est intégrée et ne dépend d’aucune bibliothèque externe. Elle s’applique aux blocs fenced portant une classe de langage prise en charge.

Langages supportés :

- `js`
- `ts`
- `php`
- `python`
- `bash`
- `json`
- `sql`
- `css`

Les utilitaires bas niveau permettent de traiter ce comportement directement :

```ts
import { highlight, isHighlightable } from '@synapxlab/markdown-view';

if (isHighlightable('ts')) {
  const html = highlight('const value = 1;', 'ts');
}
```

## Options

Les options de haut niveau regroupent le parseur et l’enrichissement :

```ts
await MarkdownView.renderInto(target, markdown, {
  parse: {
    math: true,
    headingIds: true,
  },
  enrich: {
    highlight: true,
    math: true,
    mermaid: true,
    katex,
    mermaidInstance: mermaid,
  },
  applyEnrich: true,
});
```

Options de parsing :

- `math` : active la reconnaissance des maths inline `$...$` et des blocs `$$...$$`.
- `headingIds` : ajoute un identifiant d’ancrage aux titres.

Options d’enrichissement :

- `highlight` : applique la coloration syntaxique aux blocs de code supportés.
- `math` : rend les formules via KaTeX si une instance est disponible.
- `mermaid` : rend les diagrammes via Mermaid si une instance est disponible.
- `katex` : instance KaTeX explicite, sinon `window.katex`.
- `mermaidInstance` : instance Mermaid explicite, sinon `window.mermaid`.
- `mermaidTheme` : thème passé à Mermaid.

Options d’aperçu :

- `source` : élément source du Markdown.
- `event` : événement écouté sur la source, `input` par défaut.
- `debounce` : délai d’anti-rebond en millisecondes, `120` par défaut.

## Build & développement

Installez les dépendances du dépôt :

```bash
npm install
```

Lancez la démo locale :

```bash
npm run dev
```

La démo est fournie par `index.html` et présente un aperçu en direct `textarea -> rendu`.

Construisez le paquet npm dans `dist/` :

```bash
npm run build:lib
```

Vérifiez les types TypeScript :

```bash
npm run tsc
```

## Licence

MIT.
