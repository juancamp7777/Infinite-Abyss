"use client";

import { LanguageSwitcher, useT } from "@/lib/i18n";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import type { UsdRates } from "@/lib/fx";
import { Boxes, Brain, LayoutTemplate, MessagesSquare, Plug, ScanLine, ShieldCheck, Trophy, Users, Workflow, type LucideIcon } from "lucide-react";
import "./landing.css";

/** Profundidad de la fosa de las Marianas: el fondo del scroll. */
const MAX_DEPTH = 10_994;
const ZONES: Array<[number, string]> = [[0, "Superficie"], [200, "Zona de luz"], [1000, "Zona crepuscular"], [4000, "Zona abisal"], [6000, "Zona hadal"]];

const MODULES: Array<{ name: string; tag: string; text: string; icon: LucideIcon; color: string }> = [
  { name: "Sonar", tag: "Inbox omnicanal", text: "WhatsApp, Telegram y el chat web en una sola bandeja, con etapas, notas y respuestas rápidas.", icon: MessagesSquare, color: "#3cc8f0" },
  { name: "Tide", tag: "Bots y flujos", text: "Editor visual de flujos: bienvenida, registro, depósitos y retiros guiados, sin programar.", icon: Workflow, color: "#7c8cff" },
  { name: "Pearl", tag: "Caja con IA", text: "Lee comprobantes con IA, los cruza con el banco y acredita solo. El cajero solo revisa lo dudoso.", icon: ScanLine, color: "#5effd1" },
  { name: "Crew", tag: "Equipo y turnos", text: "Fichaje, turnos, tareas, caja por turno, avisos obligatorios y nómina calculada.", icon: Users, color: "#ffb86b" },
  { name: "Ascend", tag: "Gamificación del staff", text: "XP, ligas e insignias con KPIs reales: tiempo de respuesta, cargas revisadas y checklist.", icon: Trophy, color: "#f4b73f" },
  { name: "Reef", tag: "Plantillas white-label", text: "Tu sitio con tu marca en minutos: plantillas, colores, secciones, SEO y vista previa antes de publicar.", icon: LayoutTemplate, color: "#ff7ad9" },
  { name: "Catálogo", tag: "Contenido certificado", text: "Juegos propios provably fair y proveedores o agregadores conectados por integración, según tu licencia.", icon: Boxes, color: "#ff5f6d" },
  { name: "Integraciones", tag: "Todo conectado", text: "Claude, proveedores de contenido, pasarelas de pago y alertas, desde una sola pantalla, cifrado.", icon: Plug, color: "#9be15d" },
];

const MARQUEE = ["Solo para operadores con licencia", "KYC y verificación de edad", "Colombia · México · Perú", "Juego responsable y autoexclusión", "Multi-operador", "Cifrado AES-256", "Auditoría de cada acción", "Backoffice Abyss Command"];

