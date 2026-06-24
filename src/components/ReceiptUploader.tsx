import React, { useState, useRef, useEffect } from "react";
import { Upload, FileText, Check, AlertCircle, Loader2, Calendar, ShoppingBag, Percent, HeartPulse, Trash2, Plus, Cpu, Cloud, AlignLeft, Sparkles, X } from "lucide-react";
import { Receipt, Product } from "../types";

interface ReceiptUploaderProps {
  onReceiptAdded: (newReceipt: Receipt) => void;
}

type AIProvider = "gemini" | "lmstudio" | "openai" | "anthropic";

interface QueuedImage {
  id: string;
  file: File;
  previewUrl: string;
}

export default function ReceiptUploader({ onReceiptAdded }: ReceiptUploaderProps) {
  const [dragActive, setDragActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [provider, setProvider] = useState<AIProvider>("gemini");
  const [textContent, setTextContent] = useState("");
  const [hasGeminiKey, setHasGeminiKey] = useState(true);
  const [hasOpenaiKey, setHasOpenaiKey] = useState(false);
  const [hasAnthropicKey, setHasAnthropicKey] = useState(false);

  // Queue of images loaded by user for analysis
  const [queuedImages, setQueuedImages] = useState<QueuedImage[]>([]);

  // Scanned draft receipt to let user verify before commit
  const [draft, setDraft] = useState<Receipt | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load server config
  const loadConfig = () => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((cfg) => {
        if (cfg.defaultProvider) setProvider(cfg.defaultProvider as AIProvider);
        setHasGeminiKey(cfg.hasGeminiKey ?? true);
        setHasOpenaiKey(cfg.hasOpenaiKey ?? false);
        setHasAnthropicKey(cfg.hasAnthropicKey ?? false);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadConfig();

    // Listen to updates from settings modal
    const handleUpdate = () => loadConfig();
    window.addEventListener("settings-updated", handleUpdate);
    return () => window.removeEventListener("settings-updated", handleUpdate);
  }, []);

  // Revoke previews on unmount
  useEffect(() => {
    return () => {
      queuedImages.forEach(img => URL.revokeObjectURL(img.previewUrl));
    };
  }, [queuedImages]);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFiles(e.target.files);
    }
  };

  const handleFiles = (files: FileList) => {
    const images: File[] = [];
    let spreadsheet: File | null = null;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const extension = file.name.split('.').pop()?.toLowerCase();
      
      if (file.type.startsWith("image/") || ["jpg", "jpeg", "png", "webp"].includes(extension || "")) {
        images.push(file);
      } else if (["csv", "xlsx", "xls"].includes(extension || "") || file.type === "text/csv" || file.type.includes("sheet") || file.type.includes("excel")) {
        spreadsheet = file;
      }
    }

    if (spreadsheet) {
      // Clear images queue if any, and process spreadsheet directly
      setQueuedImages(prev => {
        prev.forEach(img => URL.revokeObjectURL(img.previewUrl));
        return [];
      });
      processSpreadsheet(spreadsheet);
    } else if (images.length > 0) {
      // Add images to queue
      const newQueued: QueuedImage[] = images.map(img => ({
        id: `${img.name}-${Date.now()}-${Math.random()}`,
        file: img,
        previewUrl: URL.createObjectURL(img)
      }));
      setQueuedImages(prev => [...prev, ...newQueued]);
    }
  };

  const removeQueuedImage = (id: string) => {
    setQueuedImages(prev => {
      const target = prev.find(img => img.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter(img => img.id !== id);
    });
  };

  const clearQueue = () => {
    setQueuedImages(prev => {
      prev.forEach(img => URL.revokeObjectURL(img.previewUrl));
      return [];
    });
  };

  // ── Vision-based analysis (Gemini, OpenAI, Anthropic) ──────────────────────
  const processImages = async (imagesToProcess: QueuedImage[]) => {
    if (imagesToProcess.length === 0) return;

    setLoading(true);
    setError(null);
    setDraft(null);

    const providerNames: Record<string, string> = {
      gemini: "Gemini",
      openai: "OpenAI GPT",
      anthropic: "Anthropic Claude"
    };

    try {
      setLoadingStep(`Lendo ${imagesToProcess.length} imagem(ns)...`);

      const readImagePromise = (img: QueuedImage) => {
        return new Promise<{ imageBase64: string; mimeType: string }>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const base64Url = reader.result as string;
            resolve({
              imageBase64: base64Url.split(",")[1],
              mimeType: img.file.type
            });
          };
          reader.onerror = () => reject(new Error(`Erro ao ler imagem: ${img.file.name}`));
          reader.readAsDataURL(img.file);
        });
      };

      const parsedImages = await Promise.all(imagesToProcess.map(img => readImagePromise(img)));

      setLoadingStep(`Conectando com ${providerNames[provider] || "IA"}...`);

      const response = await fetch("/api/analyze-receipt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ images: parsedImages, provider }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Falha ao processar com ${providerNames[provider] || "a IA"}.`);
      }

      setLoadingStep("Mapeando dados nutricionais e calculando score...");
      const result = await response.json();

      const uniqueId = `receipt-${Date.now()}`;
      setDraft({
        ...result,
        id: uniqueId,
        items: (result.items || []).map((item: any, idx: number) => ({
          ...item,
          id: `item-${uniqueId}-${idx}`
        }))
      });

      clearQueue();
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Erro inesperado ao analisar comprovante fiscal.");
    } finally {
      setLoading(false);
      setLoadingStep("");
    }
  };

  // ── Spreadsheet parsing (CSV, XLSX, XLS) ───────────────────────────────────
  const processSpreadsheet = async (file: File) => {
    setLoading(true);
    setError(null);
    setDraft(null);
    setLoadingStep("Processando planilha...");

    try {
      const reader = new FileReader();
      const fileLoadPromise = new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error("Erro ao ler arquivo de planilha."));
        reader.readAsDataURL(file);
      });

      const base64Url = await fileLoadPromise;
      const base64Data = base64Url.split(",")[1];

      const response = await fetch("/api/import-spreadsheet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileBase64: base64Data, filename: file.name }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Falha ao importar planilha.");
      }

      const result = await response.json();
      setDraft(result);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Erro ao processar planilha.");
    } finally {
      setLoading(false);
      setLoadingStep("");
    }
  };

  // ── Text-based analysis (LM Studio / Llama) ───────────────────────────────
  const processTextWithLMStudio = async () => {
    if (!textContent || textContent.trim().length < 10) {
      setError("Cole ou digite o conteúdo do cupom fiscal no campo de texto acima.");
      return;
    }

    setLoading(true);
    setError(null);
    setDraft(null);

    try {
      setLoadingStep("Enviando para o servidor local...");

      const response = await fetch("/api/analyze-receipt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "lmstudio", textContent }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Falha ao processar com LM Studio.");
      }

      setLoadingStep("Mapeando dados nutricionais e calculando score...");
      const result = await response.json();

      const uniqueId = `receipt-${Date.now()}`;
      setDraft({
        ...result,
        id: uniqueId,
        items: (result.items || []).map((item: any, idx: number) => ({
          ...item,
          id: `item-${uniqueId}-${idx}`
        }))
      });
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Erro ao conectar com LM Studio. Verifique se o servidor está rodando.");
    } finally {
      setLoading(false);
      setLoadingStep("");
    }
  };

  // ── Draft editing helpers ──────────────────────────────────────────────────
  const updateDraftField = (field: keyof Receipt, value: any) => {
    if (!draft) return;
    setDraft({ ...draft, [field]: value });
  };

  const updateDraftItem = (itemId: string, field: keyof Product, value: any) => {
    if (!draft) return;
    const updatedItems = draft.items.map(item => {
      if (item.id === itemId) {
        const updated = { ...item, [field]: value };
        if (field === "price" || field === "quantity") {
          updated.total = Number((updated.price * updated.quantity).toFixed(2));
        }
        return updated;
      }
      return item;
    });
    const totalAmount = Number(updatedItems.reduce((acc, curr) => acc + curr.total, 0).toFixed(2));
    setDraft({ ...draft, items: updatedItems, totalAmount });
  };

  const deleteDraftItem = (itemId: string) => {
    if (!draft) return;
    const updatedItems = draft.items.filter(item => item.id !== itemId);
    const totalAmount = Number(updatedItems.reduce((acc, curr) => acc + curr.total, 0).toFixed(2));
    setDraft({ ...draft, items: updatedItems, totalAmount });
  };

  const addDraftItem = () => {
    if (!draft) return;
    const newItem: Product = {
      id: `item-manual-${Date.now()}`,
      name: "Novo Item",
      price: 0,
      quantity: 1,
      total: 0,
      category: "Outros",
      isHealthy: true
    };
    setDraft({ ...draft, items: [...draft.items, newItem] });
  };

  const saveDraft = () => {
    if (!draft) return;
    const healthyTotal = draft.items.filter(i => i.isHealthy).reduce((sum, i) => sum + i.total, 0);
    const totalWithHealthDefined = draft.items.reduce((sum, i) => sum + i.total, 0);
    let calculatedScore = draft.healthScore;
    if (totalWithHealthDefined > 0) {
      const healthyRatio = healthyTotal / totalWithHealthDefined;
      calculatedScore = Number((healthyRatio * 10).toFixed(1));
    }
    const finalReceipt: Receipt = {
      ...draft,
      healthScore: calculatedScore,
      healthFeedback: draft.healthFeedback || "Sua compra foi analisada com sucesso!"
    };
    onReceiptAdded(finalReceipt);
    setDraft(null);
    setTextContent("");
  };

  const isVisionProvider = provider === "gemini" || provider === "openai" || provider === "anthropic";

  return (
    <div id="receipt-uploader-card" className="bento-card">
      <div className="flex items-center justify-between mb-4">
        <div>
          <span className="stat-label block">Novo Comprovante</span>
          <h2 id="uploader-title" className="text-sm font-extrabold text-slate-800 tracking-tight">Escanear Cupom Fiscal</h2>
          <p className="text-[11px] text-slate-500 font-normal">Envie a foto do cupom ou cole o texto para a IA extrair dados automaticamente</p>
        </div>
      </div>

      {/* ── AI Provider Selector ─────────────────────────────────────────── */}
      {!draft && !loading && (
        <div id="ai-provider-selector" className="mb-5">
          <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Provedor de IA para Análise</span>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {/* Gemini Button */}
            <button
              id="btn-provider-gemini"
              type="button"
              onClick={() => { setProvider("gemini"); setError(null); }}
              className={`flex flex-col md:flex-row items-center gap-2.5 px-3 py-2.5 rounded-xl border-2 transition-all duration-200 text-left cursor-pointer
                ${provider === "gemini"
                  ? "border-emerald-500 bg-emerald-50 shadow-sm"
                  : "border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50"
                }`}
            >
              <div className={`p-1.5 rounded-lg ${provider === "gemini" ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-400"}`}>
                <Cloud className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className={`text-xs font-bold truncate ${provider === "gemini" ? "text-emerald-850" : "text-slate-600"}`}>
                  Gemini
                </p>
                <p className="text-[9px] text-slate-400 truncate">Google Cloud</p>
              </div>
            </button>

            {/* OpenAI Button */}
            <button
              id="btn-provider-openai"
              type="button"
              onClick={() => { setProvider("openai"); setError(null); }}
              className={`flex flex-col md:flex-row items-center gap-2.5 px-3 py-2.5 rounded-xl border-2 transition-all duration-200 text-left cursor-pointer
                ${provider === "openai"
                  ? "border-emerald-500 bg-emerald-50 shadow-sm"
                  : "border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50"
                }`}
            >
              <div className={`p-1.5 rounded-lg ${provider === "openai" ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-400"}`}>
                <FileText className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className={`text-xs font-bold truncate ${provider === "openai" ? "text-emerald-800" : "text-slate-600"}`}>
                  OpenAI
                </p>
                <p className="text-[9px] text-slate-400 truncate">GPT-4o Vision</p>
              </div>
            </button>

            {/* Anthropic Button */}
            <button
              id="btn-provider-anthropic"
              type="button"
              onClick={() => { setProvider("anthropic"); setError(null); }}
              className={`flex flex-col md:flex-row items-center gap-2.5 px-3 py-2.5 rounded-xl border-2 transition-all duration-200 text-left cursor-pointer
                ${provider === "anthropic"
                  ? "border-emerald-500 bg-emerald-50 shadow-sm"
                  : "border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50"
                }`}
            >
              <div className={`p-1.5 rounded-lg ${provider === "anthropic" ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-400"}`}>
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className={`text-xs font-bold truncate ${provider === "anthropic" ? "text-emerald-800" : "text-slate-600"}`}>
                  Anthropic
                </p>
                <p className="text-[9px] text-slate-400 truncate">Claude Sonnet</p>
              </div>
            </button>

            {/* LM Studio Button */}
            <button
              id="btn-provider-lmstudio"
              type="button"
              onClick={() => { setProvider("lmstudio"); setError(null); }}
              className={`flex flex-col md:flex-row items-center gap-2.5 px-3 py-2.5 rounded-xl border-2 transition-all duration-200 text-left cursor-pointer
                ${provider === "lmstudio"
                  ? "border-violet-500 bg-violet-50 shadow-sm"
                  : "border-slate-200 bg-white hover:border-violet-300 hover:bg-slate-50"
                }`}
            >
              <div className={`p-1.5 rounded-lg ${provider === "lmstudio" ? "bg-violet-500 text-white" : "bg-slate-100 text-slate-400"}`}>
                <Cpu className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className={`text-xs font-bold truncate ${provider === "lmstudio" ? "text-violet-800" : "text-slate-600"}`}>
                  LM Studio
                </p>
                <p className="text-[9px] text-slate-400 truncate">Local Server</p>
              </div>
            </button>
          </div>

          {/* Key warnings */}
          {provider === "gemini" && !hasGeminiKey && (
            <div className="mt-2.5 p-2.5 bg-amber-50 border border-amber-250 rounded-lg flex items-center gap-2 text-amber-800">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-500" />
              <p className="text-[11px] font-medium">
                Chave do <strong>Gemini</strong> não configurada. Clique em <strong>Configurações</strong> no topo para cadastrar.
              </p>
            </div>
          )}

          {provider === "openai" && !hasOpenaiKey && (
            <div className="mt-2.5 p-2.5 bg-amber-50 border border-amber-250 rounded-lg flex items-center gap-2 text-amber-800">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-500" />
              <p className="text-[11px] font-medium">
                Chave da <strong>OpenAI</strong> não configurada. Clique em <strong>Configurações</strong> no topo para cadastrar.
              </p>
            </div>
          )}

          {provider === "anthropic" && !hasAnthropicKey && (
            <div className="mt-2.5 p-2.5 bg-amber-50 border border-amber-250 rounded-lg flex items-center gap-2 text-amber-800">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-500" />
              <p className="text-[11px] font-medium">
                Chave da <strong>Anthropic</strong> não configurada. Clique em <strong>Configurações</strong> no topo para cadastrar.
              </p>
            </div>
          )}

          {provider === "lmstudio" && (
            <div className="mt-2.5 p-2.5 bg-violet-50 border border-violet-250 rounded-lg flex items-center gap-2 text-violet-800">
              <Cpu className="h-4 w-4 shrink-0 text-violet-500" />
              <p className="text-[11px] font-medium">
                Cole o conteúdo de texto do seu cupom fiscal abaixo para análise local privada.
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── Drag and Drop Zone (Vision Providers) ─────────────────────────── */}
      {isVisionProvider && !draft && !loading && (
        <div className="space-y-4">
          <div
            id="dropzone"
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            onClick={() => queuedImages.length === 0 && fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-6 text-center transition-all duration-200
              ${dragActive
                ? "border-emerald-500 bg-emerald-50/55"
                : queuedImages.length > 0 
                  ? "border-slate-200 bg-slate-50/20" 
                  : "border-slate-200 hover:border-emerald-500 hover:bg-slate-50/30 cursor-pointer"
              }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept="image/*, .csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
              multiple={true}
              onChange={handleFileInput}
            />

            {queuedImages.length === 0 ? (
              <div className="flex flex-col items-center justify-center space-y-3">
                <div className="p-3 bg-[#F8FAFC] text-slate-500 rounded-full border border-slate-100">
                  <Upload className="h-6 w-6 text-emerald-600" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-700">Arrastar comprovante(s) ou planilha aqui</p>
                  <p className="text-[10px] text-slate-400 mt-1">Suporta JPG, PNG, WEBP (imagens) ou CSV, XLSX, XLS (planilhas)</p>
                </div>
              </div>
            ) : (
              <div className="space-y-4" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Fila de Imagens ({queuedImages.length})
                  </span>
                  <button
                    type="button"
                    onClick={clearQueue}
                    className="text-[10px] font-bold text-rose-600 hover:text-rose-700 transition cursor-pointer"
                  >
                    Limpar Fila
                  </button>
                </div>

                {/* Grid of thumbnails */}
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
                  {queuedImages.map((img, idx) => (
                    <div key={img.id} className="relative group aspect-square bg-slate-100 rounded-lg overflow-hidden border border-slate-200 shadow-sm">
                      <img 
                        src={img.previewUrl} 
                        alt={`Preview ${idx + 1}`} 
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                        <span className="text-[9px] text-white font-bold px-1.5 py-0.5 bg-black/60 rounded">
                          Parte {idx + 1}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeQueuedImage(img.id)}
                        className="absolute -top-1 -right-1 bg-rose-500 text-white rounded-full p-0.5 shadow-md hover:bg-rose-600 transition cursor-pointer"
                        title="Remover imagem"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}

                  {/* Add more card */}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex flex-col items-center justify-center aspect-square border-2 border-dashed border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/10 rounded-lg text-slate-400 hover:text-emerald-600 transition cursor-pointer"
                  >
                    <Plus className="h-5 w-5 mb-1" />
                    <span className="text-[9px] font-bold">Adicionar</span>
                  </button>
                </div>

                {/* Action button */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => processImages(queuedImages)}
                    className="w-full flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl
                      bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition shadow-sm cursor-pointer animate-pulse"
                  >
                    <Cpu className="h-4 w-4" />
                    Analisar {queuedImages.length} Imagem(ns) Combinadas
                  </button>
                  <p className="text-[9px] text-slate-400 mt-2 text-center">
                    A IA irá consolidar e extrair todos os itens das {queuedImages.length} partes informadas.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Text Input Zone (LM Studio / Local) ───────────────────────────── */}
      {provider === "lmstudio" && !draft && !loading && (
        <div id="lmstudio-text-zone" className="space-y-4">
          <div>
            <label className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">
              <AlignLeft className="h-3.5 w-3.5" />
              Texto do Cupom Fiscal
            </label>
            <textarea
              id="cupom-text-input"
              value={textContent}
              onChange={(e) => setTextContent(e.target.value)}
              rows={8}
              placeholder={`Cole aqui o conteúdo do cupom fiscal...\n\nExemplo:\nPÃO DE AÇÚCAR\nData: 23/06/2026\n\nBANANA PRATA KG    1,5 kg   R$ 7,90   R$ 11,85\nFILE PEITO FRANGO  1 un     R$ 24,90  R$ 24,90\nREFRIG COCA ZERO   2 un     R$ 9,90   R$ 19,80\n\nTOTAL: R$ 56,55`}
              className="w-full p-3 text-xs font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded-xl
                focus:outline-none focus:ring-2 focus:ring-violet-400 focus:border-violet-400
                resize-y leading-relaxed placeholder:text-slate-300 placeholder:font-sans"
            />
          </div>
          <button
            id="btn-analyze-lmstudio"
            type="button"
            onClick={processTextWithLMStudio}
            disabled={textContent.trim().length < 10}
            className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl
              bg-violet-600 text-white text-xs font-bold
              hover:bg-violet-700 transition shadow-sm cursor-pointer
              disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Cpu className="h-4 w-4" />
            Analisar com LM Studio Local
          </button>

          <div className="relative flex py-2 items-center">
            <div className="flex-grow border-t border-slate-200"></div>
            <span className="flex-shrink mx-4 text-[10px] text-slate-400 font-bold uppercase tracking-wider">OU</span>
            <div className="flex-grow border-t border-slate-200"></div>
          </div>

          <div 
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-250 hover:border-violet-500 hover:bg-slate-50/40 rounded-xl p-6 text-center cursor-pointer transition-all duration-200"
          >
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept="image/*, .csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
              multiple={true}
              onChange={handleFileInput}
            />
            <Upload className="h-5 w-5 text-violet-500 mx-auto mb-2" />
            <p className="text-xs font-semibold text-slate-700">Importar arquivo de planilha</p>
            <p className="text-[10px] text-slate-400 mt-1">Suporta CSV, XLSX ou XLS</p>
          </div>
        </div>
      )}

      {/* ── Loading Screen ────────────────────────────────────────────────── */}
      {loading && (
        <div id="uploader-loader" className="flex flex-col items-center justify-center p-12 border border-dashed border-emerald-100 bg-emerald-50/10 rounded-xl space-y-4">
          <Loader2 className={`h-10 w-10 animate-spin ${provider === "lmstudio" ? "text-violet-600" : "text-emerald-600"}`} />
          <div className="text-center">
            <p className="text-xs font-semibold text-slate-700">Analisando o Comprovante</p>
            <p className={`text-[11px] font-semibold mt-1 ${provider === "lmstudio" ? "text-violet-600" : "text-emerald-600"}`}>{loadingStep}</p>
            <p className="text-[10px] text-slate-400 mt-4 max-w-sm mx-auto leading-relaxed">
              O modelo está processando os dados do cupom. Aguarde alguns segundos...
            </p>
          </div>
        </div>
      )}

      {/* ── Error Message ─────────────────────────────────────────────────── */}
      {error && (
        <div id="uploader-error" className="mt-4 p-4 bg-rose-50 border border-rose-100 rounded-xl flex items-start space-x-3 text-rose-800">
          <AlertCircle className="h-5 w-5 text-rose-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold">Erro ao processar comprovante</p>
            <p className="text-[11px] text-rose-600 mt-0.5 leading-relaxed">{error}</p>
            <button
              onClick={() => setError(null)}
              className="text-xs font-semibold text-rose-700 underline mt-2 hover:text-rose-900 block"
            >
              Tentar novamente
            </button>
          </div>
        </div>
      )}

      {/* ── Draft Review Area ─────────────────────────────────────────────── */}
      {draft && (
        <div id="draft-review-container" className="mt-2 space-y-6 animate-fade-in">
          <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl flex items-start space-x-3">
            <Check className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <h3 className="text-xs font-bold text-emerald-900">Cupom extraído com sucesso!</h3>
              <p className="text-[11px] text-emerald-700 mt-0.5">Revise as informações lidas pela IA antes de salvar em seu histórico.</p>
            </div>
            <button
              onClick={() => { setDraft(null); setTextContent(""); }}
              className="text-xs font-semibold text-slate-500 hover:text-rose-600 transition"
            >
              Cancelar
            </button>
          </div>

          {/* Receipt Info Headers */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1 uppercase tracking-wider">Supermercado</label>
              <div className="relative">
                <ShoppingBag className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={draft.supermarketName}
                  onChange={(e) => updateDraftField("supermarketName", e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
                />
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1 uppercase tracking-wider">Data da Compra</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="date"
                  value={draft.date}
                  onChange={(e) => updateDraftField("date", e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1 uppercase tracking-wider">Descontos (R$)</label>
              <div className="relative">
                <Percent className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="number"
                  step="0.01"
                  value={draft.totalDiscount}
                  onChange={(e) => updateDraftField("totalDiscount", parseFloat(e.target.value) || 0)}
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1 uppercase tracking-wider">Nota de Saúde</label>
              <div className="relative">
                <HeartPulse className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="10"
                  value={draft.healthScore}
                  onChange={(e) => updateDraftField("healthScore", parseFloat(e.target.value) || 0)}
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono font-bold text-emerald-600"
                />
              </div>
            </div>
          </div>

          {/* Items Table */}
          <div className="space-y-3">
            <div className="flex items-center justify-between mb-2">
              <span className="stat-label">Itens Extraídos ({draft.items.length})</span>
              <button
                type="button"
                onClick={addDraftItem}
                className="flex items-center space-x-1 text-xs font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 border border-emerald-100 px-3 py-1.5 rounded-lg transition"
              >
                <Plus className="h-3.5 w-3.5 animate-pulse" />
                <span>Adicionar Item</span>
              </button>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-x-auto bg-white">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFC] text-[#64748B] font-bold border-b border-slate-200">
                    <th className="p-3">Nome do Produto</th>
                    <th className="p-3 w-28">Preço Unit (R$)</th>
                    <th className="p-3 w-20">Qtd</th>
                    <th className="p-3 w-28">Total (R$)</th>
                    <th className="p-3 w-40">Categoria</th>
                    <th className="p-3 w-24 text-center">Saudável</th>
                    <th className="p-3 w-16 text-center">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {draft.items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/50">
                      <td className="p-3">
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) => updateDraftItem(item.id, "name", e.target.value)}
                          className="w-full font-semibold text-slate-700 bg-transparent border-b border-transparent focus:border-emerald-500 focus:outline-none focus:bg-white p-1 rounded"
                        />
                      </td>
                      <td className="p-3 font-mono">
                        <input
                          type="number"
                          step="0.01"
                          value={item.price}
                          onChange={(e) => updateDraftItem(item.id, "price", parseFloat(e.target.value) || 0)}
                          className="w-20 bg-transparent border-b border-transparent focus:border-emerald-500 focus:outline-none font-medium text-slate-700"
                        />
                      </td>
                      <td className="p-3 font-mono">
                        <input
                          type="number"
                          step="0.1"
                          value={item.quantity}
                          onChange={(e) => updateDraftItem(item.id, "quantity", parseFloat(e.target.value) || 1)}
                          className="w-12 bg-transparent border-b border-transparent focus:border-emerald-500 focus:outline-none font-medium text-slate-700"
                        />
                      </td>
                      <td className="p-3 font-mono font-bold text-slate-800">
                        R$ {item.total?.toFixed(2)}
                      </td>
                      <td className="p-3">
                        <select
                          value={item.category}
                          onChange={(e) => updateDraftItem(item.id, "category", e.target.value)}
                          className="bg-transparent border-b border-transparent focus:border-slate-350 focus:outline-none py-0.5 text-slate-600 block w-full text-xs font-semibold"
                        >
                          <option value="Frutas e Vegetais">Frutas e Vegetais</option>
                          <option value="Laticínios">Laticínios</option>
                          <option value="Carnes e Peixes">Carnes e Peixes</option>
                          <option value="Padaria e Grãos">Padaria e Grãos</option>
                          <option value="Bebidas">Bebidas</option>
                          <option value="Ultraprocessados e Doces">Ultraprocessados e Doces</option>
                          <option value="Higiene e Limpeza">Higiene e Limpeza</option>
                          <option value="Outros">Outros</option>
                        </select>
                      </td>
                      <td className="p-3 text-center">
                        <button
                          type="button"
                          onClick={() => updateDraftItem(item.id, "isHealthy", !item.isHealthy)}
                          className={`pill-green cursor-pointer block text-center w-full ${
                            item.isHealthy ? "" : "!bg-red-50 !text-rose-600"
                          }`}
                        >
                          {item.isHealthy ? "Saudável" : "Evitar"}
                        </button>
                      </td>
                      <td className="p-3 text-center">
                        <button
                          type="button"
                          onClick={() => deleteDraftItem(item.id)}
                          className="text-slate-400 hover:text-rose-600 transition p-1"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {draft.items.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-400 font-medium">
                        Nenhum item adicionado à lista. Adicione clicando em "+ Adicionar Item".
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Totals summary */}
            <div className="flex flex-col md:flex-row md:items-center md:justify-between p-4 bg-[#F8FAFC] border border-slate-200 rounded-xl gap-2 font-semibold text-slate-700 text-xs">
              <div>
                Total Geral Calculado: <span className="text-sm font-bold text-slate-900 font-mono">R$ {draft.totalAmount.toFixed(2)}</span>
              </div>
              <div className="text-slate-500 font-medium text-[11px] max-w-xl">
                O score final de saúde será recalculado com base nas classificações de itens saudáveis/não saudáveis.
              </div>
            </div>
          </div>

          {/* AI Feedback */}
          {draft.healthFeedback && (
            <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-4">
              <span className="stat-label block">
                Avaliação Nutricional da IA ({provider === "lmstudio" ? "LM Studio Local" : "Gemini"})
              </span>
              <textarea
                value={draft.healthFeedback}
                onChange={(e) => updateDraftField("healthFeedback", e.target.value)}
                rows={3}
                className="w-full text-xs text-slate-600 bg-white border border-slate-200 focus:outline-none p-2.5 leading-relaxed resize-y focus:ring-1 focus:ring-emerald-500 rounded-lg font-medium"
              />
            </div>
          )}

          {/* Submit Actions */}
          <div className="flex items-center justify-end space-x-3 pt-2">
            <button
              onClick={() => { setDraft(null); setTextContent(""); }}
              className="px-5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-800 transition"
            >
              Descartar
            </button>
            <button
              onClick={saveDraft}
              disabled={draft.items.length === 0}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 text-sm font-semibold text-white hover:bg-emerald-700 shadow-sm transition disabled:opacity-50"
            >
              Confirmar e Adicionar ao Histórico
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
