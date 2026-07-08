"use client";

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  Check,
  Clipboard,
  FileText,
  MessageSquarePlus,
  Plus,
  Send,
  ShoppingCart,
  Trash2
} from "lucide-react";
import { currency, shortDateTime } from "@/lib/format";
import type {
  Activity,
  ActivityFormData,
  Client,
  FollowUpFormData,
  Product,
  Quote,
  QuoteFormData,
  QuoteItemFormData,
  UserRole
} from "@/lib/types";

type ResponseCategory =
  | "interessado"
  | "pediu catalogo"
  | "pediu valores"
  | "sem resposta"
  | "objecao"
  | "retorno agendado"
  | "venda encaminhada";

type CustomerProfile = "tutor" | "clinica" | "veterinario" | "pet shop" | "loja" | "revendedor" | "parceiro";

type StepId = "client" | "opening" | "context" | "products" | "quote" | "conversation" | "followUp" | "finish";

type StepMessage = {
  title: string;
  text: string;
};

type GuidedServiceViewProps = {
  activities: Activity[];
  clients: Client[];
  currentSellerId: string;
  isRealSession: boolean;
  products: Product[];
  quotes: Quote[];
  role: UserRole;
  onCreateActivity: (activity: ActivityFormData) => Promise<void>;
  onCreateFollowUp: (followUp: FollowUpFormData) => Promise<void>;
  onCreateQuote: (quote: QuoteFormData) => Promise<void>;
  onUpdateQuote: (id: string, quote: QuoteFormData) => Promise<void>;
};

type SessionRecord = {
  id: string;
  clientId: string;
  category: ResponseCategory;
  response: string;
  createdAt: string;
};

const categories: ResponseCategory[] = [
  "interessado",
  "pediu catalogo",
  "pediu valores",
  "sem resposta",
  "objecao",
  "retorno agendado",
  "venda encaminhada"
];

const customerProfiles: { value: CustomerProfile; label: string; keywords: string[] }[] = [
  { value: "tutor", label: "Tutor", keywords: ["tutor", "presente", "cach", "cao", "gato", "gateiro", "decor"] },
  { value: "clinica", label: "Clínica", keywords: ["clinica", "vet", "veterin", "recepc", "organiz", "mesa"] },
  { value: "veterinario", label: "Veterinário", keywords: ["veterinario", "vet", "clinica", "atendimento", "recepc", "organiz"] },
  { value: "pet shop", label: "Pet shop", keywords: ["pet shop", "loja", "vitrine", "coleira", "pote", "comedouro"] },
  { value: "loja", label: "Loja", keywords: ["loja", "vitrine", "organiz", "chaveiro", "decor", "wall art"] },
  { value: "revendedor", label: "Revendedor", keywords: ["revenda", "atacado", "kit", "chaveiro", "catalogo"] },
  { value: "parceiro", label: "Parceiro", keywords: ["parceiro", "evento", "brinde", "kit", "personal"] }
];

const serviceSteps: Array<{ id: StepId; label: string }> = [
  { id: "client", label: "Cliente" },
  { id: "opening", label: "Abertura" },
  { id: "context", label: "Contexto" },
  { id: "products", label: "Produtos" },
  { id: "quote", label: "Orcamento" },
  { id: "conversation", label: "Conversa" },
  { id: "followUp", label: "Follow-up" },
  { id: "finish", label: "Finalizacao" }
];


const stepMessages: Record<StepId, StepMessage[]> = {
  client: [
    {
      title: "Confirmar atendimento",
      text: "Vou conferir seus dados para seguir com o atendimento correto."
    },
    {
      title: "Retomar conversa",
      text: "Vou retomar seu historico aqui para continuar de onde paramos."
    }
  ],
  opening: [
    {
      title: "Primeiro contato",
      text: "Oi! Tudo bem? Sou da Ketri Criativa. Posso te mostrar algumas opcoes da linha Pets e tal para o seu perfil?"
    },
    {
      title: "Cliente retornando",
      text: "Oi! Vou continuar seu atendimento e te mostrar as melhores opcoes para o que voce precisa."
    },
    {
      title: "Chamada curta",
      text: "Tenho algumas opcoes que podem fazer sentido para voce. Posso te enviar?"
    }
  ],
  context: [
    {
      title: "Entender necessidade",
      text: "Para eu indicar melhor, voce procura algo para uso proprio, presente, vitrine, recepcao, revenda ou acao comercial?"
    },
    {
      title: "Entender volume",
      text: "Voce quer algumas unidades para testar ou ja pensa em uma selecao maior?"
    },
    {
      title: "Entender perfil",
      text: "Me conta um pouco do seu espaco ou publico para eu separar as opcoes mais certas."
    }
  ],
  products: [
    {
      title: "Apresentar opcoes",
      text: "Separei algumas sugestoes que combinam com o que voce me contou."
    },
    {
      title: "Produto especifico",
      text: "Se tiver algum item especifico em mente, posso procurar no catalogo agora."
    },
    {
      title: "Montar selecao",
      text: "Posso montar uma combinacao com produtos de entrada e itens mais chamativos."
    }
  ],
  quote: [
    {
      title: "Preparar proposta",
      text: "Vou montar um orcamento com os itens escolhidos e te envio o total."
    },
    {
      title: "Ajustar quantidades",
      text: "Se quiser, ajusto quantidade e combinacao para caber melhor no seu objetivo."
    },
    {
      title: "Confirmar itens",
      text: "Antes de fechar, vou confirmar os itens e valores com voce."
    }
  ],
  conversation: [
    {
      title: "Pedir impressao",
      text: "O que voce achou dessas opcoes? Alguma delas faz mais sentido para voce?"
    },
    {
      title: "Tratar duvida",
      text: "Se tiver alguma duvida sobre valores, combinacao ou uso dos produtos, eu ajusto com voce."
    },
    {
      title: "Encaminhar venda",
      text: "Se estiver tudo certo, posso deixar a proposta encaminhada para o proximo passo."
    }
  ],
  followUp: [
    {
      title: "Agendar retorno",
      text: "Combinado. Vou deixar seu retorno agendado e te chamo na data combinada."
    },
    {
      title: "Cliente vai analisar",
      text: "Pode analisar com calma. Qual melhor dia para eu te chamar e continuarmos?"
    },
    {
      title: "Sem resposta",
      text: "Vou deixar um lembrete para retornar depois e nao perdermos essa conversa."
    }
  ],
  finish: [
    {
      title: "Resumo final",
      text: "Vou registrar o resumo do atendimento, proposta e proximo contato para mantermos tudo organizado."
    },
    {
      title: "Encerrar atendimento",
      text: "Atendimento registrado. Vou seguir com o combinado e manter seu historico atualizado."
    }
  ]
};
function nowInputDateTime() {
  return new Date().toISOString().slice(0, 16);
}

