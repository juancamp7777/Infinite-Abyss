"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { API_URL } from "@/lib/api";
import { trackLead } from "./MetaPixel";

const COUNTRIES: Array<[string, string]> = [["CO", "Colombia"], ["MX", "México"], ["PE", "Perú"], ["OTHER", "Otro"]];
const LICENSES: Array<[string, string]> = [["licensed", "Tengo licencia"], ["in_progress", "En trámite"], ["none", "No tengo"]];

export function DemoForm() {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    setError("");
    const f = new FormData(e.currentTarget);
    const qs = new URLSearchParams(window.location.search);
    const source = [qs.get("utm_source"), qs.get("utm_campaign")].filter(Boolean).join(" / ").slice(0, 120) || undefined;
    const body = {
      name: String(f.get("name") ?? ""),
      company: String(f.get("company") ?? ""),
      country: String(f.get("country") ?? ""),
      license: String(f.get("license") ?? ""),
      whatsapp: String(f.get("whatsapp") ?? ""),
      email: String(f.get("email") ?? ""),
      comments: String(f.get("comments") ?? "") || undefined,
      website: String(f.get("website") ?? "") || undefined,
      source,
    };
    try {
      const r = await fetch(`${API_URL}/sales/v1/demo-requests`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (r.status === 201) {
        trackLead();
        router.push("/demo/gracias");
        return;
      }
      const j = (await r.json().catch(() => null)) as { error?: { message?: string }; message?: string } | null;
      setError(r.status === 400 ? "Revisa los datos: el WhatsApp y el email deben ser válidos." : j?.error?.message ?? j?.message ?? "No pudimos enviar tu solicitud. Intenta de nuevo.");
    } catch {
      setError("Sin conexión. Intenta de nuevo en un momento.");
    }
    setSending(false);
  }

  return (
    <form className="lx-form" onSubmit={submit} noValidate={false}>
      <div className="lx-row">
        <label>Nombre<input name="name" required maxLength={80} autoComplete="name" /></label>
        <label>Empresa<input name="company" required maxLength={120} autoComplete="organization" /></label>
      </div>
      <div className="lx-row">
        <label>País
          <select name="country" required defaultValue="">
            <option value="" disabled>Elige tu país</option>
            {COUNTRIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label>Licencia
          <select name="license" required defaultValue="">
            <option value="" disabled>Estado de tu licencia</option>
            {LICENSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </div>
      <div className="lx-row">
        <label>WhatsApp<input name="whatsapp" type="tel" required inputMode="tel" placeholder="+57 300 000 0000" pattern="\+?[\d\s()\-]{7,20}" autoComplete="tel" /></label>
        <label>Email<input name="email" type="email" required maxLength={160} autoComplete="email" /></label>
      </div>
      <label>Comentarios (opcional)<textarea name="comments" rows={3} maxLength={1000} /></label>
      <label className="lx-hp" aria-hidden>Sitio web<input name="website" tabIndex={-1} autoComplete="off" /></label>
      {error && <p className="lx-err" role="alert">{error}</p>}
      <button type="submit" className="lx-btn lx-btn-gold" disabled={sending} style={{ justifyContent: "center" }}>{sending ? "Enviando…" : "Solicitar demo"}</button>
    </form>
  );
}