type Plan = { tag: string; name: string; who: string; price: string; terms: string; items: string[]; note: string; gold?: boolean };
type Money = (usd: number) => string;
const plans = (m: Money): Plan[] => [
  {
    tag: "1 · Alojado", name: "Infinite Abyss Cloud", gold: true,
    who: "Para operadores que quieren todo resuelto: nosotros lo alojamos, lo mantenemos y lo operamos técnicamente.",
    price: `${m(5000)} de entrada + 8 % del NGR`, terms: `Mínimo ${m(1500)} al mes · contrato de 12 meses`,
    items: ["Plataforma completa con Pearl, Nautilus y Sonar", "Hosting y monitoreo 24/7", "Integración con tus pasarelas", "Migración básica", "Actualizaciones y soporte prioritario"],
    note: "Requiere licencia vigente del país donde operas, verificada antes de salir al público: conectamos pagos y juegos. El NGR se mide con los datos de la plataforma.",
  },
  {
    tag: "2 · Lo alojas tú", name: "Completo",
    who: "Para empresas con equipo técnico que quieren la plataforma completa en sus propios servidores.",
    price: `Pago único de ${m(15000)}`, terms: `Rango ${m(10000)}–${m(25000)} según módulos + mantenimiento anual del 18 % (~${m(2700)} al año). Sin porcentaje de tus ganancias.`,
    items: ["Plataforma completa con todos los módulos", "Instalación asistida", "Documentación", "Actualizaciones y soporte mientras pagues el mantenimiento"],
    note: "Tú consigues tus propios servidores, pasarelas de pago y proveedores de juegos.",
  },
  {
    tag: "3 · Lo alojas tú", name: "Básico",
    who: "La puerta de entrada económica.",
    price: `Pago único de ${m(2500)}`, terms: `+ mantenimiento anual obligatorio de ${m(1000)}. Sin porcentaje.`,
    items: ["La plataforma base", "Soporte por correo con un límite de horas al año; lo que pase de ahí se cobra", "Puedes pasar al Completo pagando la diferencia"],
    note: "No incluye Nautilus (antifraude), Pearl (conciliación) ni marca blanca completa.",
  },
];
const extras = (m: Money) => [
  `Marca blanca completa (logo, diseño, dominio): desde ${m(3000)}`,
  "Integraciones especiales o migraciones grandes: según cotización",
  "Desarrollos a medida: por proyecto",
  `Montaje llave en mano (te dejamos el casino listo, solo en Cloud): desde ${m(20000)} de entrada y 12 % del NGR`,
];
const RULES = [
  "En Completo y Básico se entrega compilado, con llave de licencia que se renueva con el mantenimiento. Nunca el código fuente.",
  "Al comprar declaras en qué países operas y aceptas los términos («cumplo la regulación de esos países»).",
  "¿Aún no tienes licencia? Contáctanos y te mostramos las opciones posibles para operar: licencia propia o alianza con un operador licenciado.",
  "Precios más IVA según el país.",
];
const launch = (m: Money) => [
  "Fundadores (Cloud, primeros 3 a 5 operadores): entrada a mitad de precio o en 3 cuotas, a cambio de un caso de estudio y una referencia.",
  `Piloto de 60 días a ${m(1000)} al mes, que luego se descuenta de la entrada.`,
];
/** Selector de moneda (USD por defecto) y formateador: fuera de USD redondea a 3 cifras significativas. */
function useMoney(rates: Record<string, number>) {
  const [cur, setCur] = useState("USD");
  const m = useCallback((usd: number) => {
    const rate = rates[cur] ?? 1;
    const fmt = new Intl.NumberFormat("es-CO", { style: "currency", currency: cur, currencyDisplay: "code", maximumFractionDigits: 0, ...(cur === "USD" ? {} : { maximumSignificantDigits: 3 }) });
    return fmt.format(usd * rate).replace(/\u00a0/g, " ");
  }, [cur, rates]);
  return { cur, setCur, m };
}

function zoneFor(m: number) {
  let name = ZONES[0][1];
  for (const [d, z] of ZONES) if (m >= d) name = z;
  return name;
}