function tomorrowInputDateTime() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(10, 0, 0, 0);
  return date.toISOString().slice(0, 16);
}

function clientSummary(client?: Client) {
  if (!client) {
    return "Selecione um cliente para iniciar o atendimento.";
  }

  return [client.contactName, client.phone, client.city].filter(Boolean).join(" | ");
}

function quoteToForm(quote: Quote): QuoteFormData {
  return {
    clientId: quote.clientId,
    sellerId: quote.sellerId,
    status: quote.status,
    items: quote.items.map((item) => ({ ...item }))
  };
}

function buildQuoteItem(product: Product): QuoteItemFormData {
  return {
    productId: product.id,
    quantity: 1,
    unitPrice: product.price
  };
}

function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function GuidedServiceView({
  activities,
  clients,
  currentSellerId,
  isRealSession,
  products,
  quotes,
  role,
  onCreateActivity,
  onCreateFollowUp,
  onCreateQuote,
  onUpdateQuote
}: GuidedServiceViewProps) {
  const manageableClients = useMemo(
    () => (role === "admin" ? clients : clients.filter((client) => client.sellerId === currentSellerId)),
    [clients, currentSellerId, role]
  );
  const activeProducts = useMemo(() => products.filter((product) => product.active !== false), [products]);
  const [selectedClientId, setSelectedClientId] = useState(manageableClients[0]?.id ?? "");
  const [clientSearch, setClientSearch] = useState("");
  const [need, setNeed] = useState("");
  const [profile, setProfile] = useState<CustomerProfile>("pet shop");
  const [response, setResponse] = useState("");
  const [category, setCategory] = useState<ResponseCategory>("interessado");
  const [quoteItems, setQuoteItems] = useState<QuoteItemFormData[]>([]);
  const [followUpTitle, setFollowUpTitle] = useState("Retomar atendimento Pets e tal");
  const [followUpDueAt, setFollowUpDueAt] = useState(tomorrowInputDateTime());
  const [localHistory, setLocalHistory] = useState<SessionRecord[]>([]);
  const [message, setMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [activeStep, setActiveStep] = useState<StepId>("client");
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [copiedSteps, setCopiedSteps] = useState<Record<StepId, boolean>>({
    client: false,
    opening: false,
    context: false,
    products: false,
    quote: false,
    conversation: false,
    followUp: false,
    finish: false
  });
  const [stepNotes, setStepNotes] = useState<Record<StepId, string>>({
    client: "",
    opening: "",
    context: "",
    products: "",
    quote: "",
    conversation: "",
    followUp: "",
    finish: ""
  });

  const selectedClient = manageableClients.find((client) => client.id === selectedClientId) ?? manageableClients[0];
  const selectedClientActivities = activities.filter((activity) => activity.clientId === selectedClient?.id);
  const selectedClientQuotes = quotes.filter((quote) => quote.clientId === selectedClient?.id);
  const editableQuote = selectedClientQuotes.find((quote) => quote.status === "rascunho") ?? selectedClientQuotes[0];
  const selectedProfile = customerProfiles.find((item) => item.value === profile) ?? customerProfiles[0];
  const topClientOptions = useMemo(() => {
    const search = normalizeText(clientSearch.trim());
    const filtered = search
      ? manageableClients.filter((client) => normalizeText(`${client.name} ${client.contactName} ${client.phone} ${client.city}`).includes(search))
      : manageableClients;

    if (selectedClient && !filtered.some((client) => client.id === selectedClient.id)) {
      return [selectedClient, ...filtered].slice(0, 12);
    }

    return filtered.slice(0, 12);
  }, [clientSearch, manageableClients, selectedClient]);


  const suggestedProducts = useMemo(() => {
    const needWords = normalizeText(need)
      .split(/\s+/)
      .filter((word) => word.length >= 4);
    const keywords = [...selectedProfile.keywords, ...needWords].map(normalizeText);

    return activeProducts
      .map((product) => {
        const haystack = normalizeText(`${product.name} ${product.category} ${product.sku}`);
        const score = keywords.reduce((sum, keyword) => (haystack.includes(keyword) ? sum + 1 : sum), 0);
        return { product, score };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score || a.product.name.localeCompare(b.product.name))
      .slice(0, 6)
      .map((entry) => entry.product);
  }, [activeProducts, need, selectedProfile]);

  const fallbackProducts = suggestedProducts.length > 0 ? suggestedProducts : activeProducts.slice(0, 6);
  const searchedProducts = useMemo(() => {
    const search = normalizeText(productSearch.trim());

    if (!search) {
      return [];
    }

    return activeProducts
      .filter((product) => normalizeText(`${product.name} ${product.category} ${product.sku}`).includes(search))
      .slice(0, 8);
  }, [activeProducts, productSearch]);
  const quoteTotal = quoteItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);

  useEffect(() => {
    if (!selectedClientId && manageableClients[0]) {
      setSelectedClientId(manageableClients[0].id);
    }
  }, [manageableClients, selectedClientId]);

  useEffect(() => {
    if (editableQuote && editableQuote.clientId === selectedClient?.id) {
      setQuoteItems(editableQuote.items.map((item) => ({ ...item })));
    } else {
      setQuoteItems([]);
    }
  }, [editableQuote, selectedClient?.id]);

  function resolveSellerId() {
    return role === "admin" ? selectedClient?.sellerId ?? currentSellerId : currentSellerId;
  }

  function getProduct(productId: string) {
    return products.find((product) => product.id === productId);
  }

  function ensureClientSelected() {
    if (!selectedClient) {
      throw new Error("Selecione um cliente.");
    }

    if (role !== "admin" && selectedClient.sellerId !== currentSellerId) {
      throw new Error("Vendedor não pode registrar atendimento em cliente de outro vendedor.");
    }
  }

  async function copyMessage(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMessage("Mensagem copiada.");
    } catch {
      setMessage("Não foi possível copiar automaticamente.");
    }
  }

  function addProductToQuote(product: Product) {
    setQuoteItems((current) => {
      const existing = current.find((item) => item.productId === product.id);

      if (existing) {
        return current.map((item) =>
          item.productId === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }

      return [...current, buildQuoteItem(product)];
    });
    setMessage(`${product.name} adicionado ao orçamento.`);
  }

  function updateItem(index: number, item: QuoteItemFormData) {
    setQuoteItems((current) => current.map((entry, itemIndex) => (itemIndex === index ? item : entry)));
  }

  function removeItem(index: number) {
    setQuoteItems((current) => current.filter((_, itemIndex) => itemIndex !== index));
  }

  function buildConversationNote() {
    const productsText = quoteItems
      .map((item) => {
        const product = getProduct(item.productId);
        return product ? `${item.quantity}x ${product.name}` : "produto indisponível";
      })
      .join(", ");

    return [
      "[Atendimento guiado]",
      `Perfil: ${selectedProfile.label}`,
      `Resumo da conversa: ${need.trim() || "não informado"}`,
      `Resposta: ${category} - ${response.trim() || "sem resposta registrada"}`,
      productsText ? `Produtos no orçamento: ${productsText}` : "Produtos no orçamento: nenhum"
    ].join(" | ");
  }

  async function registerConversation() {
    ensureClientSelected();

    if (!need.trim()) {
      throw new Error("Registre o resumo da conversa.");
    }

    if (!response.trim()) {
      throw new Error("Registre a resposta ou conversa do cliente.");
    }

    const record: SessionRecord = {
      id: `${Date.now()}`,
      clientId: selectedClient.id,
      category,
      response: response.trim(),
      createdAt: new Date().toISOString()
    };

    await onCreateActivity({
      clientId: selectedClient.id,
      sellerId: resolveSellerId(),
      type: "whatsapp",
      note: buildConversationNote(),
      dueAt: nowInputDateTime()
    });

    setLocalHistory((current) => [record, ...current]);
  }

  async function saveFollowUp() {
    ensureClientSelected();

    if (!followUpTitle.trim() || !followUpDueAt) {
      throw new Error("Informe titulo e data do follow-up.");
    }

    if (new Date(followUpDueAt).getTime() <= Date.now()) {
      throw new Error("O follow-up precisa ter uma data futura.");
    }

    await onCreateFollowUp({
      clientId: selectedClient.id,
      sellerId: resolveSellerId(),
      activityId: null,
      title: followUpTitle.trim(),
      dueAt: followUpDueAt
    });
  }

  async function saveQuote() {
    ensureClientSelected();

    if (quoteItems.length === 0) {
      throw new Error("Adicione pelo menos um produto ao orçamento.");
    }

    if (quoteItems.some((item) => !item.productId || item.quantity <= 0 || item.unitPrice < 0)) {
      throw new Error("Revise produto, quantidade e preço dos itens.");
    }

    const payload: QuoteFormData = {
      clientId: selectedClient.id,
      sellerId: selectedClient.sellerId,
      status: editableQuote?.status ?? "rascunho",
      items: quoteItems.map((item) => ({ ...item }))
    };

    if (editableQuote) {
      await onUpdateQuote(editableQuote.id, payload);
      return;
    }

    await onCreateQuote(payload);
  }

  async function handleRegisterActivity() {
    setMessage("");
    setIsSaving(true);

    try {
      await registerConversation();
      setResponse("");
      setMessage("Conversa registrada no histórico do cliente.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível registrar a conversa.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCreateFollowUp() {
    setMessage("");
    setIsSaving(true);

    try {
      await saveFollowUp();
      setMessage("Follow-up criado para o cliente.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível criar o follow-up.");
    } finally {
      setIsSaving(false);
    }
  }

  function quoteSummaryText() {
    const items = quoteItems.map((item) => {
      const product = getProduct(item.productId);
      return `${item.quantity}x ${product?.name ?? "Produto"} - ${currency(item.quantity * item.unitPrice)}`;
    });

    return [
      `Cliente: ${selectedClient?.name ?? "pendente"}`,
      "Itens:",
      ...(items.length > 0 ? items : ["Nenhum item selecionado"]),
      `Total: ${currency(quoteTotal)}`
    ].join("\n");
  }

  function finalSummaryText() {
    return [
      "Resumo do atendimento Pets e tal",
      `Cliente: ${selectedClient?.name ?? "pendente"}`,
      `Perfil: ${selectedProfile.label}`,
      `Necessidade: ${need.trim() || "pendente"}`,
      `Resposta: ${category} - ${response.trim() || "sem resposta registrada"}`,
      `Produtos: ${quoteItems.length} item(ns)` ,
      `Orcamento: ${currency(quoteTotal)}`,
      `Proximo passo: ${followUpTitle} em ${followUpDueAt ? shortDateTime(followUpDueAt) : "data pendente"}`
    ].join("\n");
  }

  function startNewService() {
    setNeed("");
    setResponse("");
    setCategory("interessado");
    setQuoteItems([]);
    setFollowUpTitle("Retomar atendimento Pets e tal");
    setFollowUpDueAt(tomorrowInputDateTime());
    setStepNotes({
      client: "",
      opening: "",
      context: "",
      products: "",
      quote: "",
      conversation: "",
      followUp: "",
      finish: ""
    });
    setCopiedSteps({
      client: false,
      opening: false,
      context: false,
      products: false,
      quote: false,
      conversation: false,
      followUp: false,
      finish: false
    });
    setProductSearch("");
    setActiveStep("client");
    setMessage("Novo atendimento iniciado.");
  }

  async function handleSaveQuote() {
    setMessage("");
    setIsSaving(true);

    try {
      await saveQuote();
      setMessage(editableQuote ? "Orçamento atualizado." : "Orçamento criado.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível salvar o orçamento.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleFinishService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setIsSaving(true);

    try {
      await registerConversation();
      await saveFollowUp();
      await saveQuote();
      setResponse("");
      setMessage("Atendimento salvo: conversa, follow-up e orçamento foram atualizados.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível finalizar o atendimento.");
    } finally {
      setIsSaving(false);
    }
  }

  const activeStepIndex = Math.max(serviceSteps.findIndex((step) => step.id === activeStep), 0);
  const activeStepLabel = serviceSteps[activeStepIndex]?.label ?? "Cliente";
  const progressPercent = Math.round(((activeStepIndex + 1) / serviceSteps.length) * 100);
  const historyItemsCount = localHistory.filter((record) => record.clientId === selectedClient?.id).length + selectedClientActivities.length + selectedClientQuotes.length;
  const completedSteps = serviceSteps.filter((step) => isStepComplete(step.id)).length;
  const nextStepLabel = serviceSteps[Math.min(activeStepIndex + 1, serviceSteps.length - 1)]?.label ?? "Finalização";
  const activeStepMessages = stepMessages[activeStep];
  const primaryStepMessage = activeStepMessages[0];

  function noteForStep(step: StepId) {
    if (step === "context") return need;
    if (step === "conversation") return response;
    return stepNotes[step];
  }

  function updateStepNote(step: StepId, value: string) {
    if (step === "context") {
      setNeed(value);
      return;
    }

    if (step === "conversation") {
      setResponse(value);
      return;
    }

    setStepNotes((current) => ({ ...current, [step]: value }));
  }

  async function copyStepMessage(step: StepId, text: string) {
    await copyMessage(text);
    setCopiedSteps((current) => ({ ...current, [step]: true }));
  }

  function isStepComplete(step: StepId) {
    if (step === "client") return Boolean(selectedClient) && copiedSteps.client && Boolean(stepNotes.client.trim());
    if (step === "opening") return copiedSteps.opening && Boolean(stepNotes.opening.trim());
    if (step === "context") return copiedSteps.context && Boolean(need.trim());
    if (step === "products") return copiedSteps.products && quoteItems.length > 0 && Boolean(stepNotes.products.trim());
    if (step === "quote") return copiedSteps.quote && quoteItems.length > 0 && Boolean(stepNotes.quote.trim());
    if (step === "conversation") return copiedSteps.conversation && Boolean(response.trim());
    if (step === "followUp") return copiedSteps.followUp && Boolean(followUpTitle.trim() && followUpDueAt && stepNotes.followUp.trim());
    return copiedSteps.finish && Boolean(stepNotes.finish.trim());
  }

  function canOpenStep(step: StepId) {
    const stepIndex = serviceSteps.findIndex((item) => item.id === step);
    if (stepIndex <= 0) return true;
    return serviceSteps.slice(0, stepIndex).every((item) => isStepComplete(item.id));
  }

  function stepState(step: StepId) {
    if (!canOpenStep(step)) return "bloqueada";
    if (step === activeStep) return "atual";
    return isStepComplete(step) ? "concluida" : "pendente";
  }

  function goToNextStep() {
    if (!isStepComplete(activeStep)) {
      setMessage("Copie uma mensagem, registre a resposta desta etapa e conclua antes de continuar.");
      return;
    }

    const nextStep = serviceSteps[Math.min(activeStepIndex + 1, serviceSteps.length - 1)]?.id;
    if (nextStep && canOpenStep(nextStep)) {
      setActiveStep(nextStep);
    }
  }

  function handlePrimaryAction() {
    goToNextStep();
  }

  const primaryButtonLabel = isStepComplete(activeStep) ? `Continuar para ${nextStepLabel}` : "Concluir etapa";
  function stepSummary(step: StepId) {
    if (!canOpenStep(step)) return "Conclua a etapa anterior";
    if (step === "client") return selectedClient?.name ?? "Cliente pendente";
    if (step === "opening") return noteForStep("opening").trim() || "Abertura pendente";
    if (step === "context") return `Perfil: ${selectedProfile.label}`;
    if (step === "products") return `${quoteItems.length} item(ns) selecionado(s)`;
    if (step === "quote") return `${quoteItems.length} item(ns) | ${currency(quoteTotal)}`;
    if (step === "conversation") return response.trim() ? category : `${selectedClientActivities.length} registro(s)`;
    if (step === "followUp") return followUpDueAt ? shortDateTime(followUpDueAt) : "Sem data";
    return quoteItems.length > 0 ? `Total ${currency(quoteTotal)}` : "Resumo pendente";
  }

  function StepShell({
    action,
    children,
    description,
    id,
    noteLabel,
    notePlaceholder,
    title
  }: {
    action: string;
    children: ReactNode;
    description: string;
    id: StepId;
    noteLabel?: string;
    notePlaceholder?: string;
    title: string;
  }) {
    const isOpen = activeStep === id;
    const state = stepState(id);
    const isComplete = isStepComplete(id);
    const isLocked = !canOpenStep(id);
    const stepMessagesForId = stepMessages[id];

    return (
      <section className={isOpen ? "order-first overflow-hidden rounded-xl border border-sky/30 bg-white shadow-soft" : isLocked ? "overflow-hidden rounded-lg border border-black/10 bg-black/[0.02] opacity-70" : "overflow-hidden rounded-lg border border-black/10 bg-white"}>
        <button
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left disabled:cursor-not-allowed"
          disabled={isLocked}
          onClick={() => {
            if (!isLocked) {
              setActiveStep(id);
            }
          }}
          type="button"
        >
          <div className="min-w-0">
            {isOpen && <p className="text-xs font-black uppercase text-coral">Etapa atual</p>}
            <p className={isOpen ? "text-xs font-bold uppercase text-sky" : isLocked ? "text-xs font-bold uppercase text-ink/35" : "text-xs font-bold uppercase text-ink/45"}>{state}</p>
            <div className="mt-1 flex items-center gap-2">
              {isComplete && !isOpen && <Check className="h-4 w-4 shrink-0 text-leaf" />}
              <h3 className="truncate text-base font-bold text-ink">{title}</h3>
            </div>
            {!isOpen && <p className="mt-1 truncate text-sm font-semibold text-ink/55">{stepSummary(id)}</p>}
          </div>
          <span className={isOpen ? "rounded-md bg-sky/10 px-2 py-1 text-xs font-bold text-sky" : isLocked ? "rounded-md bg-black/[0.04] px-2 py-1 text-xs font-bold text-ink/40" : isComplete ? "rounded-md bg-leaf/10 px-2 py-1 text-xs font-bold text-leaf" : "rounded-md bg-black/[0.04] px-2 py-1 text-xs font-bold text-ink/60"}>
            {isOpen ? "Agora" : isLocked ? "Bloqueada" : isComplete ? "Concluida" : "Abrir"}
          </span>
        </button>
        <div className={isOpen ? "grid gap-5 border-t border-black/10 p-5" : "hidden"}>
          <div className="rounded-xl bg-sky/10 p-4">
            <p className="text-xs font-bold uppercase text-sky">Objetivo</p>
            <p className="mt-1 text-base font-bold text-ink">{description}</p>
            <p className="mt-3 text-sm text-ink/70"><strong>O que fazer agora:</strong> {action}</p>
          </div>

          <div className="grid gap-2">
            <p className="text-xs font-bold uppercase text-ink/45">Mensagens prontas</p>
            <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
              {stepMessagesForId.map((template) => (
                <button
                  key={template.title}
                  className="grid gap-1 rounded-lg border border-black/10 px-3 py-2 text-left text-sm hover:border-sky/40"
                  onClick={() => copyStepMessage(id, template.text)}
                  type="button"
                >
                  <span className="inline-flex items-center gap-2 font-bold text-ink">
                    <Clipboard className="h-4 w-4" />Copiar: {template.title}
                  </span>
                  <span className="text-ink/60">{template.text}</span>
                </button>
              ))}
            </div>
            <p className={copiedSteps[id] ? "text-xs font-bold text-leaf" : "text-xs font-bold text-coral"}>
              {copiedSteps[id] ? "Mensagem copiada nesta etapa." : "Copie uma mensagem para liberar o avanco."}
            </p>
          </div>

          {children}

          <label className="grid gap-2 text-sm font-semibold text-ink">
            {noteLabel ?? "Resposta ou anotacao da etapa"}
            <textarea
              className="min-h-24 rounded-lg border border-black/10 px-3 py-2 text-sm font-normal"
              placeholder={notePlaceholder ?? "Registre a resposta do cliente ou uma anotacao curta para continuar."}
              value={noteForStep(id)}
              onChange={(event) => updateStepNote(id, event.target.value)}
            />
          </label>

          {id !== "finish" && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/10 pt-3">
              <p className="text-xs font-semibold text-ink/50">
                {isComplete ? "Etapa concluida. Voce pode continuar." : "Para continuar: copie uma mensagem e registre a resposta/anotacao."}
              </p>
              <button
                className="inline-flex h-10 items-center justify-center rounded-lg bg-ink px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-45"
                disabled={!isComplete}
                onClick={goToNextStep}
                type="button"
              >
                Continuar para {nextStepLabel}
              </button>
            </div>
          )}
        </div>
      </section>
    );
  }
  return (
    <form className="space-y-5 pb-20 lg:pb-0" onSubmit={handleFinishService}>
      <section className="sticky top-0 z-20 rounded-lg border border-black/10 bg-white/95 p-3 shadow-sm backdrop-blur lg:p-4">
        <div className="grid gap-3 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase text-ink/45">Atendimento guiado</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h2 className="truncate text-lg font-bold text-ink lg:text-xl">{selectedClient?.name ?? "Selecione um cliente"}</h2>
              <span className="rounded-md bg-sky/10 px-2 py-1 text-xs font-bold text-sky">{activeStepLabel}</span>
              <span className={isRealSession ? "rounded-md bg-leaf/10 px-2 py-1 text-xs font-bold text-leaf" : "rounded-md bg-maize/20 px-2 py-1 text-xs font-bold text-ink"}>
                {isRealSession ? "Real" : "Demonstração"}
              </span>
            </div>
            <p className="mt-1 truncate text-sm text-ink/60">{clientSummary(selectedClient)}</p>
          </div>
          <div className="min-w-[220px]">
            <div className="flex items-center justify-between text-xs font-bold uppercase text-ink/45">
              <span>Progresso</span>
              <span>{completedSteps}/{serviceSteps.length} concluídas</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/[0.06]">
              <div className="h-full rounded-full bg-ink transition-all" style={{ width: `${progressPercent}%` }} />
            </div>
          </div>
        </div>

        <div className="mt-3 grid gap-2 md:grid-cols-[minmax(0,1fr)_minmax(240px,360px)]">
          <label className="grid gap-1 text-xs font-bold uppercase text-ink/45">
            Buscar cliente no atendimento
            <input
              className="h-10 rounded-lg border border-black/10 bg-white px-3 text-sm font-normal normal-case text-ink outline-none focus:ring-2 focus:ring-sky/20"
              placeholder="Nome, contato, telefone ou cidade"
              value={clientSearch}
              onChange={(event) => setClientSearch(event.target.value)}
            />
          </label>
          <label className="grid gap-1 text-xs font-bold uppercase text-ink/45">
            Cliente selecionado
            <select
              className="h-10 rounded-lg border border-black/10 bg-white px-3 text-sm font-normal normal-case text-ink outline-none focus:ring-2 focus:ring-sky/20"
              value={selectedClient?.id ?? ""}
              onChange={(event) => setSelectedClientId(event.target.value)}
            >
              {topClientOptions.map((client) => (
                <option key={client.id} value={client.id}>{client.name}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {serviceSteps.map((step) => {
            const state = stepState(step.id);
            const isLocked = !canOpenStep(step.id);
            return (
              <button
                key={step.id}
                className={
                  state === "atual"
                    ? "shrink-0 rounded-lg bg-ink px-3 py-2 text-xs font-bold text-white"
                    : state === "concluida"
                      ? "shrink-0 rounded-lg bg-leaf/10 px-3 py-2 text-xs font-bold text-leaf"
                      : isLocked
                        ? "shrink-0 cursor-not-allowed rounded-lg bg-black/[0.03] px-3 py-2 text-xs font-bold text-ink/35"
                        : "shrink-0 rounded-lg bg-black/[0.04] px-3 py-2 text-xs font-bold text-ink/55"
                }
                disabled={isLocked}
                onClick={() => {
                  if (!isLocked) {
                    setActiveStep(step.id);
                  }
                }}
                type="button"
              >
                {step.label}
              </button>
            );
          })}
        </div>
      </section>

      {message && (
        <div className="rounded-lg border border-sky/20 bg-sky/10 px-4 py-3 text-sm font-semibold text-sky">
          {message}
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid gap-4">
          <StepShell
            id="client"
            title="Cliente"
            description="Confirmar quem esta sendo atendido e manter o contexto visivel."
            action="Escolha ou confirme o cliente, copie uma mensagem e registre a confirmacao."
            noteLabel="Confirmacao do cliente"
            notePlaceholder="Ex.: dados conferidos, cliente pediu continuidade, atendimento retomado..."
          >
            <div className="grid gap-4 md:grid-cols-2">
              <label className="grid gap-2 text-sm font-semibold text-ink">
                Cliente em atendimento
                <select
                  className="h-11 rounded-lg border border-black/10 px-3 text-sm font-normal"
                  value={selectedClient?.id ?? ""}
                  onChange={(event) => setSelectedClientId(event.target.value)}
                >
                  {manageableClients.map((client) => (
                    <option key={client.id} value={client.id}>{client.name}</option>
                  ))}
                </select>
              </label>
              <div className="rounded-lg bg-black/[0.03] p-3">
                <p className="text-xs font-bold uppercase text-ink/45">Dados principais</p>
                <h3 className="mt-1 text-lg font-bold text-ink">{selectedClient?.name ?? "Sem cliente"}</h3>
                <p className="text-sm text-ink/65">{clientSummary(selectedClient)}</p>
                {selectedClient && (
                  <p className="mt-2 text-sm font-semibold text-sky">
                    Status: {selectedClient.status} | Potencial: {selectedClient.potential}
                  </p>
                )}
              </div>
            </div>
          </StepShell>

          <StepShell
            id="opening"
            title="Abertura"
            description="Iniciar a conversa com uma abordagem simples e comercial."
            action="Copie uma abertura, envie ao cliente e registre a primeira resposta."
            noteLabel="Resposta inicial do cliente"
            notePlaceholder="Ex.: pediu catalogo, pediu valores, aceitou ver opcoes, nao respondeu..."
          >
            <div className="rounded-lg bg-black/[0.03] p-3 text-sm font-semibold text-ink/65">
              Siga o roteiro: copiar mensagem, enviar, registrar resposta e continuar.
            </div>
          </StepShell>

          <StepShell
            id="context"
            title="Contexto"
            description="Entender o perfil do cliente e registrar o que ele precisa."
            action="Copie uma pergunta, escolha o perfil e escreva o resumo da conversa."
            noteLabel="Resumo da conversa"
            notePlaceholder="Ex.: cliente pediu catalogo, quer orcamento, precisa de produtos para vitrine ou atendimento..."
          >
            <div className="grid gap-4 md:grid-cols-2">
              <label className="grid gap-2 text-sm font-semibold text-ink">
                Perfil do cliente
                <select
                  className="h-11 rounded-lg border border-black/10 px-3 text-sm font-normal"
                  value={profile}
                  onChange={(event) => setProfile(event.target.value as CustomerProfile)}
                >
                  {customerProfiles.map((item) => (
                    <option key={item.value} value={item.value}>{item.label}</option>
                  ))}
                </select>
              </label>
            </div>
          </StepShell>

          <StepShell
            id="products"
            title="Produtos"
            description="Apresentar opcoes sem perder o foco da conversa."
            action="Pesquise produtos ou use as sugestoes, adicione ao orcamento e registre o que foi apresentado."
            noteLabel="Produtos apresentados"
            notePlaceholder="Ex.: apresentei chaveiros e itens de vitrine; cliente gostou do kit inicial..."
          >
            <label className="grid gap-2 text-sm font-semibold text-ink">
              Pesquisar produto
              <input
                className="h-11 rounded-lg border border-black/10 px-3 text-sm font-normal"
                placeholder="Digite nome, SKU ou categoria..."
                value={productSearch}
                onChange={(event) => setProductSearch(event.target.value)}
              />
            </label>

            {productSearch.trim() && (
              <div className="grid gap-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-bold text-ink">Resultados da busca</h3>
                  <span className="rounded-lg bg-black/[0.04] px-3 py-1 text-xs font-bold text-ink/55">
                    {searchedProducts.length} encontrado(s)
                  </span>
                </div>
                <div className="grid gap-3 lg:grid-cols-2">
                  {searchedProducts.map((product) => (
                    <article key={product.id} className="rounded-lg border border-black/10 p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-bold uppercase text-sky">{product.category}</p>
                          <h4 className="font-bold text-ink">{product.name}</h4>
                          <p className="text-sm text-ink/55">SKU {product.sku} | {product.stockStatus}</p>
                        </div>
                        <strong className="text-sm text-ink">{currency(product.price)}</strong>
                      </div>
                      <button
                        className="mt-3 inline-flex h-9 items-center gap-2 rounded-lg bg-ink px-3 text-sm font-semibold text-white"
                        onClick={() => addProductToQuote(product)}
                        type="button"
                      >
                        <ShoppingCart className="h-4 w-4" />
                        Adicionar
                      </button>
                    </article>
                  ))}
                  {searchedProducts.length === 0 && (
                    <p className="rounded-lg bg-black/[0.03] px-3 py-4 text-sm font-medium text-ink/55">
                      Nenhum produto ativo encontrado para esta busca.
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-ink">Sugestoes para a conversa</h3>
                <p className="text-sm text-ink/55">Baseadas no perfil e no resumo ja informado.</p>
              </div>
              <span className="rounded-lg bg-leaf/10 px-3 py-1 text-xs font-bold text-leaf">
                {fallbackProducts.length} sugestoes
              </span>
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              {fallbackProducts.map((product) => (
                <article key={product.id} className="rounded-lg border border-black/10 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase text-sky">{product.category}</p>
                      <h4 className="font-bold text-ink">{product.name}</h4>
                      <p className="text-sm text-ink/55">SKU {product.sku} | {product.stockStatus}</p>
                    </div>
                    <strong className="text-sm text-ink">{currency(product.price)}</strong>
                  </div>
                  <button
                    className="mt-3 inline-flex h-9 items-center gap-2 rounded-lg bg-ink px-3 text-sm font-semibold text-white"
                    onClick={() => addProductToQuote(product)}
                    type="button"
                  >
                    <ShoppingCart className="h-4 w-4" />
                    Adicionar
                  </button>
                </article>
              ))}
              {fallbackProducts.length === 0 && (
                <p className="rounded-lg bg-black/[0.03] px-3 py-4 text-sm font-medium text-ink/55">
                  Nenhum produto ativo disponivel para sugestao.
                </p>
              )}
            </div>
          </StepShell>

          <StepShell
            id="quote"
            title="Orcamento"
            description="Transformar os produtos escolhidos em uma proposta simples."
            action="Revise itens, quantidades e valores, salve o rascunho e registre o que foi combinado."
            noteLabel="Anotacao do orcamento"
            notePlaceholder="Ex.: cliente pediu 3 itens, quer revisar valor, proposta enviada como rascunho..."
          >
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-black/[0.03] p-3">
              <div>
                <p className="inline-flex items-center gap-2 text-base font-bold text-ink">
                  <FileText className="h-4 w-4" />
                  Proposta do atendimento
                </p>
                <p className="text-sm text-ink/55">
                  {editableQuote ? `Atualizando orcamento ${editableQuote.id}` : "Novo rascunho para o cliente"}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-bold uppercase text-ink/45">Total</p>
                <strong className="text-lg text-ink">{currency(quoteTotal)}</strong>
              </div>
            </div>
            <div className="grid gap-2">
              {quoteItems.map((item, index) => {
                const product = getProduct(item.productId);
                return (
                  <div key={`${item.productId}-${index}`} className="grid gap-2 rounded-lg border border-black/10 p-3 md:grid-cols-[1fr_92px_120px_auto] md:items-end">
                    <div>
                      <p className="text-sm font-bold text-ink">{product?.name ?? "Produto indisponivel"}</p>
                      <p className="text-xs font-semibold text-ink/50">{product?.category ?? "Sem categoria"}</p>
                    </div>
                    <label className="grid gap-1 text-xs font-bold text-ink/60">
                      Qtd.
                      <input
                        className="h-9 rounded-lg border border-black/10 px-2 text-sm font-normal"
                        min="1"
                        type="number"
                        value={item.quantity}
                        onChange={(event) => updateItem(index, { ...item, quantity: Number(event.target.value) })}
                      />
                    </label>
                    <label className="grid gap-1 text-xs font-bold text-ink/60">
                      Unitario
                      <input
                        className="h-9 rounded-lg border border-black/10 px-2 text-sm font-normal"
                        min="0"
                        step="0.01"
                        type="number"
                        value={item.unitPrice}
                        onChange={(event) => updateItem(index, { ...item, unitPrice: Number(event.target.value) })}
                      />
                    </label>
                    <button
                      className="inline-flex h-9 items-center justify-center rounded-lg border border-coral/25 px-3 text-coral"
                      onClick={() => removeItem(index)}
                      type="button"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
              {quoteItems.length === 0 && (
                <p className="rounded-lg bg-black/[0.03] px-3 py-4 text-sm font-medium text-ink/55">
                  Adicione produtos para gerar o orcamento.
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-leaf px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isSaving}
                onClick={handleSaveQuote}
                type="button"
              >
                <Check className="h-4 w-4" />
                {editableQuote ? "Atualizar orcamento" : "Gerar orcamento"}
              </button>
            <button
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-black/10 bg-white px-4 text-sm font-semibold text-ink"
              onClick={() => copyMessage(quoteSummaryText())}
              type="button"
            >
              <Clipboard className="h-4 w-4" />
              Copiar resumo
            </button>
            </div>
          </StepShell>

          <StepShell
            id="conversation"
            title="Conversa"
            description="Registrar o que o cliente respondeu depois das opcoes apresentadas."
            action="Copie uma mensagem, pergunte o que ele achou, classifique e registre no historico."
            noteLabel="Resposta do cliente"
            notePlaceholder="Ex.: interessado, pediu valores, quer catalogo, fez objecao, sem resposta..."
          >
            <div className="rounded-lg bg-maize/20 p-3">
              <p className="text-xs font-bold uppercase text-ink/45">Proxima acao</p>
              <p className="mt-1 text-sm font-semibold text-ink">Pergunte ao cliente o que achou das opcoes apresentadas.</p>
            </div>
            <label className="grid gap-1 text-sm font-semibold text-ink">
              Categoria
              <select
                className="h-10 rounded-lg border border-black/10 px-3 text-sm font-normal"
                value={category}
                onChange={(event) => setCategory(event.target.value as ResponseCategory)}
              >
                {categories.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <button
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-sky px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isSaving || !isStepComplete("conversation")}
              onClick={handleRegisterActivity}
              type="button"
            >
              <MessageSquarePlus className="h-4 w-4" />
              Registrar conversa
            </button>
          </StepShell>

          <StepShell
            id="followUp"
            title="Follow-up"
            description="Definir quando o proximo contato deve acontecer."
            action="Copie uma mensagem, combine a data com o cliente e crie o follow-up."
            noteLabel="Combinado do follow-up"
            notePlaceholder="Ex.: retornar sexta-feira, cliente vai analisar, chamar depois do pagamento..."
          >
            <div className="grid gap-3 md:grid-cols-2">
              <label className="grid gap-1 text-sm font-semibold text-ink">
                Titulo
                <input
                  className="h-10 rounded-lg border border-black/10 px-3 text-sm font-normal"
                  value={followUpTitle}
                  onChange={(event) => setFollowUpTitle(event.target.value)}
                />
              </label>
              <label className="grid gap-1 text-sm font-semibold text-ink">
                Data futura
                <input
                  className="h-10 rounded-lg border border-black/10 px-3 text-sm font-normal"
                  type="datetime-local"
                  value={followUpDueAt}
                  onChange={(event) => setFollowUpDueAt(event.target.value)}
                />
              </label>
            </div>
            <button
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-leaf px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isSaving || !isStepComplete("followUp")}
              onClick={handleCreateFollowUp}
              type="button"
            >
              <Plus className="h-4 w-4" />
              Criar follow-up
            </button>
          </StepShell>

          <StepShell
            id="finish"
            title="Finalizacao"
            description="Conferir o atendimento antes de salvar tudo com as acoes atuais."
            action="Copie uma mensagem de encerramento, revise o resumo e salve o atendimento completo."
            noteLabel="Resumo final do atendimento"
            notePlaceholder="Ex.: atendimento concluido, orcamento montado, follow-up criado para retorno..."
          >
            <div className="rounded-lg bg-black/[0.03] p-4">
              <p className="text-sm font-bold text-ink">Resumo do atendimento</p>
              <div className="mt-3 grid gap-2 text-sm text-ink/65 md:grid-cols-2">
                <span>Cliente: {selectedClient?.name ?? "pendente"}</span>
                <span>Etapa: {activeStepLabel}</span>
                <span>Resumo: {need.trim() ? "registrado" : "pendente"}</span>
                <span>Produtos: {quoteItems.length} item(ns)</span>
                <span>Orcamento: {currency(quoteTotal)}</span>
                <span>Follow-up: {followUpDueAt ? shortDateTime(followUpDueAt) : "pendente"}</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-black/10 bg-white px-4 text-sm font-semibold text-ink"
                onClick={() => copyMessage(finalSummaryText())}
                type="button"
              >
                <Clipboard className="h-4 w-4" />
                Copiar resumo
              </button>
              <button
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-ink px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isSaving || !isStepComplete("finish")}
                type="submit"
              >
                <Send className="h-4 w-4" />
                {isSaving ? "Salvando..." : "Encerrar atendimento"}
              </button>
              <button
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-black/10 bg-white px-4 text-sm font-semibold text-ink"
                onClick={startNewService}
                type="button"
              >
                Iniciar novo atendimento
              </button>
            </div>
          </StepShell>        </div>

        <aside className="grid gap-4 self-start xl:sticky xl:top-32">
          <section className="rounded-lg border border-black/10 bg-white p-4">
            <p className="text-xs font-bold uppercase text-ink/45">Apoio da etapa atual</p>
            <h3 className="mt-1 text-base font-bold text-ink">{activeStepLabel}</h3>
            <p className="mt-2 text-sm text-ink/60">Mensagem rápida para usar agora, sem sair da etapa.</p>
            {primaryStepMessage && (
              <div className="mt-3 rounded-lg bg-paper p-3">
                <p className="text-sm font-bold text-ink">{primaryStepMessage.title}</p>
                <p className="mt-1 text-sm text-ink/65">{primaryStepMessage.text}</p>
                <button
                  className="mt-3 inline-flex h-9 items-center gap-2 rounded-lg bg-ink px-3 text-sm font-semibold text-white"
                  onClick={() => copyStepMessage(activeStep, primaryStepMessage.text)}
                  type="button"
                >
                  <Clipboard className="h-4 w-4" />
                  Copiar
                </button>
              </div>
            )}
          </section>
          <section className="rounded-lg border border-black/10 bg-white">
            <button
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
              onClick={() => setIsHistoryOpen((current) => !current)}
              type="button"
            >
              <div>
                <h3 className="text-base font-bold text-ink">Historico do cliente</h3>
                <p className="text-sm text-ink/55">{historyItemsCount} registro(s) acessiveis.</p>
              </div>
              <span className="rounded-md bg-black/[0.04] px-2 py-1 text-xs font-bold text-ink/60">{isHistoryOpen ? "Fechar" : "Abrir"}</span>
            </button>
            <div className={isHistoryOpen ? "grid gap-3 border-t border-black/10 p-4" : "hidden border-t border-black/10 p-4 xl:grid xl:gap-3"}>
              {localHistory.filter((record) => record.clientId === selectedClient?.id).map((record) => (
                <article key={record.id} className="rounded-lg border border-black/10 px-3 py-2 text-sm">
                  <p className="font-bold text-ink">{record.category} | {shortDateTime(record.createdAt)}</p>
                  <p className="text-ink/65">{record.response}</p>
                </article>
              ))}
              {selectedClientActivities.map((activity) => (
                <article key={activity.id} className="rounded-lg border border-black/10 px-3 py-2 text-sm">
                  <p className="font-bold text-ink">{activity.type} | {activity.dueAt ? shortDateTime(activity.dueAt) : "sem prazo"}</p>
                  <p className="text-ink/65">{activity.note}</p>
                </article>
              ))}
              {selectedClientQuotes.map((quote) => (
                <article key={quote.id} className="rounded-lg border border-black/10 px-3 py-2 text-sm">
                  <p className="font-bold text-ink">Orçamento {quote.status} | {shortDateTime(quote.createdAt)}</p>
                  <p className="text-ink/65">
                    {quote.items.length} item(ns) | {currency(quote.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0))}
                  </p>
                </article>
              ))}
              {historyItemsCount === 0 && (
                <p className="rounded-lg bg-black/[0.03] px-3 py-4 text-sm font-medium text-ink/55">
                  Nenhum registro para este cliente ainda.
                </p>
              )}
            </div>
          </section>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-black/10 bg-white p-3 shadow-soft lg:hidden">
        <button
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-ink px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isSaving || !isStepComplete(activeStep)}
          onClick={handlePrimaryAction}
          type="button"
        >
          <Send className="h-4 w-4" />
          {isSaving ? "Salvando..." : primaryButtonLabel}
        </button>
      </div>
    </form>
  );
}