# afina skin

**Afina tu rutina.** Escanea tus productos, ordena tu rutina de mañana y noche y comprueba si un producto nuevo encaja antes de comprarlo. Fina, la mascota, crece con cada día que completas tu rutina.

> afina skin no es un producto sanitario y no diagnostica, trata, cura ni previene ninguna afección. Para consejo médico, diagnóstico o tratamiento, consulta a un profesional sanitario.

Versión 0.9.0 · web instalable (PWA). Las apps de iOS y Android se generarán más adelante a partir de este mismo código con Capacitor.

## Qué hace

- **Escanear:** cámara en vivo, foto del código, pegar ingredientes o la ficha de una tienda, o escribir el código. Los datos de producto vienen de [Open Beauty Facts](https://world.openbeautyfacts.org).
- **Armario:** cada producto con su foto, su momento de uso, su nota de compatibilidad (1–10) y su fecha de uso.
- **Hoy:** pasos de mañana y noche, modo sol con avisos de reaplicación, interacciones entre productos y caducidades.
- **¿Lo necesito?:** antes de añadir un producto, dice si aporta a tus objetivos o si ya tienes algo que cubre lo mismo.
- **Progreso:** racha con pausa semanal, logros, descubrimientos con fuente y diario de fotos.
- **Privacidad:** sin cuenta ni servidor propio. Todo se guarda en el dispositivo. Ver [privacidad](app/public/privacidad.html).

## Estructura

```
engine/   Motor de compatibilidad INCI (TypeScript, sin dependencias, 104 pruebas)
app/      Interfaz (Preact + Vite). Compila la web instalable y la vista previa de Claude
.github/  Publicación automática en GitHub Pages
docs/     Guía de lanzamiento
```

## Desarrollo

Requisitos: Node.js 22 o superior.

```bash
cd engine && npm ci && npm test      # pruebas del motor
cd ../app && npm ci
npm run dev                          # http://localhost:5173
npm test                             # comprobación de tipos
npm run build                        # web instalable en app/dist
npm run build:artifact               # vista previa de un solo archivo (Claude)
```

La cámara del navegador solo funciona en `https://` o en `localhost`.

## Publicación

Cada cambio en la rama `main` compila y publica la web en GitHub Pages (`.github/workflows/deploy.yml`). Pasos completos en [docs/LANZAMIENTO.md](docs/LANZAMIENTO.md).

## Licencias

Código: todos los derechos reservados. Componentes y datos de terceros: [AVISOS-TERCEROS.md](AVISOS-TERCEROS.md).
