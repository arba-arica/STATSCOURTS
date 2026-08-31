/**
 * STATSCOURT — Sincronización híbrida (online instantáneo + cola local)
 * ---------------------------------------------------------------------
 * Uso:
 *   SyncManager.init("https://script.google.com/macros/s/XXXX/exec");
 *   SyncManager.send({ action: "registrar_acciones", acciones: [...] });
 *   SyncManager.onStatusChange((status) => { ... }); // "online" | "offline" | "syncing"
 *
 * Comportamiento:
 * - Intenta enviar cada request de inmediato (timeout de 5s).
 * - Si falla (sin red, timeout, error del servidor) lo guarda en una cola
 *   en localStorage y sigue funcionando sin bloquear la UI.
 * - Reintenta automáticamente cada 10s y también al detectar el evento
 *   "online" del navegador.
 * - El registro en vivo (acciones) NUNCA espera la red: se aplica al
 *   estado local al instante y se sincroniza en segundo plano.
 */

const SyncManager = (() => {
  const QUEUE_KEY = "aba_sync_queue_v1";
  const TIMEOUT_MS = 5000;
  const RETRY_INTERVAL_MS = 10000;

  let API_URL = null;
  let statusListeners = [];
  let status = navigator.onLine ? "online" : "offline";

  function setStatus(next) {
    if (status === next) return;
    status = next;
    statusListeners.forEach((fn) => fn(status));
  }

  function getQueue() {
    try {
      return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
    } catch {
      return [];
    }
  }

  function setQueue(queue) {
    try {
      localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
    } catch (e) {
      console.error("No se pudo guardar la cola local", e);
    }
  }

  function enqueue(payload) {
    const queue = getQueue();
    queue.push({ id: `q_${Date.now()}_${Math.random().toString(36).slice(2)}`, payload, ts: Date.now() });
    setQueue(queue);
  }

  // Envía directo al Apps Script. Usa text/plain para evitar el
  // preflight CORS (ver nota en Code.gs).
  async function postDirect(payload) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      clearTimeout(timeout);
      throw err;
    }
  }

  async function getDirect(params) {
    const url = `${API_URL}?${new URLSearchParams(params).toString()}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      clearTimeout(timeout);
      throw err;
    }
  }

  // Envío híbrido: intenta online, si falla cae a la cola local.
  // No lanza excepción — la UI nunca se bloquea esperando la red.
  async function send(payload) {
    if (navigator.onLine) {
      try {
        const result = await postDirect(payload);
        setStatus("online");
        return { ok: true, queued: false, result };
      } catch (err) {
        console.warn("Falló envío directo, se encola:", err.message);
      }
    }
    enqueue(payload);
    setStatus(navigator.onLine ? "online" : "offline");
    return { ok: true, queued: true };
  }

  async function flushQueue() {
    const queue = getQueue();
    if (queue.length === 0) return;
    setStatus("syncing");

    const remaining = [];
    for (const item of queue) {
      try {
        await postDirect(item.payload);
      } catch (err) {
        remaining.push(item); // se reintenta en el próximo ciclo
      }
    }
    setQueue(remaining);
    setStatus(remaining.length > 0 ? status : navigator.onLine ? "online" : "offline");
  }

  // Para acciones que SÍ necesitan confirmación real del servidor
  // (login, crear cuenta, recuperar clave): no se encolan si fallan,
  // el llamador debe mostrar el error y dejar reintentar al usuario.
  async function requestNow(payload, timeoutMs) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs || 8000);
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      clearTimeout(timeout);
      throw err;
    }
  }

  function pendingCount() {
    return getQueue().length;
  }

  function init(apiUrl) {
    API_URL = apiUrl;
    window.addEventListener("online", () => {
      setStatus("online");
      flushQueue();
    });
    window.addEventListener("offline", () => setStatus("offline"));
    setInterval(flushQueue, RETRY_INTERVAL_MS);
    flushQueue();
  }

  function onStatusChange(fn) {
    statusListeners.push(fn);
  }

  return { init, send, getDirect, requestNow, flushQueue, pendingCount, onStatusChange };
})();