/** Nieve marina: partículas que suben al bajar, con brillo bioluminiscente en lo profundo. */
function useMarineSnow(depth: React.RefObject<number>) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, raf = 0, lastScroll = window.scrollY;
    type P = { x: number; y: number; r: number; v: number; drift: number; glow: boolean; phase: number };
    let ps: P[] = [];
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = c.clientWidth; h = c.clientHeight;
      c.width = w * dpr; c.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(160, (w * h) / 9000));
      ps = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.8 + .3, v: Math.random() * .25 + .05, drift: Math.random() * .6 - .3, glow: Math.random() < .12, phase: Math.random() * Math.PI * 2 }));
    };
    const frame = (t: number) => {
      const scroll = window.scrollY;
      const dy = scroll - lastScroll; lastScroll = scroll;
      const d = depth.current ?? 0;
      ctx.clearRect(0, 0, w, h);
      for (const p of ps) {
        p.y -= p.v + dy * .25 * p.r; // al bajar, la nieve sube
        p.x += Math.sin(t / 2000 + p.phase) * .15 + p.drift * .2;
        if (p.y < -10) { p.y = h + 10; p.x = Math.random() * w; }
        if (p.y > h + 10) { p.y = -10; p.x = Math.random() * w; }
        if (p.x < -10) p.x = w + 10; else if (p.x > w + 10) p.x = -10;
        const glow = p.glow && d > .35;
        const a = glow ? .55 + .45 * Math.sin(t / 700 + p.phase) : .25 + p.r * .18;
        ctx.beginPath();
        ctx.arc(p.x, p.y, glow ? p.r * 2.2 : p.r, 0, Math.PI * 2);
        ctx.fillStyle = glow ? `rgba(94,255,209,${a})` : `rgba(200,230,255,${a * (1 - d * .4)})`;
        if (glow) { ctx.shadowColor = "rgba(94,255,209,.9)"; ctx.shadowBlur = 14; } else ctx.shadowBlur = 0;
        ctx.fill();
      }
      if (!reduce) raf = requestAnimationFrame(frame);
    };
    resize();
    window.addEventListener("resize", resize);
    const onVis = () => { cancelAnimationFrame(raf); if (!document.hidden && !reduce) raf = requestAnimationFrame(frame); };
    document.addEventListener("visibilitychange", onVis);
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); document.removeEventListener("visibilitychange", onVis); };
  }, [depth]);
  return canvas;
}

/** Las secciones emergen al entrar en pantalla. */
function useReveal(root: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("lx-in"); io.unobserve(e.target); }
    }, { threshold: .18 });
    el.querySelectorAll("[data-reveal]").forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [root]);
}

/** Cifra fija (antes animada desde 0: los crawlers y capturas veían "0+"). */
function Stat({ value }: { value: string }) {
  return <b>{value}</b>;
}

const glowFollow = (e: MouseEvent<HTMLElement>) => {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
  e.currentTarget.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
};

const DEMO = "/demo";

