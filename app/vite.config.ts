import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/**
 * Dos salidas del mismo código:
 *  - `vite build` (modo web): web instalable (PWA) en dist/, base relativa, con service worker.
 *    Es también la carpeta web que Capacitor mete en la app nativa.
 *  - `vite build --mode artifact`: un único HTML para la vista previa publicada en Claude.
 */

const PWA_HEAD = `
<link rel="manifest" href="./manifest.webmanifest">
<link rel="icon" href="./favicon.svg" type="image/svg+xml">
<link rel="icon" href="./icon-192.png" sizes="192x192">
<link rel="apple-touch-icon" href="./apple-touch-icon.png">
<meta name="theme-color" content="#F5EFE6">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="afina skin">
<meta name="apple-mobile-web-app-status-bar-style" content="default">`;

function pwa(): Plugin {
  return {
    name: 'pwa-shell',
    transformIndexHtml: (html) => html.replace('</title>', '</title>' + PWA_HEAD),
    generateBundle(_, bundle) {
      const files = Object.keys(bundle).filter((f) => !f.endsWith('.map'));
      const precache = ['./', './index.html', './manifest.webmanifest', './zxing_reader.wasm', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png', './favicon.svg', './privacidad.html', './catalogo.json', ...files.map((f) => './' + f)];
      const version = new Date().toISOString();
      const sw = `// Generado en la compilación. Caché del armazón de la app para uso sin conexión.
const CACHE = 'afina-${version}';
const PRECACHE = ${JSON.stringify([...new Set(precache)])};
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return; // Open Beauty Facts y demás: siempre red
  if (new URL(req.url).pathname.endsWith('/catalogo.json')) { // el catálogo se actualiza: primero red, si no, copia guardada
    e.respondWith(fetch(req).then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(req, c)); } return r; }).catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put('./index.html', c)); return r; }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('./index.html'))));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(req, c)); } return r; })));
});
`;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: sw });
    },
  };
}

export default defineConfig(({ mode }) =>
  mode === 'artifact'
    ? {
        plugins: [preact(), viteSingleFile()],
        publicDir: false,
        build: { target: 'es2020', outDir: 'dist-artifact', assetsInlineLimit: 100000000 },
      }
    : {
        base: './',
        plugins: [preact(), pwa()],
        build: { target: 'es2020', outDir: 'dist', sourcemap: false },
      },
);
