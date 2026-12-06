import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

function inlineBuiltAssets(): Plugin {
  return {
    name: 'inline-built-assets',
    apply: 'build',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const htmlEntry = bundle['index.html'];
        if (!htmlEntry || htmlEntry.type !== 'asset') return;

        const inlineAsset = (url: string, type: 'chunk' | 'asset'): string => {
          const entry = Object.entries(bundle).find(
            ([fileName]) => url.endsWith(`/${fileName}`) || url === fileName,
          )?.[1];
          if (!entry || entry.type !== type) {
            throw new Error(`Tidak dapat menyematkan aset build: ${url}`);
          }

          const content = entry.type === 'chunk' ? entry.code : String(entry.source);
          delete bundle[entry.fileName];
          return content;
        };

        let html = String(htmlEntry.source);
        html = html.replace(
          /<script\b([^>]*)\bsrc="([^"]+\.js)"([^>]*)><\/script>/g,
          (tag, before: string, url: string, after: string) => {
            if (!/\btype="module"/.test(`${before}${after}`)) return tag;
            const chunk = Object.entries(bundle).find(
              ([fileName]) => url.endsWith(`/${fileName}`) || url === fileName,
            )?.[1];
            if (!chunk || chunk.type !== 'chunk') {
              throw new Error(`Tidak dapat menemukan chunk build: ${url}`);
            }
            if (chunk.dynamicImports.length > 0) return tag;
            const script = inlineAsset(url, 'chunk').replace(/<\/script/gi, '<\\/script');
            return `<script type="module">${script}</script>`;
          },
        );
        html = html.replace(
          /<link\b([^>]*?)href="([^"]+\.css)"([^>]*)>/g,
          (_tag, _before: string, url: string) =>
            `<style>${inlineAsset(url, 'asset')}</style>`,
        );
        htmlEntry.source = html;
      },
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react(), inlineBuiltAssets()],
    base: mode === 'development' ? '/' : env.VITE_BASE_PATH || '/workflow_app/',
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
  };
});
