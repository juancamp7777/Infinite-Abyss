import { DemoForm } from "@/components/landing/DemoForm";
import { MetaPixel } from "@/components/landing/MetaPixel";
import { b2bMetadata, META_PIXEL_ID } from "@/lib/b2b";
import "@/components/landing/landing.css";

export const metadata = b2bMetadata(
  "/demo",
  "Solicita una demo · Infinite Abyss para operadores",
  "Agenda una demo del software B2B de Infinite Abyss para operadores de iGaming con licencia en Colombia y México. Te contactamos en menos de 24 h.",
);

export default function DemoPage() {
  return (
    <div className="lx lx-form-page">
      <nav className="lx-nav" aria-label="Principal">
        <a href="/plataforma" className="lx-logo">INFINITE <b>ABYSS</b></a>
      </nav>
      <main>
        <div className="lx-wrap" style={{ maxWidth: "36rem", margin: "0 auto" }}>
          <p className="lx-kicker">Software B2B para operadores de iGaming</p>
          <h1 className="lx-h2" style={{ marginBottom: ".6rem" }}>Solicita una demo</h1>
          <p className="lx-lead" style={{ marginBottom: "1.6rem" }}>Te mostramos el panel de gestión con tu caso. Operación con licencia o con operador licenciado.</p>
        </div>
        <DemoForm />
        <p id="privacidad" className="lx-note">
          Aviso de privacidad: usamos tus datos solo para contactarte sobre la demo y no los compartimos con terceros. Puedes pedir que los
          borremos escribiendo al mismo WhatsApp o email por el que te contactemos. Las cookies de medición de Meta solo se activan si las aceptas.
        </p>
      </main>
      <MetaPixel pixelId={META_PIXEL_ID} />
    </div>
  );
}
