"use strict";

/*
 * DASH Clear-VOD Adapter. dash.js und seine Lizenz werden aus dem lokalen
 * npm-Paket gebuendelt. Der Hoster liefert das Manifest und alle Segmente.
 * Keine Lizenz- oder Entschluesselungsdaten werden hier gesetzt.
 */
(function spielerDashAdapter(global) {
  const adapterUrl = document.currentScript?.src || location.href;
  let dashBundle;

  function dashJsLaden() {
    if (global.dashjs?.MediaPlayer) return Promise.resolve(global.dashjs);
    if (dashBundle) return dashBundle;
    dashBundle = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = new URL("../../node_modules/dashjs/dist/modern/umd/dash.all.min.js", adapterUrl).href;
      script.onload = () => global.dashjs?.MediaPlayer
        ? resolve(global.dashjs)
        : reject(new Error("dash.js konnte nicht gestartet werden"));
      script.onerror = () => {
        dashBundle = null;
        reject(new Error("dash.js konnte nicht geladen werden"));
      };
      document.head.append(script);
    });
    dashBundle = dashBundle.catch((error) => {
      dashBundle = null;
      throw error;
    });
    return dashBundle;
  }

  async function attach(video, adresse, optionen = {}) {
    if (!video || !adresse) throw new Error("DASH-Player oder Videoquelle ist nicht verfuegbar");
    const dashjs = await dashJsLaden();
    if (!video.isConnected || optionen.signal?.aborted) throw new Error("DASH-Video wurde vor dem Start entfernt");
    const player = dashjs.MediaPlayer().create();
    const events = dashjs.MediaPlayer.events || {};
    let beendet = false;
    const callbacks = {
      error: (ereignis) => {
        if (beendet) return;
        const detail = ereignis?.error || ereignis;
        optionen.onError?.({
          type: String(detail?.type || "DASH_ERROR"),
          message: String(detail?.message || detail?.reason || "DASH-Wiedergabe fehlgeschlagen").slice(0, 240),
          code: Number(detail?.code) || 0
        });
      },
      initialized: (ereignis) => {
        if (!beendet) optionen.onInitialized?.(ereignis);
      }
    };

    if (events.ERROR) player.on(events.ERROR, callbacks.error);
    if (events.STREAM_INITIALIZED) player.on(events.STREAM_INITIALIZED, callbacks.initialized);

    try {
      player.initialize(video, adresse, optionen.autoplay === true,
        Number.isFinite(optionen.startTime) && optionen.startTime >= 0 ? optionen.startTime : 0);
    } catch (error) {
      try { player.destroy(); } catch { /* init may have failed before attaching */ }
      throw error;
    }

    return {
      player,
      destroy() {
        if (beendet) return;
        beendet = true;
        try { player.off(events.ERROR, callbacks.error); } catch { /* already stopped */ }
        try { player.off(events.STREAM_INITIALIZED, callbacks.initialized); } catch { /* already stopped */ }
        player.destroy();
      }
    };
  }

  global.ElfixDash = Object.freeze({ attach });
})(window);
