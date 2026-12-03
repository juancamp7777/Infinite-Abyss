import { ImageResponse } from "next/og";

/** Imagen para compartir (1200x630): maqueta del panel de gestión. Sin juegos, fichas ni dinero. */
export const dynamic = "force-static";

const KPIS: Array<[string, string]> = [
  ["Conversaciones atendidas", "1.284"],
  ["Respuesta media", "42 s"],
  ["Comprobantes conciliados", "97 %"],
  ["Usuarios con KYC", "8.310"],
];
const NAV = ["Resumen", "Sonar · Inbox", "Tide · Flujos", "Pearl · Conciliación", "Crew · Equipo", "Cumplimiento", "Integraciones"];
const BARS = [38, 52, 47, 63, 58, 71, 66, 79, 74, 88, 83, 92];

export function GET() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#06121f", color: "#e6f1ff", fontFamily: "sans-serif" }}>
        <div style={{ width: 270, display: "flex", flexDirection: "column", background: "#0a1b2d", padding: "34px 26px", borderRight: "1px solid #16324d" }}>
          <div style={{ display: "flex", fontSize: 24, fontWeight: 800, letterSpacing: 2, marginBottom: 34 }}>
            INFINITE<span style={{ color: "#5effd1", marginLeft: 8 }}>ABYSS</span>
          </div>
          {NAV.map((n, k) => (
            <div key={n} style={{ display: "flex", fontSize: 19, padding: "11px 14px", marginBottom: 6, borderRadius: 10, background: k === 0 ? "#123a55" : "transparent", color: k === 0 ? "#5effd1" : "#9db4cc" }}>{n}</div>
          ))}
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: "34px 40px" }}>
          <div style={{ display: "flex", fontSize: 18, color: "#5effd1", letterSpacing: 3 }}>SOFTWARE B2B PARA OPERADORES DE iGAMING</div>
          <div style={{ display: "flex", fontSize: 40, fontWeight: 800, marginTop: 8 }}>Toda tu operación en un solo panel</div>
          <div style={{ display: "flex", gap: 16, marginTop: 28 }}>
            {KPIS.map(([label, value]) => (
              <div key={label} style={{ flex: 1, display: "flex", flexDirection: "column", background: "#0d2238", border: "1px solid #1b3c5c", borderRadius: 14, padding: "18px 18px" }}>
                <div style={{ display: "flex", fontSize: 16, color: "#9db4cc" }}>{label}</div>
                <div style={{ display: "flex", fontSize: 36, fontWeight: 800, marginTop: 6 }}>{value}</div>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", flex: 1, gap: 16, marginTop: 18 }}>
            <div style={{ flex: 2, display: "flex", flexDirection: "column", background: "#0d2238", border: "1px solid #1b3c5c", borderRadius: 14, padding: 20 }}>
              <div style={{ display: "flex", fontSize: 17, color: "#9db4cc" }}>Tickets resueltos por semana</div>
              <div style={{ display: "flex", flex: 1, alignItems: "flex-end", gap: 12, marginTop: 12 }}>
                {BARS.map((b, k) => <div key={k} style={{ flex: 1, height: `${b}%`, borderRadius: 6, background: k === BARS.length - 1 ? "#5effd1" : "#2a6f9a" }} />)}
              </div>
            </div>
            <div style={{ flex: 1, display: "flex", flexDirection: "column", background: "#0d2238", border: "1px solid #1b3c5c", borderRadius: 14, padding: 20, fontSize: 17 }}>
              <div style={{ display: "flex", color: "#9db4cc", marginBottom: 10 }}>Cumplimiento</div>
              {["KYC y verificación de edad", "Autoexclusión activa", "Auditoría de acciones", "Solo operadores con licencia"].map((x) => (
                <div key={x} style={{ display: "flex", alignItems: "center", marginTop: 10 }}>
                  <div style={{ display: "flex", width: 12, height: 12, borderRadius: 6, background: "#5effd1", marginRight: 10 }} />{x}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "cache-control": "public, max-age=86400" } },
  );
}
