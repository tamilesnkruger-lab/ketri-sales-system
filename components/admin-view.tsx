"use client";

import { useMemo, useState } from "react";
import { Activity, ArrowLeft, Calculator, CheckCircle2, UserRound } from "lucide-react";
import { currency } from "@/lib/format";
import { getProductWholesalePrice } from "@/lib/product-commercial-pricing";
import type { Product, ProductFormData, User, UserRole } from "@/lib/types";

type AdminViewProps = {
  role: UserRole;
  users: User[];
  products: Product[];
  onCreateProduct: (product: ProductFormData) => Promise<Product>;
  onUpdateProduct: (id: string, product: ProductFormData) => Promise<void>;
  onProductCreated: (sku: string) => void;
};

type AdminToolView = "overview" | "price-calculator";
type CalculatorMode = "keep-current" | "recalculate-with-commission";
type ApplyMode = "keep-current" | "suggested-with-commission" | "resale-only" | "none";

type CalculatorInputs = {
  selectedProductId: string;
  sku: string;
  name: string;
  category: string;
  currentPrice: string;
  filamentGrams: string;
  printHours: string;
  filamentCostKg: string;
  printHourCost: string;
  packagingCost: string;
  wastePercent: string;
  minMarginPercent: string;
  recommendedMarginPercent: string;
  sellerCommissionPercent: string;
  commercialUnitMarkup: string;
  mode: CalculatorMode;
  applyMode: ApplyMode;
};

const newProductId = "__new_product__";

const defaultInputs: CalculatorInputs = {
  selectedProductId: newProductId,
  sku: "",
  name: "Produto novo",
  category: "",
  currentPrice: "0",
  filamentGrams: "120",
  printHours: "2",
  filamentCostKg: "100",
  printHourCost: "1",
  packagingCost: "0,50",
  wastePercent: "10",
  minMarginPercent: "115",
  recommendedMarginPercent: "130",
  sellerCommissionPercent: "12",
  commercialUnitMarkup: "2,30",
  mode: "recalculate-with-commission",
  applyMode: "suggested-with-commission"
};

function sanitizeNumberInput(value: string) {
  const cleaned = value.replace(/[^\d.,]/g, "");
  const lastSeparator = Math.max(cleaned.lastIndexOf(","), cleaned.lastIndexOf("."));

  if (lastSeparator === -1) return cleaned;

  const integerPart = cleaned.slice(0, lastSeparator).replace(/\D/g, "");
  const decimalPart = cleaned.slice(lastSeparator + 1).replace(/\D/g, "");
  return `${integerPart || "0"},${decimalPart}`;
}

