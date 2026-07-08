"use client";

import Image from "next/image";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowUpDown,
  Check,
  Copy,
  Eye,
  Filter,
  ImageIcon,
  PackagePlus,
  Pencil,
  Plus,
  Star,
  X
} from "lucide-react";
import clsx from "clsx";
import { currency } from "@/lib/format";
import { getProductWholesalePrice } from "@/lib/product-commercial-pricing";
import { type ProductImageSlot, uploadProductImage, validateProductImageFile } from "@/lib/product-image-storage";
import { getProductMedia, hasProductMedia } from "@/lib/product-media";
import type { Client, Product, ProductFormData, QuoteFormData, UserRole } from "@/lib/types";

type ProductsViewProps = {
  clients: Client[];
  currentSellerId: string;
  isRealSession: boolean;
  products: Product[];
  productCreationNotice?: string;
  productToEditSku?: string | null;
  query: string;
  role: UserRole;
  onCreateProduct: (product: ProductFormData) => Promise<Product>;
  onCreateQuote: (quote: QuoteFormData) => Promise<void>;
  onDeleteProduct: (product: Product) => Promise<void>;
  onProductEditHandled?: () => void;
  onSetProductActive: (product: Product, active: boolean) => Promise<void>;
  onUpdateProduct: (id: string, product: ProductFormData) => Promise<void>;
};

type QuickFilter =
  | "todos"
  | "gateiros"
  | "cachorros"
  | "clinicas"
  | "enriquecimento"
  | "presentes"
  | "herois"
  | "favoritos"
  | "com foto"
  | "sem foto"
  | "ativos"
  | "inativos";

type SortKey = "name" | "category" | "b2bPrice" | "b2cPrice" | "sku" | "bestSellers" | "recent";

type ProductDetailsFields = Product & {
  description?: string | null;
  material?: string | null;
  dimensions?: string | null;
  weight?: string | null;
  colors?: string[] | string | null;
  observations?: string | null;
  productionTime?: string | null;
  kitNames?: string[];
};

const emptyProductForm: ProductFormData = {
  sku: "",
  name: "",
  category: "",
  price: 0,
  b2bPrice: null,
  b2cPrice: null,
  costPrice: null,
  imageUrl: "",
  heroImage: null,
  thumbnail: null,
  galleryImages: [],
  tags: [],
  featured: false,
  favorite: false,
  stockStatus: "disponivel"
};

const quickFilters: { id: QuickFilter; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "gateiros", label: "Gateiros" },
  { id: "cachorros", label: "Cachorros" },
  { id: "clinicas", label: "Clínicas" },
  { id: "enriquecimento", label: "Enriquecimento" },
  { id: "presentes", label: "Presentes" },
  { id: "herois", label: "Produtos Herói" },
  { id: "favoritos", label: "Favoritos" },
  { id: "com foto", label: "Com imagem" },
  { id: "sem foto", label: "Sem imagem" },
  { id: "ativos", label: "Ativos" },
  { id: "inativos", label: "Inativos" }
];

const sortOptions: { id: SortKey; label: string }[] = [
  { id: "name", label: "Nome" },
  { id: "category", label: "Categoria" },
  { id: "b2bPrice", label: "Revenda" },
  { id: "b2cPrice", label: "Unidade" },
  { id: "sku", label: "Código" },
  { id: "bestSellers", label: "Mais vendidos" },
  { id: "recent", label: "Mais recentes" }
];

function formFromProduct(product: Product): ProductFormData {
  return {
    sku: product.sku,
    name: product.name,
    category: product.category,
    price: product.price,
    b2bPrice: product.b2bPrice ?? null,
    b2cPrice: product.b2cPrice ?? product.price,
    costPrice: product.costPrice ?? null,
    imageUrl: product.imageUrl ?? "",
    heroImage: product.heroImage ?? null,
    thumbnail: product.thumbnail ?? null,
    galleryImages: product.galleryImages ?? [],
    tags: uniqueLabels(product.tags ?? []),
    featured: product.featured ?? false,
    favorite: product.favorite ?? false,
    stockStatus: product.stockStatus === "pronto" ? "disponivel" : product.stockStatus
  };
}

function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function displayPrice(value?: number | null) {
  return value == null ? "Não informado" : currency(value);
}

function productB2cPrice(product: Product) {
  return product.b2cPrice ?? product.price;
}

function productB2bPrice(product: Product) {
  return product.b2bPrice ?? null;
}

function productWholesalePrice(product: Product) {
  return getProductWholesalePrice(product.sku);
}

