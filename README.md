# StatsCourt

Estadísticas de básquetbol en vivo para ABA Arica — registro de acciones por jugador, comparativa en tiempo real contra el equipo rival, e informe final imprimible en PDF.

Sitio estático (sin build) desplegado en Netlify. El backend es un Google Sheet + Apps Script.

## Stack

- **Frontend:** HTML/CSS/JS puro, sin frameworks. `index.html` + `sync-manager.js`.
- **Backend:** Google Apps Script + Google Sheets (`Code.gs`, vive en el editor de Apps Script, no en este repo).
- **Sincronización:** híbrida — cada acción se intenta enviar online al instante; si falla o no hay red, se guarda en una cola local (`localStorage`) y se reintenta sola cuando vuelve la conexión.

## Estructura

```
statscourt/
├── index.html        → toda la app (login, partidos, plantilla, en vivo, informe)
├── sync-manager.js    → módulo de sincronización online/offline
├── netlify.toml       → config de despliegue (sitio estático, sin build)
├── Code.gs             → backend de referencia (se pega manualmente en Apps Script)
└── INSTRUCCIONES.md   → guía paso a paso de despliegue
```

## Configuración

Antes de desplegar, en `index.html` hay que apuntar `API_URL` a tu propia implementación de Apps Script:

```js
const API_URL = "https://script.google.com/macros/s/TU_ID/exec";
```

Detalle completo de cómo crear esa URL en [`INSTRUCCIONES.md`](./INSTRUCCIONES.md).

## Desarrollo local

No requiere build. Basta con abrir `index.html` en el navegador, o servirlo con cualquier servidor estático:

```
npx serve .
```

## Despliegue

Conectado a Netlify vía GitHub — cada push a `main` publica el sitio automáticamente.

## Cuentas

El login es real (usuario + clave hasheada, guardada en la hoja `Usuarios` del Sheet). "Crear cuenta" genera una clave al instante; "Olvidé mi clave" la regenera si usuario y correo coinciden. Requiere conexión a internet para iniciar sesión, crear cuenta o recuperar clave — el resto de la app (partidos, registro en vivo) funciona offline con sincronización posterior.
