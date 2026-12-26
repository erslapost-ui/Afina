import type { CapacitorConfig } from '@capacitor/cli';

// appId provisional: cámbialo por un identificador tuyo antes de publicar
// (dominio invertido, p. ej. es.tudominio.rutinaypiel). No se puede cambiar
// una vez publicada la app en las tiendas.
const config: CapacitorConfig = {
  appId: 'es.rutinaypiel.app',
  appName: 'Rutina y piel',
  webDir: 'dist',
  plugins: {
    // Hace que fetch() use la red nativa: evita el bloqueo CORS al consultar Open Beauty Facts.
    CapacitorHttp: { enabled: true },
    // Grupo compartido con la Share Extension de iOS (ver docs/GUIA-NATIVA.md).
    CapacitorShareTarget: { appGroupId: 'group.es.rutinaypiel.app' },
  },
  ios: { contentInset: 'never' },
};

export default config;
