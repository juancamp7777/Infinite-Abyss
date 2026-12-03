import { MetaPixel } from "@/components/landing/MetaPixel";
import { b2bMetadata, META_PIXEL_ID } from "@/lib/b2b";
import "@/components/landing/landing.css";

export const metadata = { ...b2bMetadata("/demo/gracias", "Gracias · Infinite Abyss"), robots: { index: false } };

export default function GraciasPage() {
  return (
    <div className="lx lx-form-page" style={{ display: "grid", placeItems: "center", textAlign: "center" }}>
      <main className="lx-wrap" style={{ maxWidth: "34rem" }}>
        <p className="lx-kicker">Solicitud recibida</p>
        <h1 className="lx-h2">Gracias, te contactamos en menos de 24 h</h1>
        <p className="lx-lead" style={{ margin: "1rem 0 2rem" }}>Revisa tu WhatsApp y tu email: te escribe una persona del equipo para agendar la demo.</p>
        <a href="/plataforma" className="lx-btn lx-btn-ghost">Volver a la plataforma</a>
      </main>
      <MetaPixel pixelId={META_PIXEL_ID} />
    </div>
  );
}
