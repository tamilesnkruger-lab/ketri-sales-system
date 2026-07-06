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
  onUpdateProduct: (id: string, product: ProductFormData) => Promise<void>;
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

function recommendationLabel(currentPrice: number, minimumWithCommission: number, markupWithoutCommission: number) {
  if (currentPrice < minimumWithCommission) return "Aumentar preco";
  if (currentPrice < markupWithoutCommission) return "Revisar margem";
  return "Manter preco atual";
}

function recommendationClass(recommendation: string) {
  if (recommendation === "Aumentar preco") return "bg-coral/10 text-coral";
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
          <p className="text-base font-bold text-ink">💰 Calculadora de Preços</p>
          <p className="mt-1 text-sm text-ink/60">Calcule automaticamente custos, margens e preços dos produtos.</p>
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
            <p>Perfil atual: {role === "admin" ? "Admin ve toda a operacao." : "Vendedor ve carteira propria."}</p>
            <p>Clientes concentram status, historico, follow-ups e orcamentos.</p>
            <p>Produtos usam base unica para evitar duplicidade no catalogo.</p>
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

function NumberField({ label, value, onChange, suffix }: { label: string; value: string; onChange: (value: string) => void; suffix?: string }) {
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
    </label>
  );
}

function PriceCalculatorView({ products, onBack, onUpdateProduct }: { products: Product[]; onBack: () => void; onUpdateProduct: AdminViewProps["onUpdateProduct"] }) {
  const [inputs, setInputs] = useState<CalculatorInputs>(defaultInputs);
  const [isApplying, setIsApplying] = useState(false);
  const [applyMessage, setApplyMessage] = useState("");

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

  const numbers = useMemo(() => {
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
    const currentCommission = currentPrice * commission;
    const currentProfitAfterCommission = currentPrice - currentCommission - totalCost;
    const differenceToSuggested = suggestedWithCommission - currentPrice;
    const recommendation = recommendationLabel(currentPrice, minimumWithCommission, markupWithoutCommission);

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
      differenceToSuggested,
      recommendation
    };
  }, [inputs]);

  const showCategoryAlert = !selectedProduct && categoryAverage > 0 && numbers.suggestedWithCommission < categoryAverage * 0.75;

  function updateInput<Key extends keyof CalculatorInputs>(key: Key, value: CalculatorInputs[Key]) {
    setInputs((current) => ({ ...current, [key]: value }));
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
        setApplyMessage(`Preco sugerido com comissao aplicado: ${currency(price)}.`);
      } else if (inputs.applyMode === "keep-current") {
        const price = asNumber(inputs.currentPrice);
        await onUpdateProduct(selectedProduct.id, productPayload(selectedProduct, { price, b2cPrice: price }));
        setApplyMessage(`Preco atual mantido no produto: ${currency(price)}.`);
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
          <h2 className="text-2xl font-black text-ink">Calculadora de Precos</h2>
          <p className="mt-1 text-sm text-ink/60">Custo, margem, comissao e estrategia comercial do catalogo em um unico painel.</p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-lg border border-black/10 bg-white px-3 py-2 text-sm font-bold text-ink transition hover:bg-paper"
        >
          <ArrowLeft aria-hidden className="h-4 w-4" />
          Voltar para Administracao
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
                onChange={(event) => updateInput("category", event.target.value)}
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
            <NumberField label="Preco atual/catalogo" value={inputs.currentPrice} onChange={(value) => updateInput("currentPrice", value)} suffix="R$" />
            <NumberField label="Markup comercial unidade" value={inputs.commercialUnitMarkup} onChange={(value) => updateInput("commercialUnitMarkup", value)} />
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
            <NumberField label="Margem minima" value={inputs.minMarginPercent} onChange={(value) => updateInput("minMarginPercent", value)} suffix="%" />
            <NumberField label="Comissao vendedor" value={inputs.sellerCommissionPercent} onChange={(value) => updateInput("sellerCommissionPercent", value)} suffix="%" />
          </div>
        </div>

        <aside className="grid gap-3 rounded-lg bg-paper p-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => updateInput("mode", "keep-current")}
              className={`rounded-lg px-3 py-2 text-sm font-bold ${inputs.mode === "keep-current" ? "bg-ink text-white" : "bg-white text-ink"}`}
            >
              Manter catalogo
            </button>
            <button
              type="button"
              onClick={() => updateInput("mode", "recalculate-with-commission")}
              className={`rounded-lg px-3 py-2 text-sm font-bold ${inputs.mode === "recalculate-with-commission" ? "bg-ink text-white" : "bg-white text-ink"}`}
            >
              Recalcular com comissao
            </button>
          </div>

          <div className={`rounded-lg px-3 py-2 text-sm font-bold ${recommendationClass(numbers.recommendation)}`}>
            Recomendacao: {numbers.recommendation}
          </div>

          {showCategoryAlert && (
            <div className="rounded-lg bg-maize/25 px-3 py-2 text-sm font-semibold text-ink">
              Alerta: preco sugerido abaixo do padrao comercial medio da categoria ({currency(categoryAverage)}).
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <MetricCard label="Custo total" value={currency(numbers.totalCost)} detail={`Filamento ${currency(numbers.filamentCost)} + hora ${currency(numbers.timeCost)}`} />
            <MetricCard label="Preco atual/catalogo" value={currency(asNumber(inputs.currentPrice))} detail={selectedProduct ? `Revenda ${currency(productResalePrice(selectedProduct) ?? 0)} | Atacado ${currency(productWholesalePrice(selectedProduct) ?? 0)}` : "Produto novo"} />
            <MetricCard label="Lucro atual apos comissao" value={currency(numbers.currentProfitAfterCommission)} detail={`Comissao: ${currency(numbers.currentCommission)}`} />
            <MetricCard label="Markup sem comissao" value={currency(numbers.suggestedWithoutCommission)} detail="Multiplicador comercial sobre custo total" />
            <MetricCard label="Sugerido com comissao" value={currency(numbers.suggestedWithCommission)} detail={`Minimo com comissao: ${currency(numbers.minimumWithCommission)}`} />
            <MetricCard label="Diferenca" value={currency(numbers.differenceToSuggested)} detail="Atual x sugerido com comissao" />
          </div>
        </aside>
      </section>

      <section className="rounded-lg border border-black/10 bg-white p-4">
        <div className="mb-3 flex items-center gap-2">
          <CheckCircle2 aria-hidden className="h-5 w-5 text-leaf" />
          <h3 className="font-bold">Aplicar precos ao produto</h3>
        </div>
        <div className="grid gap-3 md:grid-cols-[1fr_auto]">
          <select
            value={inputs.applyMode}
            onChange={(event) => updateInput("applyMode", event.target.value as ApplyMode)}
            className="rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-ink outline-none focus:ring-2 focus:ring-coral/25"
          >
            <option value="keep-current">Aplicar preco atual mantido</option>
            <option value="suggested-with-commission">Aplicar preco sugerido com comissao</option>
            <option value="resale-only">Aplicar apenas revenda/atacado</option>
            <option value="none">Nao aplicar</option>
          </select>
          <button
            type="button"
            onClick={handleApply}
            disabled={isApplying || !selectedProduct}
            className="rounded-lg bg-ink px-4 py-2 text-sm font-bold text-white transition hover:bg-ink/90 disabled:cursor-not-allowed disabled:bg-ink/30"
          >
            {isApplying ? "Aplicando..." : "Aplicar precos"}
          </button>
        </div>
        <p className="mt-2 text-xs text-ink/55">
          Para produtos novos, use o modo com comissao como referencia antes de cadastrar o item em Produtos.
        </p>
        {applyMessage && <p className="mt-3 rounded-lg bg-paper px-3 py-2 text-sm font-semibold text-ink/70">{applyMessage}</p>}
      </section>
    </div>
  );
}

export function AdminView({ role, users, products, onUpdateProduct }: AdminViewProps) {
  const [activeAdminView, setActiveAdminView] = useState<AdminToolView>("overview");

  if (activeAdminView === "price-calculator") {
    return <PriceCalculatorView products={products} onBack={() => setActiveAdminView("overview")} onUpdateProduct={onUpdateProduct} />;
  }

  return <AdminOverview role={role} users={users} onOpenCalculator={() => setActiveAdminView("price-calculator")} />;
}
