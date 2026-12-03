"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api";
import { useApi, useApiClient } from "@/lib/hooks";
import { Card, ErrorBox, Notice, PageHeader, Spinner } from "@/components/ui";

type Status = "new" | "contacted" | "closed";
interface DemoRequest {
  id: string; name: string; company: string; country: string; license: string; whatsapp: string; email: string;
  comments: string | null; source: string | null; status: Status; createdAt: string;
}

const COUNTRY: Record<string, string> = { CO: "Colombia", MX: "México", PE: "Perú", OTHER: "Otro" };
const LICENSE: Record<string, string> = { licensed: "Tiene licencia", in_progress: "En trámite", none: "Sin licencia" };
const STATUS: Record<Status, string> = { new: "Nueva", contacted: "Contactada", closed: "Cerrada" };

/** Solicitudes del formulario público /demo (anuncios B2B). Solo administración de plataforma. */
export default function DemoRequestsPage() {
  const { call } = useApiClient();
  const data = useApi<{ items: DemoRequest[] }>("/sales/v1/admin/demo-requests");
  const [err, setErr] = useState<string | null>(null);

  async function setStatus(id: string, status: Status) {
    setErr(null);
    try {
      await call(`/sales/v1/admin/demo-requests/${encodeURIComponent(id)}`, { method: "PATCH", body: { status } });
      data.reload();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "No se pudo actualizar");
    }
  }

  const items = data.data?.items ?? [];
  const pending = items.filter((r) => r.status === "new").length;
  return (
    <>
      <PageHeader title="Solicitudes de demo" subtitle={`Formulario de infinite-abyss.com/demo · ${pending} por contactar (meta: menos de 24 h)`} />
      {err && <Notice tone="warn">{err}</Notice>}
      {data.error ? <ErrorBox message={data.error} onRetry={data.reload} /> : !data.data ? <Spinner /> : !items.length ? (
        <Card><p className="text-sm text-white/60">Aún no hay solicitudes.</p></Card>
      ) : (
        <div className="grid gap-3">
          {items.map((r) => {
            const wa = r.whatsapp.replace(/[^\d]/g, "");
            return (
              <Card key={r.id} title={`${r.company} · ${r.name}`} actions={
                <select aria-label="Estado" className="rounded-md border border-white/15 bg-black/30 px-2 py-1 text-sm" value={r.status} onChange={(e) => void setStatus(r.id, e.target.value as Status)}>
                  {(Object.keys(STATUS) as Status[]).map((s) => <option key={s} value={s}>{STATUS[s]}</option>)}
                </select>
              }>
                <div className="grid gap-1 text-sm text-white/80 sm:grid-cols-2">
                  <span>{COUNTRY[r.country] ?? r.country} · {LICENSE[r.license] ?? r.license}</span>
                  <span className="text-white/50">{new Date(r.createdAt).toLocaleString("es-CO")}{r.source ? ` · ${r.source}` : ""}</span>
                  <a className="text-brand underline" href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer">WhatsApp {r.whatsapp}</a>
                  <a className="text-brand underline" href={`mailto:${r.email}`}>{r.email}</a>
                  {r.comments && <p className="sm:col-span-2 text-white/70">{r.comments}</p>}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
