import type { Product } from "@/lib/types";

type ProductMediaManifestEntry = {
  heroImage?: string;
  thumbnail?: string;
  galleryImages?: string[];
};

type ProductMediaInput = Pick<Product, "sku" | "imageUrl" | "heroImage" | "thumbnail" | "galleryImages">;

export type ProductMedia = {
  code: string;
  hero: string;
  thumb: string;
  gallery: string[];
  hasMedia: boolean;
};

export const PRODUCT_MEDIA_PLACEHOLDER = "/landing-pets-b2b/placeholders/collection-card.svg";

const productMediaManifest: Record<string, ProductMediaManifestEntry> = {};

function normalizeProductCode(productCode: string) {
  return productCode.trim().toUpperCase();
}

function isLocalImage(src?: string | null) {
  return Boolean(src?.startsWith("/"));
}

function resolveLocalImage(src?: string | null) {
  return isLocalImage(src) ? src : null;
}

function isResolvedImage(src: string | null | undefined): src is string {
  return Boolean(src);
}

export function getProductMedia(productCode: string): ProductMedia;
export function getProductMedia(product: ProductMediaInput): ProductMedia;
export function getProductMedia(productOrCode: string | ProductMediaInput): ProductMedia {
  const code = normalizeProductCode(typeof productOrCode === "string" ? productOrCode : productOrCode.sku);
  const productOverrides = typeof productOrCode === "string" ? null : productOrCode;
  const manifestEntry = productMediaManifest[code];
  const explicitHero = resolveLocalImage(productOverrides?.heroImage) ?? resolveLocalImage(productOverrides?.imageUrl);
  const explicitThumb = resolveLocalImage(productOverrides?.thumbnail);
  const explicitGallery = productOverrides?.galleryImages?.map(resolveLocalImage).filter(isResolvedImage) ?? [];
  const manifestGallery = manifestEntry?.galleryImages ?? [];
  const gallery = explicitGallery.length > 0 ? explicitGallery : manifestGallery;
  const hero = explicitHero ?? manifestEntry?.heroImage ?? PRODUCT_MEDIA_PLACEHOLDER;
  const thumb = explicitThumb ?? manifestEntry?.thumbnail ?? hero;

  return {
    code,
    gallery,
    hasMedia: hero !== PRODUCT_MEDIA_PLACEHOLDER,
    hero,
    thumb
  };
}

export function hasProductMedia(product: ProductMediaInput) {
  return getProductMedia(product).hasMedia;
}