import { Landing } from "@/components/landing/Landing";
import { MetaPixel } from "@/components/landing/MetaPixel";
import { b2bMetadata, META_PIXEL_ID } from "@/lib/b2b";
import { getUsdRates } from "@/lib/fx";

export const metadata = b2bMetadata("/plataforma", "Infinite Abyss · Software B2B para operadores de iGaming");

export default async function LandingPage() {
  const fx = await getUsdRates();
  return (
    <>
      <Landing fx={fx} />
      <MetaPixel pixelId={META_PIXEL_ID} />
    </>
  );
}