export function Landing({ fx }: { fx: UsdRates }) {
  const { t } = useT();
  const root = useRef<HTMLDivElement>(null);
  const depth = useRef(0);
  const [meters, setMeters] = useState(0);
  const canvas = useMarineSnow(depth);
  const { cur, setCur, m } = useMoney(fx.rates);
  const options = fx.options;
  useReveal(root);

  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        // Profundidad por tramos: cada sección marca su cota (data-depth) y entre ellas se interpola.
        const probe = window.scrollY + 40;
        const marks = [...(root.current?.querySelectorAll<HTMLElement>("[data-depth]") ?? [])].map((el) => ({ top: el.offsetTop, m: Number(el.dataset.depth) }));
        let m = 0;
        for (let k = 0; k < marks.length; k++) {
          const a = marks[k], b = marks[k + 1];
          if (!b) { m = a.m; break; }
          if (probe < b.top) { m = a.m + (b.m - a.m) * Math.max(0, Math.min(1, (probe - a.top) / (b.top - a.top))); break; }
        }
        const d = Math.log1p(m) / Math.log1p(MAX_DEPTH);
        depth.current = d;
        root.current?.style.setProperty("--lx-depth", d.toFixed(4));
        setMeters(Math.round(m));
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", onScroll); };
  }, []);

  const i = (n: number) => ({ "--i": n }) as CSSProperties;

  return (
    <div ref={root} className="lx">
      <canvas ref={canvas} className="lx-canvas" aria-hidden />
      <div className="lx-rays" aria-hidden />

      <div className="lx-gauge" aria-hidden>
        <span className="lx-gauge-num">−{meters.toLocaleString("es")} m</span>
        <div className="lx-gauge-track"><div className="lx-gauge-fill" /></div>
        <span className="lx-gauge-zone">{t(zoneFor(meters))}</span>
      </div>

      <nav className="lx-nav" aria-label={t("Principal")}>
        <span className="lx-logo">INFINITE <b>ABYSS</b></span>
        <LanguageSwitcher compact className="lx-lang ml-auto mr-2 items-center" />
        <a href={DEMO} className="lx-btn lx-btn-gold">{t("Solicitar demo")}</a>
      </nav>

      <main>
        <section className="lx-section lx-hero" data-reveal data-depth="0">
          <div>
            <p className="lx-kicker lx-reveal" style={i(0)}>{t("Software B2B para operadores de iGaming")}</p>
            <h1 className="lx-title lx-reveal" style={i(1)}><span>{t("Infinite")}</span><span>{t("Abyss")}</span></h1>
            <p className="lx-lead lx-reveal" style={i(2)}>
              {t("Panel de gestión, conciliación de pagos con IA, CRM omnicanal, bots, equipo y marca propia en una sola plataforma para tu operación.")}
            </p>
            <div className="lx-cta lx-reveal" style={i(3)}>
              <a href={DEMO} className="lx-btn lx-btn-gold">{t("Solicitar demo")}</a>
              <a href="#planes" className="lx-btn lx-btn-ghost">{t("Ver planes")}</a>
            </div>
            <p className="lx-lead lx-reveal" style={{ ...i(3), display: "flex", gap: ".5rem", alignItems: "center", justifyContent: "center", fontSize: ".95rem" }}>
              <ShieldCheck aria-hidden className="h-5 w-5" />{t("Operación con licencia o con operador licenciado.")}
            </p>
            <p className="lx-scroll lx-reveal" style={i(4)}>{t("DESCIENDE")}</p>
          </div>
        </section>

        <div className="lx-marquee" aria-label={t("Incluido en la plataforma")}>
          <div className="lx-marquee-track">{[...MARQUEE, ...MARQUEE].map((m, k) => <span key={k} aria-hidden={k >= MARQUEE.length}>{t(m)}</span>)}</div>
        </div>

        <section id="planes" className="lx-section" data-reveal data-depth="200">
          <div className="lx-wrap">
            <p className="lx-kicker lx-reveal">{t("−200 m · Zona de luz")}</p>
            <h2 className="lx-h2 lx-reveal" style={i(1)}>{t("Tres formas de entrar al abismo.")}</h2>
            <p className="lx-lead lx-reveal" style={i(2)}>{t("Se diferencian por qué incluye y quién aloja la plataforma.")}</p>
            {options.length > 1 && (
              <div className="lx-currency lx-reveal" style={i(2)}>
                <label>{t("Ver precios en")}{" "}
                  <select value={cur} onChange={(e) => setCur(e.target.value)}>
                    {options.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
                  </select>
                </label>
                {cur !== "USD" && <span>{t("Valores de referencia con la tasa del día")}{fx.updated ? ` (${fx.updated})` : ""}. {t("La cotización final se confirma en USD.")}</span>}
              </div>
            )}
            <div className="lx-plans lx-plans-3">
              {plans(m).map((p, k) => (
                <article key={p.name} className={`lx-plan lx-reveal${p.gold ? " lx-plan-gold" : ""}`} style={i(k + 3)} onMouseMove={glowFollow}>
                  <span className="lx-tag">{t(p.tag)}</span>
                  <h3>{t(p.name)}</h3>
                  <p className="lx-lead">{t(p.who)}</p>
                  <p className="lx-price">{t(p.price)}</p>
                  <p className="lx-terms">{t(p.terms)}</p>
                  <ul>{p.items.map((x) => <li key={x}>{t(x)}</li>)}</ul>
                  <p className="lx-terms">{t(p.note)}</p>
                  <a href={DEMO} className={`lx-btn ${p.gold ? "lx-btn-gold" : "lx-btn-ghost"}`}>{t("Solicitar demo")}</a>
                </article>
              ))}
            </div>
            <div className="lx-plans lx-plans-3 lx-plan-info">
              <article className="lx-plan lx-reveal" style={i(6)}><h3>{t("Extras")}</h3><p className="lx-terms">{t("Con precio aparte, en cualquier modelo.")}</p><ul>{extras(m).map((x) => <li key={x}>{t(x)}</li>)}</ul></article>
              <article className="lx-plan lx-reveal" style={i(7)}><h3>{t("Reglas para los tres")}</h3><ul>{RULES.map((x) => <li key={x}>{t(x)}</li>)}</ul></article>
              <article className="lx-plan lx-plan-gold lx-reveal" style={i(8)}><h3>{t("Primeros clientes")}</h3><ul>{launch(m).map((x) => <li key={x}>{t(x)}</li>)}</ul><a href={DEMO} className="lx-btn lx-btn-gold">{t("Solicitar demo")}</a></article>
            </div>
          </div>
        </section>

        <section className="lx-section" data-reveal data-depth="1000">
          <div className="lx-wrap">
            <p className="lx-kicker lx-reveal">{t("−1.000 m · Zona crepuscular")}</p>
            <h2 className="lx-h2 lx-reveal" style={i(1)}>{t("Cada pieza brilla en la oscuridad.")}</h2>
            <p className="lx-lead lx-reveal" style={i(2)}>{t("Módulos que trabajan juntos, con los mismos jugadores, el mismo saldo y el mismo equipo.")}</p>
            <div className="lx-mods">
              {MODULES.map((m, k) => (
                <article key={m.name} className="lx-mod lx-reveal" style={{ ...i(k + 3), "--c": m.color } as CSSProperties}>
                  <div className="lx-mod-orb"><m.icon aria-hidden className="h-5 w-5" /></div>
                  <h3><small>{t(m.tag)}</small>{m.name}</h3>
                  <p>{t(m.text)}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="lx-section" data-reveal data-depth="4000">
          <div className="lx-wrap">
            <p className="lx-kicker lx-reveal">{t("−4.000 m · Zona abisal")}</p>
            <h2 className="lx-h2 lx-reveal" style={i(1)}>{t("Presión de fondo marino. Cero grietas.")}</h2>
            <p className="lx-lead lx-reveal" style={i(2)}>{t("Construida para operar de verdad: cada cambio pasa cientos de pruebas antes de salir.")}</p>
            <div className="lx-stats">
              <div className="lx-stat lx-reveal" style={i(3)}><Stat value="600+" /><span>{t("pruebas automáticas en cada cambio")}</span></div>
              <div className="lx-stat lx-reveal" style={i(4)}><Stat value="8" /><span>{t("módulos conectados entre sí")}</span></div>
              <div className="lx-stat lx-reveal" style={i(5)}><Stat value="256" /><span>{t("bits de cifrado AES para cada llave")}</span></div>
              <div className="lx-stat lx-reveal" style={i(6)}><Stat value="24/7" /><span>{t("vigilancia con Nautilus")}</span></div>
            </div>
          </div>
        </section>

        <section className="lx-section lx-nautilus" data-reveal data-depth="10994">
          <div className="lx-wrap">
            <p className="lx-kicker lx-reveal">{t("−10.994 m · Fosa hadal")}</p>
            <div className="lx-eye lx-reveal" style={i(1)} aria-hidden />
            <h2 className="lx-h2 lx-reveal" style={i(2)}>{t("Aquí abajo vive Nautilus.")}</h2>
            <p className="lx-lead lx-reveal" style={i(3)}>
              {t("Un operador con inteligencia artificial que vigila tu operación sin parpadear: detecta fraude y abuso de bonos, responde a usuarios, avisa caídas y te manda el resumen del día. Toda acción sensible requiere aprobación humana.")}
            </p>
            <div className="lx-cta lx-reveal" style={i(4)}>
              <a href={DEMO} className="lx-btn lx-btn-gold"><Brain aria-hidden className="h-5 w-5" />{t("Solicitar demo")}</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="lx-footer">
        <span>© {new Date().getFullYear()} Infinite Abyss · Software B2B para operadores con licencia o con operador licenciado.</span>
        <span>{t("Juego responsable · +18")}</span>
        <LanguageSwitcher />
      </footer>
    </div>
  );
}
