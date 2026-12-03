import type { Metadata } from "next";

/** Páginas B2B (anuncios para operadores): URL pública fija para que Open Graph nunca salga con localhost. */
export const B2B_SITE = "https://infinite-abyss.com";
export const B2B_OG_IMAGE = `${B2B_SITE}/plataforma/og-panel`;
export const B2B_DESCRIPTION =
  "Software B2B para operadores de iGaming con licencia en Colombia y México: panel de gestión, CRM omnicanal, conciliación de pagos con IA, KYC y marca blanca. Solicita una demo.";

export function b2bMetadata(path: string, title: string, description = B2B_DESCRIPTION): Metadata {
  const url = `${B2B_SITE}${path}`;
  const images = [{ url: B2B_OG_IMAGE, width: 1200, height: 630, alt: "Panel de gestión de Infinite Abyss para operadores" }];
  return {
    metadataBase: new URL(B2B_SITE),
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", url, siteName: "Infinite Abyss", locale: "es_CO", title, description, images },
    twitter: { card: "summary_large_image", title, description, images: [B2B_OG_IMAGE] },
  };
}

/** Píxel de Meta (cuenta publicitaria ZENTRIX). Es público por diseño; vacío = píxel apagado. */
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || "1194333222363454";
