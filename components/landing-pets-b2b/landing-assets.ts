import { getProductMedia } from "@/lib/product-media";

export type LandingImageSlot = {
  alt: string;
  priority?: boolean;
  slot: string;
  src: string;
};

function landingMediaSrc(productCode: string, fallback: string) {
  const media = getProductMedia(productCode);
  return media.hasMedia ? media.hero : fallback;
}

export const landingImageSlots = {
  hero: {
    alt: "Espaço editorial elegante preparado para a Coleção Pets e Tal",
    priority: true,
    slot: "hero",
    src: landingMediaSrc("KC001", "/landing-pets-b2b/placeholders/editorial-store.svg")
  },
  market: {
    alt: "Composição visual para dados do mercado pet",
    slot: "market",
    src: landingMediaSrc("KG001", "/landing-pets-b2b/placeholders/market-story.svg")
  },
  discovery: {
    alt: "Área visual preparada para provas sociais da Pets e Tal",
    slot: "discovery",
    src: landingMediaSrc("KC002", "/landing-pets-b2b/placeholders/discovery-proof.svg")
  },
  collection: {
    alt: "Placeholder para fotografia real da Coleção Pets e Tal",
    slot: "collection",
    src: landingMediaSrc("KG001", "/landing-pets-b2b/placeholders/collection-card.svg")
  },
  space: {
    alt: "Conceito de pequeno espaço Pets e Tal dentro de uma loja",
    slot: "space",
    src: landingMediaSrc("KC001", "/landing-pets-b2b/placeholders/space-concept.svg")
  }
} satisfies Record<string, LandingImageSlot>;