function asNumber(value: string) {
  const cleaned = value.trim().replace(/[^\d.,-]/g, "");
  if (!cleaned || cleaned === "-") return 0;

  const lastComma = cleaned.lastIndexOf(",");
  const lastDot = cleaned.lastIndexOf(".");
  const lastSeparator = Math.max(lastComma, lastDot);

  if (lastSeparator === -1) {
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  const integerPart = cleaned.slice(0, lastSeparator).replace(/[^\d-]/g, "");
  const decimalPart = cleaned.slice(lastSeparator + 1).replace(/\D/g, "");
  const normalized = `${integerPart || "0"}.${decimalPart}`;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toInputValue(value?: number | null) {
  if (value == null || !Number.isFinite(value)) return "0";
  return String(value).replace(".", ",");
}

function roundToCommercial90(value: number) {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const base = Math.floor(value);
  const target = base + 0.9;
  return value <= target + 0.000001 ? Number(target.toFixed(2)) : Number((base + 1.9).toFixed(2));
}

function productUnitPrice(product: Product) {
  return product.b2cPrice ?? product.price;
}

function productResalePrice(product: Product) {
  return product.b2bPrice ?? null;
}

function productWholesalePrice(product: Product) {
  return getProductWholesalePrice(product.sku);
}

function productPayload(product: Product, overrides: Partial<ProductFormData>): ProductFormData {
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
    tags: product.tags ?? [],
    featured: product.featured ?? false,
    favorite: product.favorite ?? false,
    stockStatus: product.stockStatus === "pronto" ? "disponivel" : product.stockStatus,
    ...overrides
  };
}

function calculatePriceNumbers(inputs: CalculatorInputs) {
  const filamentGrams = asNumber(inputs.filamentGrams);
  const printHours = asNumber(inputs.printHours);
  const filamentCostKg = asNumber(inputs.filamentCostKg);
  const printHourCost = asNumber(inputs.printHourCost);
  const packagingCost = asNumber(inputs.packagingCost);
  const wastePercent = asNumber(inputs.wastePercent) / 100;
  const minMargin = asNumber(inputs.minMarginPercent) / 100;
  const recommendedMargin = asNumber(inputs.recommendedMarginPercent) / 100;
  const commission = asNumber(inputs.sellerCommissionPercent) / 100;
  const markup = asNumber(inputs.commercialUnitMarkup);
  const currentPrice = asNumber(inputs.currentPrice);

  const filamentCost = (filamentGrams / 1000) * filamentCostKg;
  const timeCost = printHours * printHourCost;
  const baseCost = filamentCost + timeCost + packagingCost;
  const totalCost = baseCost * (1 + wastePercent);
  const minimumWithCommission = commission < 1 ? (totalCost * (1 + minMargin)) / (1 - commission) : 0;
  const recommendedWithCommission = commission < 1 ? (totalCost * (1 + recommendedMargin)) / (1 - commission) : 0;
  const markupWithoutCommission = totalCost * markup;
  const suggestedWithoutCommission = roundToCommercial90(markupWithoutCommission);
  const suggestedWithCommission = commission < 1 ? roundToCommercial90(markupWithoutCommission / (1 - commission)) : 0;
  const isNewProduct = inputs.selectedProductId === newProductId;
  const currentCommission = currentPrice * commission;
  const currentProfitAfterCommission = currentPrice - currentCommission - totalCost;
  const currentNetMargin = currentPrice > 0 ? currentProfitAfterCommission / currentPrice : 0;
  const differenceToSuggested = suggestedWithCommission - currentPrice;
  const salePriceUsed = inputs.mode === "keep-current" && !isNewProduct && currentPrice > 0 ? currentPrice : suggestedWithCommission;
  const estimatedCommission = salePriceUsed * commission;
  const estimatedNetProfit = salePriceUsed - totalCost - estimatedCommission;
  const estimatedNetMargin = salePriceUsed > 0 ? estimatedNetProfit / salePriceUsed : 0;
  const recommendation = recommendationLabel(isNewProduct, currentPrice, minimumWithCommission, currentProfitAfterCommission, currentNetMargin);

  return {
    filamentCost,
    timeCost,
    baseCost,
    totalCost,
    minimumWithCommission,
    recommendedWithCommission,
    suggestedWithoutCommission,
    suggestedWithCommission,
    currentCommission,
    currentProfitAfterCommission,
    currentNetMargin,
    differenceToSuggested,
    salePriceUsed,
    estimatedCommission,
    estimatedNetProfit,
    estimatedNetMargin,
    isNewProduct,
    recommendation
  };
}

function newProductPayload(inputs: CalculatorInputs, numbers: ReturnType<typeof calculatePriceNumbers>): ProductFormData {
  const unitPrice = numbers.suggestedWithCommission;
  const resalePrice = roundToCommercial90(unitPrice * 0.62);
  const wholesalePrice = roundToCommercial90(unitPrice * 0.52);
  const minimumOrder = unitPrice < 20 ? 6 : unitPrice < 50 ? 3 : 1;
  const commercialLevel = unitPrice >= 80 ? "HEROI" : unitPrice >= 35 ? "CATALOGO" : "ENTRADA";

  return {
    sku: inputs.sku.trim().toUpperCase(),
    name: inputs.name.trim(),
    category: inputs.category.trim(),
    price: unitPrice,
    b2cPrice: unitPrice,
    b2bPrice: resalePrice,
    costPrice: Number(numbers.totalCost.toFixed(2)),
    imageUrl: "",
    heroImage: null,
    thumbnail: null,
    galleryImages: [],
    tags: [
      "origem:assistente_precos",
      `peso_filamento_g:${asNumber(inputs.filamentGrams)}`,
      `tempo_impressao_h:${asNumber(inputs.printHours)}`,
      `custo_filamento_kg:${asNumber(inputs.filamentCostKg)}`,
      `custo_hora:${asNumber(inputs.printHourCost)}`,
      `embalagem:${asNumber(inputs.packagingCost)}`,
      `perda_percentual:${asNumber(inputs.wastePercent)}`,
      `custo_base:${numbers.baseCost.toFixed(2)}`,
      `custo_total:${numbers.totalCost.toFixed(2)}`,
      `markup:${asNumber(inputs.commercialUnitMarkup)}`,
      `margem_minima_percentual:${asNumber(inputs.minMarginPercent)}`,
      `comissao_percentual:${asNumber(inputs.sellerCommissionPercent)}`,
      `preco_unidade:${unitPrice.toFixed(2)}`,
      `preco_revenda:${resalePrice.toFixed(2)}`,
      `preco_atacado:${wholesalePrice.toFixed(2)}`,
      `pedido_minimo:${minimumOrder}`,
      "status:disponivel",
      `nivel_comercial:${commercialLevel}`
    ],
    featured: commercialLevel === "HEROI",
    favorite: false,
    stockStatus: "disponivel"
  };
}

const categoryMarkupSuggestions: Record<string, number> = {
  "Chaveiros Pet": 3.2,
  "Wall Art Pets": 2.7,
  "Decoracao Pet": 2.5,
  "DecoraÃ§Ã£o Pet": 2.5,
  "Gateiros": 2.3,
  "Quem Ama Caes": 2.3,
  "Quem Ama CÃ£es": 2.3,
  "Comedouros e Potes Pet": 2.3,
  "Organizacao e Mesa": 2.3,
  "OrganizaÃ§Ã£o e Mesa": 2.3,
  "Clinicas Vet": 2.3,
  "ClÃ­nicas Vet": 2.3,
  "Enriquecimento para Gatos": 2.3,
  "Enriquecimento para Caes": 2.3,
  "Enriquecimento para CÃ£es": 2.3,
  "Passeio e Rotina Caes": 2.3,
  "Passeio e Rotina CÃ£es": 2.3
};

function markupForCategory(category: string) {
  return categoryMarkupSuggestions[category.trim()] ?? 2.3;
}

function recommendationLabel(isNewProduct: boolean, currentPrice: number, minimumWithCommission: number, currentProfitAfterCommission: number, currentNetMargin: number) {
  if (isNewProduct) return "Produto novo: use o preÃ§o sugerido com comissÃ£o.";
  if (currentProfitAfterCommission <= 0) return "Aumentar preÃ§o";
  if (currentPrice < minimumWithCommission) return "Aumentar preÃ§o";
  if (currentNetMargin < 0.2) return "Revisar margem";
  return "Manter preÃ§o atual";
}

function recommendationClass(recommendation: string) {
  if (recommendation === "Aumentar preÃ§o") return "bg-coral/10 text-coral";
  if (recommendation === "Revisar margem") return "bg-maize/30 text-ink";
  return "bg-leaf/10 text-leaf";
}

function AdminOverview({ role, users, onOpenCalculator }: { role: UserRole; users: User[]; onOpenCalculator: () => void }) {
  return (
    <div className="grid gap-4">
      <section className="rounded-lg border border-black/10 bg-white p-4">
        <div className="mb-4 flex items-center gap-2">
          <Calculator aria-hidden className="h-5 w-5 text-coral" />
          <h3 className="font-bold">Ferramentas</h3>
        </div>
        <button
          type="button"
          onClick={onOpenCalculator}
          className="w-full rounded-lg border border-black/10 bg-paper px-4 py-4 text-left transition hover:border-coral/40 hover:bg-coral/5 focus:outline-none focus:ring-2 focus:ring-coral/30 sm:max-w-md"
        >
          <p className="text-base font-bold text-ink">ðŸ’° Calculadora de PreÃ§os</p>
          <p className="mt-1 text-sm text-ink/60">Calcule automaticamente custos, margens e preÃ§os dos produtos.</p>
        </button>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-black/10 bg-white p-4">
          <div className="mb-4 flex items-center gap-2">
            <UserRound aria-hidden className="h-5 w-5 text-coral" />
            <h3 className="font-bold">Usuarios e permissoes</h3>
          </div>
          <div className="space-y-3">
            {users.map((user) => (
              <div key={user.id} className="flex items-center justify-between rounded-lg bg-paper px-3 py-3">
                <div>
                  <p className="font-semibold">{user.name}</p>
                  <p className="text-sm text-ink/60">{user.email}</p>
                </div>
                <span className="rounded-md bg-white px-2 py-1 text-xs font-bold">{user.role}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="rounded-lg border border-black/10 bg-white p-4">
          <div className="mb-4 flex items-center gap-2">
            <Activity aria-hidden className="h-5 w-5 text-leaf" />
            <h3 className="font-bold">Configuracoes da V1</h3>
          </div>
          <div className="space-y-3 text-sm text-ink/70">
            <p>Perfil atual: {role === "admin" ? "Admin ve toda a operaÃ§Ã£o." : "Vendedor ve carteira propria."}</p>
            <p>Clientes concentram status, historico, follow-ups e orcamentos.</p>
            <p>Produtos usam base unica para evitar duplicidade no catÃ¡logo.</p>
          </div>
        </section>
      </div>
    </div>
  );
}

function MetricCard({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="rounded-lg border border-black/10 bg-white p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-ink/50">{label}</p>
      <p className="mt-1 text-xl font-bold text-ink">{value}</p>
      {detail && <p className="mt-1 text-xs text-ink/55">{detail}</p>}
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
  suffix,
  helperText
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  suffix?: string;
  helperText?: string;
}) {
  return (
    <label className="grid gap-1 text-sm font-semibold text-ink/75">
      {label}
      <div className="flex items-center rounded-lg border border-black/10 bg-white px-3 py-2">
        <input
          value={value}
          onChange={(event) => onChange(sanitizeNumberInput(event.target.value))}
          className="w-full bg-transparent text-sm text-ink outline-none"
          inputMode="decimal"
          pattern="[0-9]*[,.]?[0-9]*"
        />
        {suffix && <span className="text-xs font-bold text-ink/45">{suffix}</span>}
      </div>
      {helperText && <span className="text-xs font-medium text-ink/45">{helperText}</span>}
    </label>
  );
}

function PriceCalculatorView({
  products,
  onBack,
  onCreateProduct,
  onUpdateProduct,
  onProductCreated
}: {
  products: Product[];
  onBack: () => void;
  onCreateProduct: AdminViewProps["onCreateProduct"];
  onUpdateProduct: AdminViewProps["onUpdateProduct"];
  onProductCreated: AdminViewProps["onProductCreated"];
}) {
  const [inputs, setInputs] = useState<CalculatorInputs>(defaultInputs);
  const [isApplying, setIsApplying] = useState(false);
  const [applyMessage, setApplyMessage] = useState("");
  const [duplicateProduct, setDuplicateProduct] = useState<Product | null>(null);

  const selectedProduct = products.find((product) => product.id === inputs.selectedProductId) ?? null;
  const activeProducts = useMemo(() => [...products].sort((a, b) => a.sku.localeCompare(b.sku)), [products]);
  const categories = useMemo(
    () => Array.from(new Set(products.map((product) => product.category.trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
    [products]
  );

  const categoryAverage = useMemo(() => {
    const category = inputs.category.trim();
    const base = category
      ? products.filter((product) => product.category === category)
      : products;
    const prices = base.map(productUnitPrice).filter((price) => price > 0);
    if (prices.length === 0) return 0;
    return prices.reduce((sum, price) => sum + price, 0) / prices.length;
  }, [inputs.category, products]);

  const numbers = useMemo(() => calculatePriceNumbers(inputs), [inputs]);

  const showCategoryAlert = !selectedProduct && categoryAverage > 0 && numbers.suggestedWithCommission < categoryAverage * 0.75;

  function updateInput<Key extends keyof CalculatorInputs>(key: Key, value: CalculatorInputs[Key]) {
    setInputs((current) => ({ ...current, [key]: value }));
  }

  function handleCategoryChange(category: string) {
    setInputs((current) => {
      const shouldSuggestMarkup = current.selectedProductId === newProductId;
      return {
        ...current,
        category,
        commercialUnitMarkup: shouldSuggestMarkup ? toInputValue(markupForCategory(category)) : current.commercialUnitMarkup
      };
    });
  }

  function handleProductChange(productId: string) {
    const product = products.find((item) => item.id === productId);

    if (!product) {
      setInputs(defaultInputs);
      setApplyMessage("");
      return;
    }

    setInputs((current) => ({
      ...current,
      selectedProductId: product.id,
      sku: product.sku,
      name: product.name,
      category: product.category,
      currentPrice: toInputValue(productUnitPrice(product)),
      mode: "keep-current",
      applyMode: "keep-current"
    }));
    setApplyMessage("");
  }

  function resetNewProduct() {
    setInputs(defaultInputs);
    setApplyMessage("");
    setDuplicateProduct(null);
  }

  function validateNewProduct() {
    if (!inputs.sku.trim()) return "Informe o cÃ³digo do produto.";
    if (!inputs.name.trim() || inputs.name.trim() === "Produto novo") return "Informe o nome do produto.";
    if (!inputs.category.trim()) return "Selecione a categoria.";
    if (asNumber(inputs.filamentGrams) <= 0) return "Informe o peso do filamento.";
    if (asNumber(inputs.printHours) <= 0) return "Informe o tempo de impressÃ£o.";
    if (asNumber(inputs.filamentCostKg) <= 0) return "Informe o custo do filamento.";
    if (asNumber(inputs.printHourCost) <= 0) return "Informe o custo por hora.";
    if (numbers.totalCost <= 0 || numbers.suggestedWithCommission <= 0) return "Revise os custos para gerar um preÃ§o vÃ¡lido.";
    return "";
  }

  async function handleCreateNewProduct() {
    const validationError = validateNewProduct();
    if (validationError) {
      setApplyMessage(validationError);
      return;
    }

    const existing = products.find((product) => product.sku.trim().toUpperCase() === inputs.sku.trim().toUpperCase());
    if (existing) {
      setDuplicateProduct(existing);
      setApplyMessage("JÃ¡ existe um produto com este cÃ³digo.");
      return;
    }

    setIsApplying(true);
    setApplyMessage("");
    setDuplicateProduct(null);

    try {
      const createdProduct = await onCreateProduct(newProductPayload(inputs, numbers));
      setApplyMessage("Produto criado com sucesso. Agora vocÃª pode adicionar fotos, descriÃ§Ã£o, estoque e outras informaÃ§Ãµes.");
      onProductCreated(createdProduct.sku);
    } catch (error) {
      setApplyMessage(error instanceof Error ? error.message : "NÃ£o foi possÃ­vel criar o produto.");
    } finally {
      setIsApplying(false);
    }
  }

  async function handleApply() {
    if (!selectedProduct) {
      setApplyMessage("Selecione um produto existente para aplicar alteracoes.");
      return;
    }

    if (inputs.applyMode === "none") {
      setApplyMessage("Nenhuma alteracao aplicada.");
      return;
    }

    setIsApplying(true);
    setApplyMessage("");

    try {
      if (inputs.applyMode === "suggested-with-commission") {
        const price = numbers.suggestedWithCommission;
        await onUpdateProduct(selectedProduct.id, productPayload(selectedProduct, { price, b2cPrice: price }));
        setApplyMessage(`PreÃ§o sugerido com comissÃ£o aplicado: ${currency(price)}.`);
      } else if (inputs.applyMode === "keep-current") {
        const price = asNumber(inputs.currentPrice);
        await onUpdateProduct(selectedProduct.id, productPayload(selectedProduct, { price, b2cPrice: price }));
        setApplyMessage(`PreÃ§o atual mantido no produto: ${currency(price)}.`);
      } else {
        await onUpdateProduct(
          selectedProduct.id,
          productPayload(selectedProduct, { b2bPrice: productResalePrice(selectedProduct) })
        );
        setApplyMessage("Revenda mantida no cadastro. Atacado continua na tabela comercial do sistema.");
      }
    } catch {
      setApplyMessage("Nao foi possivel aplicar a alteracao agora.");
    } finally {
      setIsApplying(false);
    }
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-ink/55">Ferramentas</p>
          <h2 className="text-2xl font-black text-ink">Calculadora de PreÃ§os</h2>
          <p className="mt-1 text-sm text-ink/60">Custo, margem, comissÃ£o e estrategia comercial do catÃ¡logo em um Ãºnico painel.</p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-lg border border-black/10 bg-white px-3 py-2 text-sm font-bold text-ink transition hover:bg-paper"
        >
          <ArrowLeft aria-hidden className="h-4 w-4" />
          Voltar para AdministraÃ§Ã£o
        </button>
      </div>

      <section className="grid gap-4 rounded-lg border border-black/10 bg-white p-4 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="grid gap-4">
          <label className="grid gap-1 text-sm font-semibold text-ink/75">
            Produto
            <select
              value={inputs.selectedProductId}
              onChange={(event) => handleProductChange(event.target.value)}
              className="rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-ink outline-none focus:ring-2 focus:ring-coral/25"
            >
              <option value={newProductId}>Produto novo</option>
              {activeProducts.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.sku} - {product.name}
                </option>
              ))}
            </select>
          </label>

          <div className="grid gap-3 md:grid-cols-3">
            <label className="grid gap-1 text-sm font-semibold text-ink/75">
              Codigo
              <input value={inputs.sku} onChange={(event) => updateInput("sku", event.target.value)} className="rounded-lg border border-black/10 bg-white px-3 py-2 text-sm outline-none" />
            </label>
            <label className="grid gap-1 text-sm font-semibold text-ink/75 md:col-span-2">
              Nome
              <input value={inputs.name} onChange={(event) => updateInput("name", event.target.value)} className="rounded-lg border border-black/10 bg-white px-3 py-2 text-sm outline-none" />
            </label>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <label className="grid gap-1 text-sm font-semibold text-ink/75">
              Categoria
              <select
                value={inputs.category}
                onChange={(event) => handleCategoryChange(event.target.value)}
                className="rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-ink outline-none focus:ring-2 focus:ring-coral/25"
              >
                <option value="">Selecionar categoria</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </label>
            <NumberField label="PreÃ§o atual/catÃ¡logo" value={inputs.currentPrice} onChange={(value) => updateInput("currentPrice", value)} suffix="R$" />
            <NumberField
              label="Markup comercial unidade"
              value={inputs.commercialUnitMarkup}
              onChange={(value) => updateInput("commercialUnitMarkup", value)}
              helperText="Multiplicador do custo total para preÃ§o de catÃ¡logo"
            />
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <NumberField label="Filamento" value={inputs.filamentGrams} onChange={(value) => updateInput("filamentGrams", value)} suffix="g" />
            <NumberField label="Tempo impressao" value={inputs.printHours} onChange={(value) => updateInput("printHours", value)} suffix="h" />
            <NumberField label="Custo filamento/kg" value={inputs.filamentCostKg} onChange={(value) => updateInput("filamentCostKg", value)} suffix="R$" />
            <NumberField label="Custo hora" value={inputs.printHourCost} onChange={(value) => updateInput("printHourCost", value)} suffix="R$" />
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <NumberField label="Embalagem" value={inputs.packagingCost} onChange={(value) => updateInput("packagingCost", value)} suffix="R$" />
            <NumberField label="Perda/erro" value={inputs.wastePercent} onChange={(value) => updateInput("wastePercent", value)} suffix="%" />
            <NumberField label="Margem mÃ­nima" value={inputs.minMarginPercent} onChange={(value) => updateInput("minMarginPercent", value)} suffix="%" helperText="Margem sobre custo" />
            <NumberField label="ComissÃ£o vendedor" value={inputs.sellerCommissionPercent} onChange={(value) => updateInput("sellerCommissionPercent", value)} suffix="%" helperText="Percentual pago ao vendedor" />
          </div>
        </div>

        <aside className="grid gap-3 rounded-lg bg-paper p-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => updateInput("mode", "keep-current")}
              className={`rounded-lg px-3 py-2 text-sm font-bold ${inputs.mode === "keep-current" ? "bg-ink text-white" : "bg-white text-ink"}`}
            >
              Manter catÃ¡logo
            </button>
            <button
              type="button"
              onClick={() => updateInput("mode", "recalculate-with-commission")}
              className={`rounded-lg px-3 py-2 text-sm font-bold ${inputs.mode === "recalculate-with-commission" ? "bg-ink text-white" : "bg-white text-ink"}`}
            >
              Recalcular com comissÃ£o
            </button>
          </div>

          <div className={`rounded-lg px-3 py-2 text-sm font-bold ${recommendationClass(numbers.recommendation)}`}>
            RecomendaÃ§Ã£o: {numbers.recommendation}
          </div>

          {showCategoryAlert && (
            <div className="rounded-lg bg-maize/25 px-3 py-2 text-sm font-semibold text-ink">
              Alerta: preÃ§o sugerido abaixo do padrao comercial medio da categoria ({currency(categoryAverage)}).
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <MetricCard label="Custo total" value={currency(numbers.totalCost)} detail={`Filamento ${currency(numbers.filamentCost)} + hora ${currency(numbers.timeCost)}`} />
            <MetricCard label="PreÃ§o atual/catÃ¡logo" value={currency(asNumber(inputs.currentPrice))} detail={selectedProduct ? `Revenda ${currency(productResalePrice(selectedProduct) ?? 0)} | Atacado ${currency(productWholesalePrice(selectedProduct) ?? 0)}` : "Produto novo"} />
            <MetricCard
              label="Lucro atual apos comissÃ£o"
              value={numbers.isNewProduct ? "Produto novo" : currency(numbers.currentProfitAfterCommission)}
              detail={numbers.isNewProduct ? "Defina um preÃ§o ou utilize o sugerido." : `ComissÃ£o: ${currency(numbers.currentCommission)}`}
            />
            <MetricCard label="PreÃ§o sugerido sem comissÃ£o" value={currency(numbers.suggestedWithoutCommission)} detail="Multiplicador comercial sobre custo total" />
            <MetricCard label="Sugerido com comissÃ£o" value={currency(numbers.suggestedWithCommission)} detail={`Minimo com comissÃ£o: ${currency(numbers.minimumWithCommission)}`} />
            <MetricCard
              label={numbers.isNewProduct ? "PreÃ§o inicial sugerido" : "Diferenca para preÃ§o atual"}
              value={numbers.isNewProduct ? currency(numbers.suggestedWithCommission) : currency(numbers.differenceToSuggested)}
              detail={numbers.isNewProduct ? "Sugerido com comissÃ£o" : "Atual x sugerido com comissÃ£o"}
            />
          </div>

          <div className="rounded-lg border border-black/10 bg-white p-3">
            <h3 className="text-sm font-bold text-ink">Resumo financeiro</h3>
            <dl className="mt-3 grid gap-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink/60">Custo total</dt>
                <dd className="font-bold text-ink">{currency(numbers.totalCost)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink/60">PreÃ§o usado para venda</dt>
                <dd className="font-bold text-ink">{currency(numbers.salePriceUsed)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink/60">ComissÃ£o estimada</dt>
                <dd className="font-bold text-ink">{currency(numbers.estimatedCommission)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink/60">Lucro liquido estimado</dt>
                <dd className="font-bold text-ink">{currency(numbers.estimatedNetProfit)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink/60">Margem liquida estimada</dt>
                <dd className="font-bold text-ink">{(numbers.estimatedNetMargin * 100).toFixed(1).replace(".", ",")}%</dd>
              </div>
            </dl>
          </div>
        </aside>
      </section>

      {numbers.isNewProduct ? (
        <section className="rounded-lg border border-black/10 bg-white p-4">
          <div className="mb-3 flex items-center gap-2">
            <CheckCircle2 aria-hidden className="h-5 w-5 text-leaf" />
            <h3 className="font-bold">Cadastrar produto pelo assistente</h3>
          </div>
          <p className="mb-3 text-sm text-ink/60">
            O produto serÃ¡ criado no Supabase com cÃ³digo, nome, categoria, custo total, preÃ§o unidade, revenda e dados tÃ©cnicos da calculadora.
          </p>
          <div className="grid gap-3 md:grid-cols-[auto_auto_1fr] md:items-center">
            <button
              type="button"
              onClick={handleCreateNewProduct}
              disabled={isApplying}
              className="rounded-lg bg-leaf px-4 py-2 text-sm font-bold text-white transition hover:bg-leaf/90 disabled:cursor-not-allowed disabled:bg-leaf/40"
            >
              {isApplying ? "Criando..." : "ðŸŸ¢ Criar produto com estes dados"}
            </button>
            <button
              type="button"
              onClick={resetNewProduct}
              className="rounded-lg border border-black/10 bg-white px-4 py-2 text-sm font-bold text-ink transition hover:bg-paper"
            >
              Cadastrar outro produto
            </button>
            {duplicateProduct && (
              <button
                type="button"
                onClick={() => onProductCreated(duplicateProduct.sku)}
                className="justify-self-start rounded-lg border border-coral/30 bg-coral/10 px-4 py-2 text-sm font-bold text-coral transition hover:bg-coral/15"
              >
                Abrir produto existente
              </button>
            )}
          </div>
          {applyMessage && <p className="mt-3 rounded-lg bg-paper px-3 py-2 text-sm font-semibold text-ink/70">{applyMessage}</p>}
        </section>
      ) : (
        <section className="rounded-lg border border-black/10 bg-white p-4">
          <div className="mb-3 flex items-center gap-2">
            <CheckCircle2 aria-hidden className="h-5 w-5 text-leaf" />
            <h3 className="font-bold">Aplicar preÃ§os ao produto</h3>
          </div>
          <div className="grid gap-3 md:grid-cols-[1fr_auto]">
            <select
              value={inputs.applyMode}
              onChange={(event) => updateInput("applyMode", event.target.value as ApplyMode)}
              className="rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-ink outline-none focus:ring-2 focus:ring-coral/25"
            >
              <option value="keep-current">Aplicar preÃ§o atual mantido</option>
              <option value="suggested-with-commission">Aplicar preÃ§o sugerido com comissÃ£o</option>
              <option value="resale-only">Aplicar apenas revenda/atacado</option>
              <option value="none">Nao aplicar</option>
            </select>
            <button
              type="button"
              onClick={handleApply}
              disabled={isApplying || !selectedProduct}
              className="rounded-lg bg-ink px-4 py-2 text-sm font-bold text-white transition hover:bg-ink/90 disabled:cursor-not-allowed disabled:bg-ink/30"
            >
              {isApplying ? "Aplicando..." : "Aplicar preÃ§os"}
            </button>
          </div>
          {applyMessage && <p className="mt-3 rounded-lg bg-paper px-3 py-2 text-sm font-semibold text-ink/70">{applyMessage}</p>}
        </section>
      )}
    </div>
  );
}

export function AdminView({ role, users, products, onCreateProduct, onUpdateProduct, onProductCreated }: AdminViewProps) {
  const [activeAdminView, setActiveAdminView] = useState<AdminToolView>("overview");

  if (activeAdminView === "price-calculator") {
    return <PriceCalculatorView
      products={products}
      onBack={() => setActiveAdminView("overview")}
      onCreateProduct={onCreateProduct}
      onUpdateProduct={onUpdateProduct}
      onProductCreated={onProductCreated}
    />;
  }

  return <AdminOverview role={role} users={users} onOpenCalculator={() => setActiveAdminView("price-calculator")} />;
}
