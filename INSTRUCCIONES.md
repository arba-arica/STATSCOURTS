# StatsCourt — Estadísticas en vivo de ABA Arica
Instrucciones de implementación (Netlify + Apps Script)

## Archivos
- `Code.gs` → backend (Google Apps Script)
- `index.html` → la app completa (login, partidos, plantilla, registro en vivo, informe)
- `sync-manager.js` → módulo de sincronización híbrida (usado por index.html)

---

## Paso 1 — Backend en Apps Script

1. Ve a [sheets.google.com](https://sheets.google.com) y crea una hoja nueva. Nómbrala, por ejemplo, "StatsCourt — ABA Arica".
2. Extensiones → Apps Script.
3. Borra el contenido de `Code.gs` que aparece por defecto y pega el contenido del archivo `Code.gs` de este paquete. Guarda (ícono de disco o Ctrl+S).
4. Arriba a la derecha: **Implementar → Nueva implementación**.
   - Tipo: **Aplicación web**
   - Descripción: la que quieras (ej. "v1")
   - Ejecutar como: **Yo** (tu cuenta)
   - Quién tiene acceso: **Cualquier usuario**
5. Autoriza los permisos que pida Google (es tu propia cuenta, es seguro).
6. Copia la URL que termina en `/exec`. La necesitas en el paso 2.
7. La primera vez que la app haga una petición, `Code.gs` crea automáticamente las hojas `Partidos`, `Jugadores` y `Acciones` dentro de tu spreadsheet — no hace falta crearlas a mano.

**Importante:** cada vez que edites `Code.gs` después de la primera implementación, tienes que ir a **Implementar → Gestionar implementaciones → ✏️ → Nueva versión → Implementar** para que los cambios se reflejen en la URL `/exec` (si no, sigue sirviendo el código viejo).

---

## Paso 2 — Configurar el frontend

1. Abre `index.html` con un editor de texto.
2. Busca esta línea cerca del inicio del `<script>`:
   ```js
   const API_URL = "PON_AQUI_TU_URL_DE_APPS_SCRIPT";
   ```
3. Reemplázala por la URL `/exec` que copiaste en el paso 1.
4. (Opcional) Cambia el usuario/clave de acceso — están un poco más abajo:
   ```js
   const DEMO_USER = "presidente";
   const DEMO_PASS = "aba2026";
   ```
   Recuerda: esto es una puerta simple para que no cualquiera abra la app, **no es autenticación segura real** (la clave queda visible en el código fuente). Es adecuado para uso interno del cuerpo técnico, no para producción con datos sensibles.

---

## Paso 3 — Subir a Netlify

**Opción A — arrastrar y soltar (más rápido):**
1. Entra a [app.netlify.com](https://app.netlify.com) → tu cuenta.
2. En el panel principal, arrastra la carpeta completa (`index.html` + `sync-manager.js`) al recuadro que dice "Drag and drop your site output folder here".
3. Netlify te da una URL tipo `nombre-random.netlify.app`. Puedes cambiar el subdominio en Site settings → Domain management.

**Opción B — GitHub → Netlify (como arba-arica.cl):**
1. Sube estos archivos a un repositorio de GitHub.
2. En Netlify: **Add new site → Import an existing project → GitHub** → selecciona el repo.
3. Build command: (vacío, es un sitio estático) — Publish directory: `/` (raíz).
4. Cada `git push` actualiza el sitio automáticamente.

---

## Paso 4 — Probar

1. Abre la URL de Netlify en una tablet o celular.
2. Ingresa con usuario/clave.
3. Crea un partido de prueba, arma la plantilla, registra un par de acciones.
4. En el Google Sheet, revisa que aparezcan filas en `Partidos`, `Jugadores` y `Acciones`.
5. Prueba el modo offline: activa "modo avión" en el dispositivo, sigue registrando acciones (la app debe seguir funcionando y mostrar "Sin conexión — guardando localmente" arriba), y luego desactiva el modo avión — en unos segundos debe sincronizar sola y decir "En línea".

---

## Cómo funciona la sincronización híbrida

- Cada acción (tiro, rebote, falta, etc.) se aplica **al instante** en la pantalla del estadístico — nunca espera respuesta del servidor.
- En segundo plano, `sync-manager.js` intenta enviarla a Apps Script. Si hay señal, se guarda en Google Sheets en 1-2 segundos.
- Si no hay señal (o Apps Script tarda más de 5 segundos), la acción se guarda en una cola local del navegador (`localStorage`) y se reintenta automáticamente cada 10 segundos y apenas el dispositivo detecta que volvió la conexión.
- La barra superior indica el estado: 🟢 En línea / 🟡 Sincronizando / 🔴 Sin conexión, y cuántas acciones quedan pendientes de subir.
- Aunque se cierre la pestaña o el navegador sin conexión, la cola queda guardada en el dispositivo y se reintenta la próxima vez que se abra la app con señal — **no se pierden datos del partido**.

---

## Límites a tener en cuenta

- La autenticación es una clave fija en el código — suficiente para uso interno del cuerpo técnico, no para un sistema con múltiples usuarios/roles reales. Si más adelante necesitas login individual por persona, roles (admin/entrenador) o acceso desde varias asociaciones, ese es el momento de migrar a Supabase (como ya hiciste en DATA PLAYER CL con las 6 claves de selección, o más robusto aún con Supabase Auth).
- El caché offline vive en el navegador del dispositivo usado (`localStorage`). Si el estadístico cambia de tablet a mitad de partido sin haber sincronizado, esos datos no viajan solos — hay que esperar a que sincronice antes de cambiar de dispositivo.
- El informe final se genera con el botón "Imprimir/Descargar PDF" del navegador (Ctrl+P → Guardar como PDF), no con una librería de PDF aparte — mantiene el sistema simple y sin dependencias extra.
