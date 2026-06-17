"use client";

import { useEffect } from "react";

/**
 * Registra el Service Worker nativo (public/sw.js) para instalación PWA,
 * shell offline y resiliencia a micro-cortes de red.
 *
 * Solo se activa en producción: en `next dev` el SW interfiere con el HMR
 * y el caché de los chunks. El registro va tras el evento `load` para no
 * competir con el primer render (importante en redes locales de alta latencia).
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;

    const register = () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* registro best-effort: la app funciona sin SW */
      });
    };

    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });

    return () => window.removeEventListener("load", register);
  }, []);

  return null;
}
