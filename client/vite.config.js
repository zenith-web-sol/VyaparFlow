import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Search-engine files that need the real web address of the site. Set
// VITE_SITE_URL (for example https://vyaparflow.in) in the Vercel environment
// variables. Without it, the build uses a placeholder and prints a warning.
function siteFiles(mode) {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const site = (env.VITE_SITE_URL || 'http://localhost:5173').replace(/\/$/, '');
  return {
    name: 'vyaparflow-site-files',
    transformIndexHtml: (html) => html.replaceAll('__SITE_URL__', site),
    generateBundle() {
      if (mode === 'production' && !env.VITE_SITE_URL) {
        this.warn('VITE_SITE_URL is not set: canonical links, sitemap.xml and share images will use localhost.');
      }
      const today = new Date().toISOString().slice(0, 10);
      const urls = ['/', '/register'];
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source:
          '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
          urls.map((u) => `  <url><loc>${site}${u}</loc><lastmod>${today}</lastmod></url>`).join('\n') +
          '\n</urlset>\n',
      });
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\nDisallow: /app\nDisallow: /login\nDisallow: /forgot-password\nDisallow: /status\n\nSitemap: ${site}/sitemap.xml\n`,
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), siteFiles(mode)],
  resolve: {
    // "@/..." means "src/..." so imports stay short and stable.
    alias: { '@': path.resolve(__dirname, './src') },
  },
  server: { port: 5173 },
}));
