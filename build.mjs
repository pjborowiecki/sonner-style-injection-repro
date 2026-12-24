import { build } from 'esbuild';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const ROWS = 3000;

const withoutInjection = {
  name: 'without-injection',
  setup({ onLoad }) {
    onLoad({ filter: /sonner\/dist\/index\.mjs$/ }, async ({ path }) => {
      const source = await readFile(path, 'utf8');
      const contents = source.replace(/^__insertCSS\(.*$/m, '');

      if (contents === source) throw new Error('No __insertCSS call found');
      return { contents, loader: 'js' };
    });
  },
};

const page = (name, stylesheet) => `<!doctype html>
<html lang="en" dir="ltr">
<head>
<meta charset="utf-8">
<title>${name}</title>
<link rel="stylesheet" href="./page.css">
${stylesheet}
</head>
<body>
<div id="toaster"></div>
${Array.from({ length: ROWS }, (_, row) => `<div class="row"><span>Row</span><span>${row}</span></div>`).join('\n')}
<script type="module" src="./${name}.js"></script>
</body>
</html>`;

await mkdir('dist', { recursive: true });
for (const [name, plugins, stylesheet] of [
  ['injected', [], ''],
  ['stylesheet', [withoutInjection], '<link rel="stylesheet" href="./styles.css">'],
]) {
  await build({
    bundle: true,
    define: { 'process.env.NODE_ENV': '"production"' },
    entryPoints: ['src/entry.js'],
    format: 'esm',
    minify: true,
    outfile: `dist/${name}.js`,
    plugins,
  });
  await writeFile(`dist/${name}.html`, page(name, stylesheet));
}
await writeFile('dist/page.css', 'body{font:14px sans-serif}.row{display:flex;gap:8px}.row span{padding:2px}');
await copyFile('node_modules/sonner/dist/styles.css', 'dist/styles.css');
