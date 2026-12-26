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

export default defineConfig({
  plugins: [pageFromContent()],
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