function uniqueLabels(values: string[], limit?: number) {
  const seen = new Set<string>();
  const unique = values.filter((value) => {
    const label = value.trim();
    const key = normalizeText(label);

    if (!label || seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return typeof limit === "number" ? unique.slice(0, limit) : unique;
}

function tagList(product: Product) {
  const derived = [...(product.tags ?? [])];
  const text = normalizeText(`${product.category} ${product.name}`);
  const categoryKey = normalizeText(product.category);

  if (text.includes("gat") || text.includes("felin")) derived.push("Gateiros");
  if (text.includes("cao") || text.includes("cachorro") || text.includes("canin")) derived.push("Cachorros");
  if (text.includes("enriquec")) derived.push("Enriquecimento");
  if (text.includes("decor") || text.includes("wall art")) derived.push("Decoração");
  if (text.includes("passeio") || text.includes("coleira")) derived.push("Passeio");
  if (text.includes("clinic") || text.includes("vet")) derived.push("Clínicas");
  if (text.includes("personal")) derived.push("Personalizados");

  return uniqueLabels(derived.filter((tag) => normalizeText(tag) !== categoryKey), 4);
}

function stockLabel(status: Product["stockStatus"]) {
  const normalized = status === "pronto" ? "disponivel" : status;

  const labels: Record<string, string> = {
    disponivel: "Disponível",
    "sob encomenda": "Sob encomenda",
    indisponivel: "Indisponível",
    "em producao": "Em produção"
  };

  return labels[normalized] ?? status;
}

function stockClass(status: Product["stockStatus"]) {
  const normalized = status === "pronto" ? "disponivel" : status;

  if (normalized === "disponivel") return "bg-leaf/10 text-leaf";
  if (normalized === "sob encomenda") return "bg-sky/10 text-sky";
  if (normalized === "em producao") return "bg-maize/20 text-ink";
  return "bg-coral/10 text-coral";
}

function categoryClass(tag: string) {
  const normalized = normalizeText(tag);

  if (normalized.includes("gat")) return "bg-sky/10 text-sky";
  if (normalized.includes("cach") || normalized.includes("cao")) return "bg-leaf/10 text-leaf";
  if (normalized.includes("clinic")) return "bg-coral/10 text-coral";
  if (normalized.includes("enriquec")) return "bg-maize/20 text-ink";
  return "bg-black/[0.04] text-ink/70";
}

function productDescription(product: Product) {
  const details = product as ProductDetailsFields;
  return details.description?.trim() || "Descrição em desenvolvimento.";
}

function formatDetailValue(value: string[] | string | null | undefined) {
  if (Array.isArray(value)) return value.filter(Boolean).join(", ");
  return value?.trim() ?? "";
}

function productInformation(product: Product) {
  const details = product as ProductDetailsFields;

  return [
    { label: "Material", value: formatDetailValue(details.material) },
    { label: "Dimensões", value: formatDetailValue(details.dimensions) },
    { label: "Peso", value: formatDetailValue(details.weight) },
    { label: "Cores", value: formatDetailValue(details.colors) },
    { label: "Observações", value: formatDetailValue(details.observations) },
    { label: "Tempo de produção", value: formatDetailValue(details.productionTime) }
  ].filter((item) => item.value.length > 0);
}

function productIdealTargets(product: Product) {
  return tagList(product);
}

function productKitNames(product: Product) {
  return (product as ProductDetailsFields).kitNames?.filter(Boolean) ?? [];
}

function productPricesText(product: Product) {
  return [
    `Unidade: ${displayPrice(productB2cPrice(product))}`,
    `Revenda: ${displayPrice(productB2bPrice(product))}`,
    `Atacado: ${displayPrice(productWholesalePrice(product))}`
  ].join("\n");
}

function gallerySlotIndex(slot: ProductImageSlot) {
  return slot === "gallery-1" ? 0 : slot === "gallery-2" ? 1 : slot === "gallery-3" ? 2 : -1;
}

function slotLabel(slot: ProductImageSlot) {
  if (slot === "hero") return "foto principal";
  return slot.replace("gallery-", "galeria ");
}

function matchesFilter(product: Product, filter: QuickFilter) {
  const text = normalizeText(`${product.name} ${product.category} ${product.sku} ${(product.tags ?? []).join(" ")}`);
  const hasImage = hasProductMedia(product);
  const isActive = product.active !== false;

  if (filter === "todos") return true;
  if (filter === "gateiros") return text.includes("gat") || text.includes("felin");
  if (filter === "cachorros") return text.includes("cao") || text.includes("cachorro") || text.includes("canin");
  if (filter === "clinicas") return text.includes("clinic") || text.includes("vet");
  if (filter === "enriquecimento") return text.includes("enriquec");
  if (filter === "presentes") return text.includes("presente") || text.includes("decor") || text.includes("chaveiro");
  if (filter === "herois") return product.featured === true;
  if (filter === "favoritos") return product.favorite === true;
  if (filter === "com foto") return hasImage;
  if (filter === "sem foto") return !hasImage;
  if (filter === "ativos") return isActive;
  if (filter === "inativos") return !isActive;

  return true;
}


function ProductImagePreview({ label, src }: { label: string; src?: string | null }) {
  const [hasError, setHasError] = useState(false);
  const imagePath = src?.trim() ?? "";
  const canPreview = imagePath.startsWith("/") || imagePath.startsWith("https://") || imagePath.startsWith("data:image/");

  useEffect(() => {
    setHasError(false);
  }, [imagePath]);

  return (
    <div className="relative aspect-[4/3] overflow-hidden rounded-lg border border-black/10 bg-black/[0.03]">
      {imagePath && canPreview && !hasError ? (
        <Image alt={label} className="object-cover" fill sizes="220px" src={imagePath} unoptimized={imagePath.startsWith("data:image/")} onError={() => setHasError(true)} />
      ) : (
        <div className="absolute inset-0 grid place-items-center px-4 text-center text-xs font-bold text-ink/45">
          <span className="grid justify-items-center gap-2">
            <ImageIcon className="h-7 w-7" />
            {imagePath ? "Imagem não encontrada" : "Sem imagem"}
          </span>
        </div>
      )}
    </div>
  );
}

function sortProducts(products: Product[], sort: SortKey) {
  return [...products].sort((a, b) => {
    if (sort === "category") return a.category.localeCompare(b.category) || a.name.localeCompare(b.name);
    if (sort === "b2bPrice") return (productB2bPrice(a) ?? Number.MAX_SAFE_INTEGER) - (productB2bPrice(b) ?? Number.MAX_SAFE_INTEGER);
    if (sort === "b2cPrice") return productB2cPrice(a) - productB2cPrice(b);
    if (sort === "sku") return a.sku.localeCompare(b.sku);
    if (sort === "bestSellers") return Number(b.featured ?? false) - Number(a.featured ?? false) || a.name.localeCompare(b.name);
    if (sort === "recent") return b.sku.localeCompare(a.sku);
    return a.name.localeCompare(b.name);
  });
}

export function ProductsView({
  clients,
  currentSellerId,
  isRealSession,
  products,
  productCreationNotice,
  productToEditSku,
  query,
  role,
  onCreateProduct,
  onCreateQuote,
  onProductEditHandled,
  onSetProductActive,
  onUpdateProduct
}: ProductsViewProps) {
  const canManage = role === "admin";
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormData>(emptyProductForm);
  const [formError, setFormError] = useState("");
  const [catalogMessage, setCatalogMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("todos");
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedMediaSrc, setSelectedMediaSrc] = useState<string | null>(null);
  const [pendingImageFiles, setPendingImageFiles] = useState<Partial<Record<ProductImageSlot, File>>>({});
  const [pendingImagePreviews, setPendingImagePreviews] = useState<Partial<Record<ProductImageSlot, string>>>({});
  const [imageUploadStatus, setImageUploadStatus] = useState<Partial<Record<ProductImageSlot, string>>>({});
  const [uploadingSlot, setUploadingSlot] = useState<ProductImageSlot | null>(null);
  const manageableClients = useMemo(
    () => (role === "admin" ? clients : clients.filter((client) => client.sellerId === currentSellerId)),
    [clients, currentSellerId, role]
  );
  const [quoteClientId, setQuoteClientId] = useState("");

  useEffect(() => {
    if (quoteClientId && !manageableClients.some((client) => client.id === quoteClientId)) {
      setQuoteClientId("");
    }
  }, [manageableClients, quoteClientId]);

  useEffect(() => {
    if (!selectedProduct) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSelectedProduct(null);
        setSelectedMediaSrc(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedProduct]);

  const filteredProducts = useMemo(() => {
    const normalizedQuery = normalizeText(query.trim());
    const filtered = products.filter((product) => {
      const searchTarget = normalizeText(`${product.name} ${product.sku} ${product.category} ${(product.tags ?? []).join(" ")}`);
      return (!normalizedQuery || searchTarget.includes(normalizedQuery)) && matchesFilter(product, quickFilter);
    });

    return sortProducts(filtered, sortKey);
  }, [products, query, quickFilter, sortKey]);

  const hasQuoteClient = Boolean(quoteClientId);
  const activeCount = products.filter((product) => product.active !== false).length;
  const photoCount = products.filter(hasProductMedia).length;

  function openNewProduct() {
    setEditingProduct(null);
    setForm(emptyProductForm);
    setFormError("");
    setPendingImageFiles({});
    setPendingImagePreviews({});
    setImageUploadStatus({});
    setUploadingSlot(null);
    setIsFormOpen(true);
  }

  function openEditProduct(product: Product) {
    setEditingProduct(product);
    setForm(formFromProduct(product));
    setFormError("");
    setPendingImageFiles({});
    setPendingImagePreviews({});
    setImageUploadStatus({});
    setUploadingSlot(null);
    setIsFormOpen(true);
    setSelectedProduct(null);
    setSelectedMediaSrc(null);
  }

  useEffect(() => {
    if (!productToEditSku || !canManage) return;

    const product = products.find((item) => item.sku.trim().toUpperCase() === productToEditSku.trim().toUpperCase());
    if (!product) return;

    openEditProduct(product);
    setCatalogMessage(productCreationNotice || "Produto criado com sucesso. Agora você pode adicionar fotos, descrição, estoque e outras informações.");
    onProductEditHandled?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canManage, productCreationNotice, productToEditSku, products]);

  function openProductDetails(product: Product) {
    const media = getProductMedia(product);
    setSelectedProduct(product);
    setSelectedMediaSrc(media.hero);
  }

  function closeProductDetails() {
    setSelectedProduct(null);
    setSelectedMediaSrc(null);
  }

  function closeForm() {
    setIsFormOpen(false);
    setEditingProduct(null);
    setForm(emptyProductForm);
    setFormError("");
    setPendingImageFiles({});
    setPendingImagePreviews({});
    setImageUploadStatus({});
    setUploadingSlot(null);
  }

  function updateTags(value: string) {
    setForm((current) => ({
      ...current,
      tags: uniqueLabels(value.split(","))
    }));
  }

  function handleImageFileChange(slot: ProductImageSlot, file?: File) {
    if (!file) return;

    const validationError = validateProductImageFile(file);

    if (validationError) {
      setImageUploadStatus((current) => ({ ...current, [slot]: validationError }));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setPendingImageFiles((current) => ({ ...current, [slot]: file }));
      setPendingImagePreviews((current) => ({ ...current, [slot]: String(reader.result) }));
      setImageUploadStatus((current) => ({ ...current, [slot]: "Nova imagem selecionada." }));
    };
    reader.onerror = () => setImageUploadStatus((current) => ({ ...current, [slot]: "Não foi possível ler a imagem selecionada." }));
    reader.readAsDataURL(file);
  }

  async function uploadSelectedImage(slot: ProductImageSlot) {
    const file = pendingImageFiles[slot];

    if (!file) {
      setImageUploadStatus((current) => ({ ...current, [slot]: "Selecione uma imagem antes de enviar." }));
      return;
    }

    setUploadingSlot(slot);
    setImageUploadStatus((current) => ({ ...current, [slot]: "Enviando..." }));

    try {
      const result = await uploadProductImage(form.sku, slot, file);
      setForm((current) => {
        if (slot === "hero") {
          return {
            ...current,
            imageUrl: result.publicUrl,
            heroImage: result.publicUrl,
            thumbnail: result.thumbUrl ?? result.publicUrl
          };
        }

        const index = gallerySlotIndex(slot);
        const galleryImages = [...(current.galleryImages ?? [])];
        galleryImages[index] = result.publicUrl;

        return {
          ...current,
          galleryImages: galleryImages.filter(Boolean)
        };
      });
      setPendingImageFiles((current) => {
        const next = { ...current };
        delete next[slot];
        return next;
      });
      setPendingImagePreviews((current) => {
        const next = { ...current };
        delete next[slot];
        return next;
      });
      setImageUploadStatus((current) => ({ ...current, [slot]: "Upload concluído. Salve o produto para persistir o vínculo." }));
    } catch (error) {
      setImageUploadStatus((current) => ({ ...current, [slot]: error instanceof Error ? error.message : "Erro ao enviar imagem." }));
    } finally {
      setUploadingSlot(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");

    const b2cPrice = form.b2cPrice ?? form.price;

    if (!form.sku.trim() || !form.name.trim() || !form.category.trim() || b2cPrice < 0 || form.price < 0) {
      setFormError("Informe código, produto, categoria e preço válido.");
      return;
    }

    setIsSaving(true);

    try {
      const payload = {
        ...form,
        price: b2cPrice,
        b2cPrice
      };

      if (editingProduct) {
        await onUpdateProduct(editingProduct.id, payload);
      } else {
        await onCreateProduct(payload);
      }

      closeForm();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Não foi possível salvar o produto.");
    } finally {
      setIsSaving(false);
    }
  }

  async function copyText(text: string, successMessage: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCatalogMessage(successMessage);
    } catch {
      setCatalogMessage("Não foi possível copiar automaticamente.");
    }
  }

  async function copyProductInfo(product: Product, mode: "summary" | "description") {
    const text =
      mode === "summary"
        ? `${product.name}
Código: ${product.sku}
Categoria: ${product.category}
${productPricesText(product)}
Disponibilidade: ${stockLabel(product.stockStatus)}`
        : productDescription(product);

    await copyText(text, mode === "summary" ? "Informações copiadas." : "Descrição copiada.");
  }

  async function copyProductCode(product: Product) {
    await copyText(product.sku, "Código copiado.");
  }

  async function copyProductPrices(product: Product) {
    await copyText(productPricesText(product), "Preços copiados.");
  }

  async function addToQuote(product: Product) {
    setCatalogMessage("");
    const client = manageableClients.find((item) => item.id === quoteClientId);

    if (!client) {
      setCatalogMessage("Selecione um cliente para gerar o orçamento.");
      return;
    }

    setIsSaving(true);

    try {
      await onCreateQuote({
        clientId: client.id,
        sellerId: client.sellerId,
        status: "rascunho",
        items: [
          {
            productId: product.id,
            quantity: 1,
            unitPrice: productB2bPrice(product) ?? productB2cPrice(product)
          }
        ]
      });
      setCatalogMessage(`Orçamento criado para ${client.name} com ${product.name}.`);
    } catch (error) {
      setCatalogMessage(error instanceof Error ? error.message : "Não foi possível adicionar ao orçamento.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <section className="rounded-lg border border-black/10 bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-ink">Biblioteca Comercial</h2>
            <p className="mt-1 max-w-2xl text-sm text-ink/60">
              Consulte produtos, copie nome e preço e, se houver cliente selecionado, adicione itens a um orçamento rápido.
            </p>
          </div>
          {canManage && (
            <button
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-ink px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
              onClick={openNewProduct}
              type="button"
            >
              <Plus className="h-4 w-4" />
              Novo produto
            </button>
          )}
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div className="rounded-lg bg-black/[0.03] px-3 py-3">
            <p className="text-xs font-bold uppercase text-ink/45">Produtos ativos</p>
            <strong className="text-xl text-ink">{activeCount}</strong>
          </div>
          <div className="rounded-lg bg-black/[0.03] px-3 py-3">
            <p className="text-xs font-bold uppercase text-ink/45">Com foto cadastrada</p>
            <strong className="text-xl text-ink">{photoCount}</strong>
          </div>
          <label className="grid gap-1 rounded-lg bg-black/[0.03] px-3 py-3 text-sm font-semibold text-ink">
            Cliente para orçamento rápido (opcional)
            <select
              className="h-9 rounded-lg border border-black/10 bg-white px-3 text-sm font-normal"
              value={quoteClientId}
              onChange={(event) => setQuoteClientId(event.target.value)}
            >
              <option value="">Sem cliente selecionado</option>
              {manageableClients.map((client) => (
                <option key={client.id} value={client.id}>{client.name}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-sm font-bold text-ink/60">
            <Filter className="h-4 w-4" />
            Filtros
          </span>
          {quickFilters.map((filter) => (
            <button
              key={filter.id}
              className={clsx(
                "h-9 rounded-lg border px-3 text-xs font-bold transition",
                quickFilter === filter.id
                  ? "border-ink bg-ink text-white"
                  : "border-black/10 bg-white text-ink/70 hover:border-ink/30"
              )}
              onClick={() => setQuickFilter(filter.id)}
              type="button"
            >
              {filter.label}
            </button>
          ))}
        </div>

        <label className="mt-4 flex max-w-xs items-center gap-2 text-sm font-semibold text-ink/70">
          <ArrowUpDown className="h-4 w-4" />
          Ordenar por
          <select
            className="h-9 flex-1 rounded-lg border border-black/10 bg-white px-3 text-sm font-normal"
            value={sortKey}
            onChange={(event) => setSortKey(event.target.value as SortKey)}
          >
            {sortOptions.map((option) => (
              <option key={option.id} value={option.id}>{option.label}</option>
            ))}
          </select>
        </label>
      </section>

      {catalogMessage && (
        <div className="rounded-lg border border-sky/20 bg-sky/10 px-4 py-3 text-sm font-semibold text-sky">
          {catalogMessage}
        </div>
      )}

      {canManage && isFormOpen && (() => {
        const previewProduct: Product = {
          id: editingProduct?.id ?? "preview-product",
          sku: form.sku || editingProduct?.sku || "PREVIEW",
          name: form.name || editingProduct?.name || "Produto",
          category: form.category || editingProduct?.category || "Categoria",
          price: form.price,
          stockStatus: form.stockStatus,
          imageUrl: form.imageUrl,
          heroImage: form.heroImage,
          thumbnail: form.thumbnail,
          galleryImages: form.galleryImages ?? [],
          tags: form.tags,
          featured: form.featured,
          favorite: form.favorite
        };
        const mediaPreview = getProductMedia(previewProduct);
        const mainPreview = form.imageUrl?.trim() || (mediaPreview.hasMedia ? mediaPreview.hero : "");
        const galleryPreview = Array.from({ length: 3 }, (_, index) => (form.galleryImages?.[index] ?? mediaPreview.gallery[index] ?? ""));
        const activeLabel = editingProduct?.active === false ? "Inativo" : "Ativo";

        return (
          <form className="grid gap-5 rounded-lg border border-black/10 bg-white p-4" onSubmit={handleSubmit}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-ink">
                  {editingProduct ? "Editar produto" : "Novo produto"}
                </h3>
                <p className="text-sm text-ink/55">{productCreationNotice && editingProduct ? productCreationNotice : "Campos comerciais do catálogo e dados internos de administração."}</p>
              </div>
              <button className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-black/10" onClick={closeForm} type="button">
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div className="rounded-lg border border-coral/30 bg-coral/10 px-3 py-2 text-sm font-semibold text-coral">
                {formError}
              </div>
            )}

            {!isRealSession && (
              <div className="rounded-lg border border-maize/40 bg-maize/15 px-3 py-2 text-sm font-semibold text-ink">
                Modo demonstração: entre com Supabase para salvar produtos reais.
              </div>
            )}

            <section className="grid gap-3 rounded-lg border border-black/10 p-4">
              <div>
                <h4 className="text-sm font-bold text-ink">Dados básicos</h4>
                <p className="text-xs font-semibold text-ink/45">Identificação comercial usada nos cards e orçamentos.</p>
              </div>
              <div className="grid gap-3 md:grid-cols-6">
                <label className="grid gap-1 text-sm font-semibold text-ink/70">
                  Código
                  <input className="h-10 rounded-lg border border-black/10 px-3 text-sm font-normal" value={form.sku} onChange={(event) => setForm((current) => ({ ...current, sku: event.target.value }))} />
                </label>
                <label className="grid gap-1 text-sm font-semibold text-ink/70 md:col-span-2">
                  Nome do produto
                  <input className="h-10 rounded-lg border border-black/10 px-3 text-sm font-normal" value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} />
                </label>
                <label className="grid gap-1 text-sm font-semibold text-ink/70">
                  Categoria
                  <input className="h-10 rounded-lg border border-black/10 px-3 text-sm font-normal" value={form.category} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))} />
                </label>
                <label className="grid gap-1 text-sm font-semibold text-ink/70 md:col-span-2">
                  Tags
                  <input className="h-10 rounded-lg border border-black/10 px-3 text-sm font-normal" value={(form.tags ?? []).join(", ")} onChange={(event) => updateTags(event.target.value)} />
                </label>
                <label className="grid gap-1 text-sm font-semibold text-ink/70 md:col-span-6">
                  Descrição
                  <textarea className="min-h-20 rounded-lg border border-black/10 px-3 py-2 text-sm font-normal text-ink/65" readOnly value={editingProduct ? productDescription(editingProduct) : "Descrição em desenvolvimento."} />
                  <span className="text-xs font-semibold text-ink/45">Campo preparado para exibição comercial; o cadastro atual ainda não possui coluna persistente de descrição.</span>
                </label>
              </div>
            </section>

            <section className="grid gap-3 rounded-lg border border-black/10 p-4">
              <div>
                <h4 className="text-sm font-bold text-ink">Preços</h4>
                <p className="text-xs font-semibold text-ink/45">Valores exibidos comercialmente; custo permanece restrito ao Admin.</p>
              </div>
              <div className="grid gap-3 md:grid-cols-4">
                <label className="grid gap-1 text-sm font-semibold text-ink/70">
                  Unidade
                  <input className="h-10 rounded-lg border border-black/10 px-3 text-sm font-normal" min="0" step="0.01" type="number" value={form.b2cPrice ?? form.price} onChange={(event) => setForm((current) => ({ ...current, b2cPrice: Number(event.target.value), price: Number(event.target.value) }))} />
                </label>
                <label className="grid gap-1 text-sm font-semibold text-ink/70">
                  Revenda
                  <input className="h-10 rounded-lg border border-black/10 px-3 text-sm font-normal" min="0" step="0.01" type="number" value={form.b2bPrice ?? ""} onChange={(event) => setForm((current) => ({ ...current, b2bPrice: event.target.value === "" ? null : Number(event.target.value) }))} />
                </label>
                <label className="grid gap-1 text-sm font-semibold text-ink/70">
                  Atacado
                  <input className="h-10 rounded-lg border border-black/10 bg-black/[0.025] px-3 text-sm font-normal text-ink/60" readOnly value={editingProduct ? displayPrice(productWholesalePrice(editingProduct)) : "Tabela oficial"} />
                </label>
                <label className="grid gap-1 text-sm font-semibold text-ink/70">
                  Custo
                  <input className="h-10 rounded-lg border border-black/10 px-3 text-sm font-normal" min="0" step="0.01" type="number" value={form.costPrice ?? ""} onChange={(event) => setForm((current) => ({ ...current, costPrice: event.target.value === "" ? null : Number(event.target.value) }))} />
                </label>
              </div>
            </section>

            <section className="grid gap-4 rounded-lg border border-black/10 p-4">
              <div>
                <h4 className="text-sm font-bold text-ink">Imagens do produto</h4>
                <p className="text-xs font-semibold text-ink/45">Envie imagens para o Storage ou mantenha caminhos/URLs oficiais como fallback manual.</p>
              </div>
              <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
                <ProductImagePreview label="Foto principal" src={pendingImagePreviews.hero ?? mainPreview} />
                <div className="grid content-start gap-3">
                  <label className="grid gap-1 text-sm font-semibold text-ink/70">
                    Caminho/URL da foto principal
                    <input className="h-10 rounded-lg border border-black/10 px-3 text-sm font-normal" placeholder={`/products/${form.sku || "CODIGO"}/hero.webp`} value={form.imageUrl ?? ""} onChange={(event) => setForm((current) => ({ ...current, imageUrl: event.target.value, heroImage: event.target.value }))} />
                  </label>
                  <label className="grid gap-1 text-sm font-semibold text-ink/70">
                    Nova foto principal
                    <input accept="image/jpeg,image/png,image/webp" className="rounded-lg border border-dashed border-black/15 bg-white px-3 py-2 text-sm font-normal file:mr-3 file:rounded-md file:border-0 file:bg-ink file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white" type="file" onChange={(event) => handleImageFileChange("hero", event.target.files?.[0])} />
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <button className="inline-flex h-9 w-fit items-center justify-center rounded-lg bg-ink px-3 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-60" disabled={!pendingImageFiles.hero || uploadingSlot === "hero" || !form.sku.trim()} onClick={() => uploadSelectedImage("hero")} type="button">
                      {uploadingSlot === "hero" ? "Enviando..." : "Enviar nova foto principal"}
                    </button>
                    {(form.imageUrl ?? "").trim() && (
                      <button className="inline-flex h-9 w-fit items-center justify-center rounded-lg border border-black/10 px-3 text-xs font-bold text-ink" onClick={() => setForm((current) => ({ ...current, imageUrl: "", heroImage: "" }))} type="button">
                        Limpar campo
                      </button>
                    )}
                  </div>
                  {imageUploadStatus.hero && <p className="text-xs font-semibold text-ink/55">{imageUploadStatus.hero}</p>}
                  <p className="text-xs font-semibold text-ink/45">Para imagens locais do catálogo, use caminhos como /products/CODIGO/hero.webp.</p>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                {(["gallery-1", "gallery-2", "gallery-3"] as const).map((slot, index) => {
                  const image = pendingImagePreviews[slot] ?? galleryPreview[index] ?? "";

                  return (
                    <div key={slot} className="grid gap-2 rounded-lg bg-black/[0.025] p-3">
                      <ProductImagePreview label={`Galeria ${index + 1}`} src={image} />
                      <label className="grid gap-1 text-xs font-bold uppercase text-ink/45">
                        gallery-{index + 1}
                        <input className="h-9 rounded-lg border border-black/10 bg-white px-3 text-sm font-normal normal-case text-ink/70" placeholder={`/products/${form.sku || "CODIGO"}/gallery-${index + 1}.webp`} value={form.galleryImages?.[index] ?? ""} onChange={(event) => setForm((current) => {
                          const galleryImages = [...(current.galleryImages ?? [])];
                          galleryImages[index] = event.target.value;
                          return { ...current, galleryImages };
                        })} />
                      </label>
                      <label className="grid gap-1 text-xs font-bold uppercase text-ink/45">
                        Nova imagem
                        <input accept="image/jpeg,image/png,image/webp" className="rounded-lg border border-dashed border-black/15 bg-white px-3 py-2 text-sm font-normal normal-case text-ink file:mr-2 file:rounded-md file:border-0 file:bg-ink file:px-2 file:py-1 file:text-xs file:font-bold file:text-white" type="file" onChange={(event) => handleImageFileChange(slot, event.target.files?.[0])} />
                      </label>
                      <button className="inline-flex h-9 items-center justify-center rounded-lg bg-ink px-3 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-60" disabled={!pendingImageFiles[slot] || uploadingSlot === slot || !form.sku.trim()} onClick={() => uploadSelectedImage(slot)} type="button">
                        {uploadingSlot === slot ? "Enviando..." : "Enviar imagem"}
                      </button>
                      {imageUploadStatus[slot] && <p className="text-xs font-semibold normal-case text-ink/55">{imageUploadStatus[slot]}</p>}
                    </div>
                  );
                })}
              </div>
              <p className="text-xs font-semibold text-ink/45">As imagens da galeria podem usar caminhos como /products/CODIGO/gallery-1.webp ou URLs retornadas pelo bucket product-images.</p>
            </section>

            <section className="grid gap-3 rounded-lg border border-black/10 p-4">
              <div>
                <h4 className="text-sm font-bold text-ink">Status</h4>
                <p className="text-xs font-semibold text-ink/45">Controle de disponibilidade e destaques comerciais.</p>
              </div>
              <div className="grid gap-3 md:grid-cols-[180px_1fr] md:items-end">
                <label className="grid gap-1 text-sm font-semibold text-ink/70">
                  Disponibilidade
                  <select className="h-10 rounded-lg border border-black/10 px-3 text-sm font-normal" value={form.stockStatus === "pronto" ? "disponivel" : form.stockStatus} onChange={(event) => setForm((current) => ({ ...current, stockStatus: event.target.value as ProductFormData["stockStatus"] }))}>
                    <option value="disponivel">Disponível</option>
                    <option value="sob encomenda">Sob encomenda</option>
                    <option value="indisponivel">Indisponível</option>
                    <option value="em producao">Em produção</option>
                  </select>
                </label>
                <div className="flex flex-wrap gap-4 text-sm font-semibold text-ink/70">
                  <label className="inline-flex items-center gap-2">
                    <input checked={form.featured ?? false} className="h-4 w-4 accent-leaf" type="checkbox" onChange={(event) => setForm((current) => ({ ...current, featured: event.target.checked }))} />
                    Produto Herói
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input checked={form.favorite ?? false} className="h-4 w-4 accent-leaf" type="checkbox" onChange={(event) => setForm((current) => ({ ...current, favorite: event.target.checked }))} />
                    Favorito
                  </label>
                  {editingProduct && (
                    <button className="inline-flex h-9 items-center justify-center rounded-lg border border-black/10 px-3 text-xs font-bold text-ink" onClick={() => onSetProductActive(editingProduct, editingProduct.active === false)} type="button">
                      {activeLabel}
                    </button>
                  )}
                </div>
              </div>
            </section>

            <div className="flex justify-end">
              <button className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-leaf px-5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60" disabled={isSaving || Boolean(uploadingSlot)} type="submit">
                <Check className="h-4 w-4" />
                {isSaving ? "Salvando..." : "Salvar produto"}
              </button>
            </div>
          </form>
        );
      })()}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {filteredProducts.map((product) => {
          const isActive = product.active !== false;
          const tags = tagList(product);
          const media = getProductMedia(product);

          return (
            <article
              key={product.id}
              className={clsx(
                "flex min-w-0 flex-col overflow-hidden rounded-lg border bg-white shadow-sm transition hover:shadow-soft",
                !isActive && "border-black/10 opacity-70",
                isActive && product.featured ? "border-maize/60" : "border-black/10"
              )}
            >
              <div className="flex min-h-full flex-col">
                <div className="relative flex aspect-[4/3] min-h-[190px] items-center justify-center overflow-hidden border-b border-black/10 bg-black/[0.03] sm:min-h-[220px]">
                  <Image
                    alt={product.name}
                    className="h-full w-full object-cover"
                    fill
                    sizes="(min-width: 1536px) 25vw, (min-width: 768px) 50vw, 100vw"
                    src={media.thumb}
                  />
                  {!media.hasMedia && (
                    <div className="absolute inset-0 grid justify-items-center gap-3 bg-white/70 px-5 py-14 text-center text-sm font-bold text-ink/45">
                      <ImageIcon className="h-10 w-10" />
                      Foto pendente
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="line-clamp-2 text-base font-bold leading-snug text-ink sm:text-lg">{product.name}</h3>
                        <p className="mt-1 text-sm font-semibold text-ink/50">Código {product.sku}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {product.featured && <span className="rounded-md bg-maize/25 px-2 py-1 text-xs font-bold text-ink">Herói</span>}
                        {product.favorite && <Star className="h-4 w-4 fill-maize text-maize" />}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="rounded-md bg-black/[0.04] px-2 py-1 text-xs font-bold text-ink/70">{product.category}</span>
                    {tags.map((tag) => (
                      <span key={tag} className={clsx("rounded-md px-2 py-1 text-xs font-bold", categoryClass(tag))}>{tag}</span>
                    ))}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className={clsx("rounded-md px-2 py-1 text-xs font-bold", stockClass(product.stockStatus))}>
                      {stockLabel(product.stockStatus)}
                    </span>
                    {canManage && (
                      <span className={clsx("rounded-md px-2 py-1 text-xs font-bold", isActive ? "bg-leaf/10 text-leaf" : "bg-black/5 text-ink/60")}>
                        {isActive ? "Ativo" : "Inativo"}
                      </span>
                    )}
                  </div>

                  <div className="mt-4 grid gap-2 rounded-lg bg-black/[0.025] p-4">
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <p className="text-xs font-bold uppercase text-ink/40">Unidade</p>
                      <p className="text-right text-sm font-bold text-ink">{displayPrice(productB2cPrice(product))}</p>
                    </div>
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <p className="text-xs font-bold uppercase text-ink/40">Revenda</p>
                      <p className="text-right text-sm font-bold text-ink">{displayPrice(productB2bPrice(product))}</p>
                    </div>
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <p className="text-xs font-bold uppercase text-ink/40">Atacado</p>
                      <p className="text-right text-sm font-bold text-ink">{displayPrice(productWholesalePrice(product))}</p>
                    </div>
                  </div>

                  {!hasQuoteClient && (
                    <p className="mt-auto pt-4 text-xs font-semibold text-ink/45">Selecione um cliente no topo para adicionar ao orçamento.</p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-3">
                    <button className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-ink px-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none" disabled={isSaving || !isActive || !hasQuoteClient} onClick={() => addToQuote(product)} type="button">
                      <PackagePlus className="h-4 w-4" />
                      Adicionar
                    </button>
                    <button className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-black/10 px-3 text-sm font-semibold sm:flex-none" onClick={() => copyProductPrices(product)} type="button">
                      <Copy className="h-4 w-4" />
                      Copiar preço
                    </button>
                    <button className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-ink bg-white px-3 text-sm font-semibold text-ink sm:flex-none" onClick={() => openProductDetails(product)} type="button">
                      <Eye className="h-4 w-4" />
                      Ver Produto
                    </button>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>


      {selectedProduct && (() => {
        const product = selectedProduct;
        const media = getProductMedia(product);
        const galleryImages = Array.from(new Set([media.hero, ...media.gallery]));
        const currentImage = selectedMediaSrc ?? media.hero;
        const infoItems = productInformation(product);
        const idealTargets = productIdealTargets(product);
        const kitNames = productKitNames(product);
        const isActive = product.active !== false;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-3 sm:p-6" onClick={closeProductDetails}>
            <section
              aria-modal="true"
              className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-lg bg-white shadow-soft"
              role="dialog"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-black/10 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase text-ink/45">Produto</p>
                  <h3 className="truncate text-lg font-bold text-ink">{product.name}</h3>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {canManage && (
                    <button className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-ink px-3 text-sm font-semibold text-white" onClick={() => openEditProduct(product)} type="button">
                      <Pencil className="h-4 w-4" />
                      Editar Produto
                    </button>
                  )}
                  <button className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-black/10" onClick={closeProductDetails} type="button">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
                <div className="space-y-3">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-lg border border-black/10 bg-black/[0.03]">
                    <Image
                      alt={product.name}
                      className="h-full w-full object-cover"
                      fill
                      sizes="(min-width: 1024px) 45vw, 100vw"
                      src={currentImage}
                    />
                    {!media.hasMedia && (
                      <div className="absolute inset-0 grid place-items-center bg-white/70 text-center text-sm font-bold text-ink/45">
                        <span className="grid justify-items-center gap-2">
                          <ImageIcon className="h-10 w-10" />
                          Foto pendente
                        </span>
                      </div>
                    )}
                  </div>

                  {galleryImages.length > 1 && (
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {galleryImages.map((image, index) => (
                        <button
                          key={image}
                          className={clsx(
                            "relative h-16 w-20 shrink-0 overflow-hidden rounded-lg border bg-black/[0.03]",
                            currentImage === image ? "border-ink" : "border-black/10"
                          )}
                          onClick={() => setSelectedMediaSrc(image)}
                          type="button"
                        >
                          <Image alt={product.name + " " + (index + 1)} className="object-cover" fill sizes="80px" src={image} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="min-w-0 space-y-5">
                  <header>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={clsx("rounded-md px-2 py-1 text-xs font-bold", stockClass(product.stockStatus))}>
                        {stockLabel(product.stockStatus)}
                      </span>
                      {canManage && (
                        <span className={clsx("rounded-md px-2 py-1 text-xs font-bold", isActive ? "bg-leaf/10 text-leaf" : "bg-black/5 text-ink/60")}>
                          {isActive ? "Ativo" : "Inativo"}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-3 text-2xl font-bold leading-tight text-ink">{product.name}</h2>
                    <p className="mt-1 text-sm font-semibold text-ink/55">Código {product.sku}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <span className="rounded-md bg-black/[0.04] px-2 py-1 text-xs font-bold text-ink/70">{product.category}</span>
                      {tagList(product).map((tag) => (
                        <span key={tag} className={clsx("rounded-md px-2 py-1 text-xs font-bold", categoryClass(tag))}>{tag}</span>
                      ))}
                    </div>
                  </header>

                  <section>
                    <h4 className="text-sm font-bold uppercase text-ink/45">Descrição</h4>
                    <p className="mt-2 text-sm leading-6 text-ink/70">{productDescription(product)}</p>
                  </section>

                  {infoItems.length > 0 && (
                    <section>
                      <h4 className="text-sm font-bold uppercase text-ink/45">Informações</h4>
                      <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                        {infoItems.map((item) => (
                          <div key={item.label} className="rounded-lg bg-black/[0.025] p-3">
                            <dt className="text-xs font-bold uppercase text-ink/40">{item.label}</dt>
                            <dd className="mt-1 text-sm font-semibold text-ink/75">{item.value}</dd>
                          </div>
                        ))}
                      </dl>
                    </section>
                  )}

                  <section>
                    <h4 className="text-sm font-bold uppercase text-ink/45">Preços</h4>
                    <div className="mt-2 grid gap-3 rounded-lg bg-black/[0.025] p-4 sm:grid-cols-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold uppercase text-ink/40">Unidade</p>
                        <p className="mt-1 break-words text-sm font-bold text-ink sm:text-base">{displayPrice(productB2cPrice(product))}</p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold uppercase text-ink/40">Revenda</p>
                        <p className="mt-1 break-words text-sm font-bold text-ink sm:text-base">{displayPrice(productB2bPrice(product))}</p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold uppercase text-ink/40">Atacado</p>
                        <p className="mt-1 break-words text-sm font-bold text-ink sm:text-base">{displayPrice(productWholesalePrice(product))}</p>
                      </div>
                    </div>
                  </section>

                  {idealTargets.length > 0 && (
                    <section>
                      <h4 className="text-sm font-bold uppercase text-ink/45">Ideal para</h4>
                      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                        {idealTargets.map((target) => (
                          <li key={target} className="rounded-lg bg-black/[0.025] px-3 py-2 text-sm font-semibold text-ink/70">{target}</li>
                        ))}
                      </ul>
                    </section>
                  )}

                  {kitNames.length > 0 && (
                    <section>
                      <h4 className="text-sm font-bold uppercase text-ink/45">Faz parte dos kits</h4>
                      <ul className="mt-2 grid gap-2">
                        {kitNames.map((kit) => (
                          <li key={kit} className="rounded-lg bg-black/[0.025] px-3 py-2 text-sm font-semibold text-ink/70">{kit}</li>
                        ))}
                      </ul>
                    </section>
                  )}

                  <div className="grid gap-2 sm:grid-cols-2">
                    <button className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-black/10 px-3 text-sm font-semibold" onClick={() => copyProductCode(product)} type="button">
                      <Copy className="h-4 w-4" />
                      Copiar código
                    </button>
                    <button className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-black/10 px-3 text-sm font-semibold" onClick={() => copyProductInfo(product, "description")} type="button">
                      <Copy className="h-4 w-4" />
                      Copiar descrição
                    </button>
                    <button className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-black/10 px-3 text-sm font-semibold" onClick={() => copyProductPrices(product)} type="button">
                      <Copy className="h-4 w-4" />
                      Copiar preços
                    </button>
                    <button className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-ink px-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60" disabled={isSaving || !isActive || !hasQuoteClient} onClick={() => addToQuote(product)} type="button">
                      <PackagePlus className="h-4 w-4" />
                      Adicionar ao orçamento
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </div>
        );
      })()}

      {filteredProducts.length === 0 && (
        <div className="rounded-lg border border-black/10 bg-white px-4 py-10 text-center">
          <p className="text-base font-bold text-ink">Nenhum produto encontrado</p>
          <p className="mt-1 text-sm font-semibold text-ink/55">Revise a busca, altere o filtro ou volte para Todos para visualizar a biblioteca completa.</p>
          <button className="mt-4 inline-flex h-10 items-center justify-center rounded-lg border border-black/10 px-4 text-sm font-bold text-ink" onClick={() => setQuickFilter("todos")} type="button">Limpar filtro</button>
        </div>
      )}
    </div>
  );
}