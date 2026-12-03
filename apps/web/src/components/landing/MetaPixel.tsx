"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Píxel de Meta solo para las páginas B2B, y solo después de que la persona acepte las cookies.
 * PageView en cada página; el evento Lead lo dispara trackLead() tras enviar /demo con éxito.
 */
type Fbq = ((...args: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown };
declare global { interface Window { fbq?: Fbq; _fbq?: Fbq } }

const KEY = "abyss_b2b_cookies";

function load(id: string) {
  if (window.fbq) return;
  const q: Fbq = function (...args: unknown[]) { if (q.callMethod) q.callMethod(...args); else q.queue!.push(args); } as Fbq;
  q.queue = []; q.loaded = true; q.version = "2.0"; q.push = q;
  window.fbq = q; window._fbq = q;
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(s);
  window.fbq("init", id);
}

export function trackLead() {
  window.fbq?.("track", "Lead");
}

export function MetaPixel({ pixelId }: { pixelId: string }) {
  const path = usePathname();
  const [consent, setConsent] = useState<"yes" | "no" | null | undefined>(undefined);

  useEffect(() => {
    const v = localStorage.getItem(KEY);
    setConsent(v === "yes" || v === "no" ? v : null);
  }, []);

  useEffect(() => {
    if (!pixelId || consent !== "yes") return;
    load(pixelId);
    window.fbq?.("track", "PageView");
  }, [pixelId, consent, path]);

  if (!pixelId || consent !== null) return null;
  const choose = (v: "yes" | "no") => { localStorage.setItem(KEY, v); setConsent(v); };
  return (
    <div role="dialog" aria-label="Aviso de cookies" className="lx-cookies">
      <p>
        Usamos cookies de medición (píxel de Meta) para saber qué anuncios funcionan. Solo se activan si aceptas.{" "}
        <a href="/demo#privacidad">Aviso de privacidad</a>
      </p>
      <div>
        <button type="button" className="lx-btn lx-btn-ghost" onClick={() => choose("no")}>Rechazar</button>
        <button type="button" className="lx-btn lx-btn-gold" onClick={() => choose("yes")}>Aceptar</button>
      </div>
    </div>
  );
}
