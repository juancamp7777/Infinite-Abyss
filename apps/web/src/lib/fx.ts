/** Tasas de cambio desde USD para mostrar precios de referencia en la moneda del visitante. Se refrescan una vez al día. */
export interface UsdRates { rates: Record<string, number>; updated: string; options: Array<{ code: string; label: string }> }

/** Monedas que van primero en el selector; el resto, por orden alfabético. */
const TOP = ["USD", "COP", "MXN", "PEN", "ARS", "CLP", "EUR"];

/** Las etiquetas se arman aquí (servidor) para que el HTML y el navegador coincidan. */
function optionsFor(rates: Record<string, number>) {
  let names: Intl.DisplayNames | null = null;
  try { names = new Intl.DisplayNames(["es"], { type: "currency" }); } catch { /* sin DisplayNames */ }
  const label = (c: string) => { const n = names?.of(c); return n && n !== c ? `${c} · ${n}` : c; };
  const rest = Object.keys(rates).filter((c) => !TOP.includes(c)).sort((a, b) => label(a).localeCompare(label(b), "es"));
  return [...TOP.filter((c) => rates[c]), ...rest].map((code) => ({ code, label: label(code) }));
}

export async function getUsdRates(): Promise<UsdRates> {
  try {
    const r = await fetch("https://open.er-api.com/v6/latest/USD", { next: { revalidate: 86_400 } });
    const j = (await r.json()) as { result?: string; rates?: Record<string, number>; time_last_update_unix?: number };
    if (j.result !== "success" || !j.rates) throw new Error("sin tasas");
    const supported = new Set(Intl.supportedValuesOf("currency"));
    const rates: Record<string, number> = { USD: 1 };
    for (const [c, v] of Object.entries(j.rates)) if (supported.has(c) && v > 0) rates[c] = v;
    const updated = j.time_last_update_unix ? new Date(j.time_last_update_unix * 1000).toISOString().slice(0, 10) : "";
    return { rates, updated, options: optionsFor(rates) };
  } catch {
    return { rates: { USD: 1 }, updated: "", options: [{ code: "USD", label: "USD" }] };
  }
}
