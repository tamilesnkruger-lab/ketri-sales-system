import { supabase } from "@/lib/supabase";

export const PRODUCT_IMAGES_BUCKET = "product-images";
export const PRODUCT_IMAGE_MAX_SIZE = 5 * 1024 * 1024;
export const PRODUCT_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];

export type ProductImageSlot = "hero" | "gallery-1" | "gallery-2" | "gallery-3";

export type ProductImageUploadResult = {
  path: string;
  publicUrl: string;
  thumbPath?: string;
  thumbUrl?: string;
};

function assertBrowser() {
  if (typeof window === "undefined") {
    throw new Error("Upload de imagem disponível somente no navegador.");
  }
}

export function sanitizeProductCode(productCode: string) {
  return productCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
}

export function validateProductImageFile(file: File) {
  if (!PRODUCT_IMAGE_MIME_TYPES.includes(file.type)) {
    return "Use uma imagem JPG, PNG ou WebP.";
  }

  if (file.size > PRODUCT_IMAGE_MAX_SIZE) {
    return "Use uma imagem de até 5 MB.";
  }

  return "";
}

function loadImage(file: File) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);

    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Não foi possível ler a imagem selecionada."));
    };
    image.src = url;
  });
}

async function imageToWebp(file: File, maxSize: number, quality: number) {
  assertBrowser();
  const image = await loadImage(file);
  const scale = Math.min(1, maxSize / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Não foi possível preparar a imagem para upload.");
  }

  canvas.width = width;
  canvas.height = height;
  context.drawImage(image, 0, 0, width, height);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Não foi possível converter a imagem para WebP."));
        return;
      }

      resolve(blob);
    }, "image/webp", quality);
  });
}

function publicUrlFor(path: string) {
  if (!supabase) return "";
  return supabase.storage.from(PRODUCT_IMAGES_BUCKET).getPublicUrl(path).data.publicUrl;
}

function versionedPublicUrlFor(path: string, version: string) {
  const url = publicUrlFor(path);

  if (!url) return "";

  return `${url}${url.includes("?") ? "&" : "?"}v=${version}`;
}

export function productImagePath(productCode: string, slot: ProductImageSlot) {
  const code = sanitizeProductCode(productCode);

  if (!code) {
    throw new Error("Informe o código do produto antes de enviar imagens.");
  }

  return `${code}/${slot}.webp`;
}

export async function uploadProductImage(productCode: string, slot: ProductImageSlot, file: File): Promise<ProductImageUploadResult> {
  if (!supabase) {
    throw new Error("Supabase não está configurado para upload.");
  }

  const validationError = validateProductImageFile(file);

  if (validationError) {
    throw new Error(validationError);
  }

  const version = Date.now().toString();
  const maxSize = slot === "hero" ? 1600 : 1200;
  const blob = await imageToWebp(file, maxSize, 0.86);
  const path = productImagePath(productCode, slot);
  const { error } = await supabase.storage.from(PRODUCT_IMAGES_BUCKET).upload(path, blob, {
    cacheControl: "31536000",
    contentType: "image/webp",
    upsert: true
  });

  if (error) {
    throw new Error(error.message || "Erro ao enviar imagem.");
  }

  if (slot !== "hero") {
    return { path, publicUrl: versionedPublicUrlFor(path, version) };
  }

  const thumbPath = productImagePath(productCode, "hero").replace("/hero.webp", "/thumb.webp");
  const thumbBlob = await imageToWebp(file, 640, 0.82);
  const { error: thumbError } = await supabase.storage.from(PRODUCT_IMAGES_BUCKET).upload(thumbPath, thumbBlob, {
    cacheControl: "31536000",
    contentType: "image/webp",
    upsert: true
  });

  if (thumbError) {
    throw new Error(thumbError.message || "Erro ao enviar miniatura.");
  }

  return { path, publicUrl: versionedPublicUrlFor(path, version), thumbPath, thumbUrl: versionedPublicUrlFor(thumbPath, version) };
}
