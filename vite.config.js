import { defineConfig } from 'vite';

// Writes the content of src/content.js into index.html, in development and in the build.
function pageFromContent() {
  let server;
  return {
    name: 'page-from-content',
    configureServer(devServer) {
      server = devServer;
    },
    handleHotUpdate({ file, server: devServer }) {
      if (/src\/(content\.js|page\/)/.test(file.replaceAll('\\', '/'))) {
        devServer.ws.send({ type: 'full-reload' });
        return [];
      }
      return undefined;
    },
    transformIndexHtml: {
      order: 'pre',
      async handler(shell) {
        const page = server
          ? await server.ssrLoadModule('/src/page/index.js')
          : await import('./src/page/index.js');
        const { body, head } = page.renderPage();
        return shell
          .replace('<!--head-->', () => head)
          .replace(/<!--page-->[\s\S]*<!--\/page-->/, () => body);
      },
    },
  };
}

// Writes into the page which files every later part of the program needs, so that src/surely.js can ask
// for them as often as it takes.
function filesOfTheParts() {
  return {
    name: 'files-of-the-parts',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(page, { bundle }) {
        const chunks = Object.values(bundle).filter(({ type }) => type === 'chunk');
        const withImports = (file, found = new Set()) => {
          if (found.has(file)) return found;
          found.add(file);
          bundle[file]?.imports?.forEach((other) => withImports(other, found));
          return found;
        };
        const here = withImports(chunks.find(({ isEntry }) => isEntry).fileName);
        // The module that opens a part is the last one in its file.
        const parts = Object.fromEntries(chunks.filter(({ isDynamicEntry }) => isDynamicEntry).map(({ facadeModuleId, moduleIds, fileName }) => [
          (facadeModuleId ?? moduleIds.at(-1)).replaceAll('\\', '/').split('/src/').at(-1),
          [...withImports(fileName)].filter((file) => !here.has(file)).map((file) => `/${file}`),
        ]));
        return page.replace('</head>', () => `  <script type="application/json" id="parts">${JSON.stringify(parts)}</script>\n</head>`);
      },
    },
  };
}

export default defineConfig({
  plugins: [pageFromContent(), filesOfTheParts()],
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks: (id) => (id.includes('node_modules/three') ? 'three' : undefined),
      },
    },
  },
});
