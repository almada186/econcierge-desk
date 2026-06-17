"use client";

import { useCallback, useRef, useState } from "react";

// Alerta auditiva con la Web Audio API estándar (sin assets). Pensada para
// entornos ruidosos. Debe habilitarse con un gesto del usuario (autoplay policy).
export function useAlertSound() {
  const ctxRef = useRef<AudioContext | null>(null);
  const [enabled, setEnabled] = useState(false);

  const ensureContext = useCallback(() => {
    if (typeof window === "undefined") return null;
    if (!ctxRef.current) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      ctxRef.current = new Ctor();
    }
    if (ctxRef.current.state === "suspended") void ctxRef.current.resume();
    return ctxRef.current;
  }, []);

  // Habilita el sonido (gesto del usuario) y emite un beep de confirmación.
  const enable = useCallback(() => {
    const ctx = ensureContext();
    if (!ctx) return;
    setEnabled(true);
    beep(ctx, 660, 0.12);
  }, [ensureContext]);

  const disable = useCallback(() => setEnabled(false), []);

  // Patrón de doble pitido para nueva tarea.
  const play = useCallback(() => {
    if (!enabled) return;
    const ctx = ensureContext();
    if (!ctx) return;
    beep(ctx, 880, 0.18, 0);
    beep(ctx, 1175, 0.18, 0.22);
  }, [enabled, ensureContext]);

  return { enabled, enable, disable, play };
}

function beep(ctx: AudioContext, freq: number, dur: number, delay = 0) {
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = freq;
  osc.connect(gain);
  gain.connect(ctx.destination);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.35, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}
