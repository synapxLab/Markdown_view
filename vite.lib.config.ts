import { defineConfig } from 'vite';
import { resolve } from 'path';

/**
 * Config Vite pour le build NPM (lib mode).
 * Usage : npm run build:lib
 *
 * Produit dans dist/ :
 *   markdown-view.es.js   — ESM  (import ... from '@synapxlab/markdown-view')
 *   markdown-view.umd.cjs — UMD  (require / <script>)
 *   style.css             — CSS compilé à importer séparément
 *   *.d.ts                — Types TypeScript (générés par tsc)
 *
 * KaTeX et Mermaid sont des peers OPTIONNELS : externalisés pour ne jamais
 * être embarqués dans le bundle. La lib les utilise s'ils sont présents
 * (window.katex / window.mermaid ou instance injectée), sinon dégrade.
 */
export default defineConfig({
  css: {
    preprocessorOptions: {
      scss: { api: 'modern' },
    },
  },
  build: {
    lib: {
      entry:   resolve(__dirname, 'src/index.ts'),
      name:    'MarkdownView',
      formats: ['es', 'umd'],
      fileName: (format) => format === 'umd'
        ? 'markdown-view.umd.cjs'
        : `markdown-view.${format}.js`,
    },
    rollupOptions: {
      external: ['katex', 'mermaid'],
      output: {
        globals: { katex: 'katex', mermaid: 'mermaid' },
      },
    },
    target:       'es2020',
    outDir:       'dist',
    sourcemap:    true,
    cssCodeSplit: false, // tout le CSS dans dist/style.css
    emptyOutDir:  true,
  },
});
