import { productMediaManifest } from "@/lib/product-media-manifest";
import type { Product } from "@/lib/types";

type ProductMediaInput = Pick<Product, "sku" | "imageUrl" | "heroImage" | "thumbnail" | "galleryImages">;

export type ProductMedia = {
  code: string;
  hero: string;
  thumb: string;
  gallery: string[];
  hasMedia: boolean;
};

export const PRODUCT_MEDIA_PLACEHOLDER = "/landing-pets-b2b/placeholders/collection-card.svg";


function normalizeProductCode(productCode: string) {
  return productCode.trim().toUpperCase();
}

function isSupportedImage(src?: string | null) {
  return Boolean(src?.startsWith("/") || src?.startsWith("https://") || src?.startsWith("http://"));
}

function resolveImage(src?: string | null) {
  return isSupportedImage(src) ? src : null;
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
  const explicitHero = resolveImage(productOverrides?.heroImage) ?? resolveImage(productOverrides?.imageUrl);
  const explicitThumb = resolveImage(productOverrides?.thumbnail);
  const explicitGallery = productOverrides?.galleryImages?.map(resolveImage).filter(isResolvedImage) ?? [];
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