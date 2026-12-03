import { Landing } from "@/components/landing/Landing";
import { MetaPixel } from "@/components/landing/MetaPixel";
import { b2bMetadata, META_PIXEL_ID } from "@/lib/b2b";

export const metadata = b2bMetadata("/plataforma", "Infinite Abyss · Software B2B para operadores de iGaming");

export default function LandingPage() {
  return (
    <>
      <Landing />
      <MetaPixel pixelId={META_PIXEL_ID} />
    </>
  );
}
