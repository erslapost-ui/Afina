# Guía: poner en marcha el MVP de Rutina y piel

El mismo código sirve para tres cosas: la **web instalable** (la usas ya en el iPhone), la **app de Android** y la **app de iOS**. Sigue los pasos en este orden. Lo marcado **[No verificado]** no lo he podido probar desde aquí.

## 0. Lo que necesitas

| Para | Necesitas |
| --- | --- |
| Web instalable | Tu cuenta de GitHub y un repositorio con GitHub Pages |
| App iOS | Mac con Xcode actualizado, tu Apple ID; para TestFlight y App Store, Apple Developer Program (99 $/año) |
| App Android | Android Studio (Mac o Windows); para Google Play, cuenta de desarrollador (25 $, pago único) |
| Compilar | Node.js LTS instalado (`node -v` en Terminal) |

## 1. Web instalable en GitHub Pages (15 minutos)

1. Crea un repositorio nuevo en GitHub, por ejemplo `rutina-y-piel`.
2. Descomprime **rutina-y-piel-web.zip** y sube **el contenido** de la carpeta (no la carpeta) a la raíz del repositorio: `index.html`, `assets/`, `sw.js`, `manifest.webmanifest`, `zxing_reader.wasm` y los iconos.
3. En el repositorio: **Settings → Pages → Source: Deploy from a branch → main / (root) → Save**.
4. Espera un par de minutos y abre `https://TU-USUARIO.github.io/rutina-y-piel/` en Safari del iPhone.
5. **Compartir → Añadir a pantalla de inicio**. Ábrela siempre desde ese icono: así iOS la trata como app y conserva mejor los datos.
6. La primera vez que pulses «Escanear código de barras», acepta el permiso de cámara.

Comprobaciones:
- Escanea un producto que tengas en casa. Si Open Beauty Facts lo tiene, se rellena solo. Si no, rellénalo desde la ficha de la tienda: queda guardado para la próxima vez.
- Si el escáner dice que no puede consultar Open Beauty Facts, es posible que su servidor no acepte llamadas desde el navegador **[No verificado]**. En la app nativa eso no ocurre. Avísame y lo resolvemos.

Para pasar tus datos del prototipo anterior: **Perfil → Copiar copia de seguridad** en el prototipo, y **Perfil → Importar una copia** en la web nueva.

## 2. Preparar el código para las apps nativas

En Terminal, dentro de la carpeta `app` del zip de código:

```bash
npm install
npm run build
npx cap sync
```

Antes de publicar en tiendas, cambia en `capacitor.config.ts` el `appId` (`es.rutinaypiel.app`) por uno tuyo. Una vez publicada, no se puede cambiar.

## 3. App de iOS en tu iPhone

1. `npx cap open ios` abre el proyecto en Xcode.
2. Selecciona el target **App → Signing & Capabilities → Team**: elige tu Apple ID (con cuenta gratuita, la app instalada caduca a los 7 días y hay que reinstalarla).
3. Conecta el iPhone, elígelo arriba como destino y pulsa ▶. En el iPhone: **Ajustes → General → VPN y gestión de dispositivos → confiar** en tu cuenta.

### Recibir enlaces desde Safari o las apps de tiendas (opcional)

1. En Xcode: **File → New → Target → Share Extension**, nombre `ShareExtension`, idioma Swift. Si pregunta por activar el esquema, acepta.
2. Sustituye el `ShareViewController.swift` generado por el de `app/native/ios-share-extension/ShareViewController.swift`. Borra el `MainInterface.storyboard` de la extensión y, en su `Info.plist`, cambia `NSExtensionMainStoryboard` por `NSExtensionPrincipalClass` con valor `$(PRODUCT_MODULE_NAME).ShareViewController`.
3. En **App** y en **ShareExtension**: **Signing & Capabilities → + Capability → App Groups → +** `group.es.rutinaypiel.app` (el mismo en los dos).
4. En el `Info.plist` de la extensión, dentro de `NSExtensionAttributes → NSExtensionActivationRule`, permite enlaces y texto: `NSExtensionActivationSupportsWebURLWithMaxCount = 1` y `NSExtensionActivationSupportsText = YES`.
5. Compila de nuevo. En la ficha de Druni o Sephora: **Compartir → Rutina y piel** abre la app con un producto nuevo y el enlace guardado.

Esta parte es la más delicada de configurar **[No verificado en dispositivo]**. Si falla, la app funciona igual pegando el texto de la ficha.

## 4. App de Android

1. `npx cap open android` abre Android Studio.
2. Espera a que termine «Gradle sync». Conecta un Android con la depuración USB activada y pulsa ▶.
3. El escáner usa el lector de Google: la primera vez descarga un módulo y no pide permiso de cámara.
4. Compartir desde Chrome o la app de una tienda ya funciona: **Compartir → Rutina y piel**.

## 5. Antes de la beta (TestFlight / prueba cerrada de Google Play)

- Revisión legal del posicionamiento y la DPIA. El MVP está escrito para cumplir la lista de palabras prohibidas, pero eso no sustituye la opinión del abogado.
- Política de privacidad publicada (puede ir en la misma web de GitHub Pages).
- Google Play: declaración de apps de salud y descripción con el aviso de «no es un producto sanitario».
- App Store: etiquetas de privacidad. La app no envía datos personales a ningún servidor; solo consulta Open Beauty Facts con el código de barras.
- Siguiente mejora técnica: base de datos local cifrada (SQLCipher) en la app nativa. Al añadirla habrá que declarar el uso de cifrado en App Store Connect.

## Qué hace cada carpeta

| Carpeta | Contenido |
| --- | --- |
| `engine/` | Motor de compatibilidad, reglas con grados de evidencia y 96 pruebas (`npm test`) |
| `app/src/` | Código de la app (Preact) |
| `app/public/` | Iconos, manifiesto y lector de códigos de barras en WebAssembly |
| `app/ios/`, `app/android/` | Proyectos nativos generados por Capacitor 8.5.3 |
| `app/native/` | Plantilla de la Share Extension de iOS |
