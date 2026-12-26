import type { CapacitorConfig } from '@capacitor/cli';

// appId provisional: cámbialo por un identificador tuyo antes de publicar
// (dominio invertido, p. ej. es.tudominio.afinaskin). No se puede cambiar
// una vez publicada la app en las tiendas.
const config: CapacitorConfig = {
  appId: 'app.afinaskin',
  appName: 'afina skin',
  webDir: 'dist',
  plugins: {
    // Hace que fetch() use la red nativa: evita el bloqueo CORS al consultar Open Beauty Facts.
    CapacitorHttp: { enabled: true },
  },
  ios: { contentInset: 'never' },
};

export default config;
