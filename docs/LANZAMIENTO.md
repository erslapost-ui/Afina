# Lanzamiento en GitHub Pages

Resultado: la app en `https://TU-USUARIO.github.io/afina-skin/`, instalable en el móvil desde el navegador y con funcionamiento sin conexión.

Lo marcado **[No verificado]** no se ha podido probar desde la sesión en la que se preparó.

## 0. Antes de empezar

| Decisión | Por qué importa |
| --- | --- |
| **Repositorio público o privado** | Con GitHub Free, Pages solo funciona en repositorios **públicos**: el código quedaría visible. Con GitHub Pro (de pago) puedes tener el repositorio privado y la web pública. |
| **Datos de la política de privacidad** | `app/public/privacidad.html` tiene dos huecos marcados como `[PENDIENTE]`: responsable (nombre o razón social y NIF) y correo de contacto. |
| **Nombre del repositorio** | Forma parte de la dirección. Recomendado: `afina-skin`. |

## Opción A · Con GitHub conectado a Claude (recomendada)

1. Crea en GitHub un repositorio vacío llamado `afina-skin` (sin README).
2. Conecta GitHub a Claude y dile a Claude el nombre del repositorio. Claude sube el código y el historial.
3. Sigue desde el paso 3 de la opción B.

## Opción B · Subirlo tú

### B1. Con el código fuente (se recompila solo con cada cambio)

1. Descomprime `afina-skin-repo.zip`.
2. Sube la carpeta al repositorio. Con terminal:
   ```bash
   cd afina-skin
   git init && git add . && git commit -m "afina skin 0.9.0"
   git branch -M main
   git remote add origin https://github.com/TU-USUARIO/afina-skin.git
   git push -u origin main
   ```
   Arrastrar la carpeta a la web de GitHub también vale, pero comprueba después que se ha subido la carpeta oculta `.github`. Sin ella no hay publicación automática.
3. En el repositorio: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. Pestaña **Actions**: espera a que «Publicar en GitHub Pages» termine en verde (2–3 minutos). Si falla, abre el paso en rojo y copia el error para Claude.
5. La dirección aparece en **Settings → Pages**.

### B2. Solo la web compilada (lo más rápido, sin recompilación)

1. Descomprime `afina-skin-web.zip`.
2. Sube **el contenido** de la carpeta (no la carpeta) a la raíz de un repositorio.
3. **Settings → Pages → Source: Deploy from a branch → main / (root) → Save**.
4. Para actualizar más adelante, vuelve a subir los archivos de una compilación nueva.

## 1. Comprobaciones después de publicar

En el móvil, abre la dirección y comprueba:

- [ ] Se abre la bienvenida de afina skin.
- [ ] **Perfil → Instala afina skin:** en Android aparece el botón «Instalar». En iPhone: Safari → Compartir → Añadir a pantalla de inicio.
- [ ] Ábrela desde el icono: ocupa toda la pantalla.
- [ ] **Escanear el código de barras:** pide permiso de cámara y lee un producto real.
- [ ] Un producto que esté en Open Beauty Facts se rellena solo, con imagen. **[No verificado]** No se ha podido comprobar desde aquí que Open Beauty Facts acepte consultas desde el navegador. Si sale «No he podido consultar Open Beauty Facts» con conexión, avisa a Claude.
- [ ] Modo avión: la app sigue abriéndose con tus datos.
- [ ] Perfil → Fuentes y licencias → **Política de privacidad** se abre.

## 2. Qué conviene saber

- **Los datos viven en el dispositivo.** Si se borran los datos del navegador, se pierden. Por eso la app ofrece la copia de seguridad en Perfil → Tus datos.
- **iPhone:** úsala desde el icono de la pantalla de inicio. **[No verificado]** Según la documentación de WebKit, Safari puede borrar los datos de webs no instaladas tras semanas sin uso.
- **Avisos del sistema** (recordatorios y reaplicación de protector): solo en la futura app nativa. En la web, los recordatorios se ven dentro de la app.
- **«Leer la etiqueta» con Claude:** solo existe en la vista previa de Claude. En la web se usan el escáner, la opción de pegar y la edición manual.
- **Pasar datos de la vista previa a la web:** en la vista previa, Perfil → Copia de seguridad → Copiar. En la web, Perfil → Restaurar → pegar.

## 3. Pendiente antes de un lanzamiento comercial

- Búsqueda de marca de «afina skin» en TMview (clases 3, 9 y 44) y validación por un abogado.
- Revisión regulatoria de los textos (posicionamiento no sanitario) y de la política de privacidad.
- Dominio propio, si se quiere (GitHub Pages lo admite).
- Apps nativas con Capacitor: `npx cap add ios` / `npx cap add android` desde `app/` cuando toque.

## 4. Añadir productos al catálogo (sin coste)

El catálogo vive en `app/public/catalogo.json`. Cada producto lleva `ean`, `name`, `brand`, `inci` y, si se sabe, `sizeText`, `paoMonths`, `sourceUrl`, `sources` y `checkedAt`. Al subir un cambio a `main`, la web se publica de nuevo y la app lo descarga en la siguiente búsqueda (el catálogo se pide siempre primero a la red).
