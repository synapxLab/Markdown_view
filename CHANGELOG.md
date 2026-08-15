# Changelog

## [0.1.0]

- Parseur Markdown maison (GFM) zéro-dépendance : titres ATX/Setext,
  emphase/strong/barré, code inline et fencé, listes ordonnées/non ordonnées,
  cases à cocher, tables alignées, citations imbriquées, règles horizontales,
  liens/images/autolinks, maths `$…$` et `$$…$$`.
- Couche enrichissement portée depuis `blog-richmd.js` : KaTeX (`.math-tex`),
  Mermaid (`language-mermaid`), coloration syntaxique maison
  (js, ts, php, python, bash, json, sql, css).
- Façade `MarkdownView` : `render()`, `renderInto()`, `enrich()`, `preview()`
  (aperçu en direct relié à une source éditable).
- KaTeX et Mermaid en `peerDependencies` optionnelles (externalisées du bundle).
