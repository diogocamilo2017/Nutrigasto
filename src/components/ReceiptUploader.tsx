import React, { useState, useRef } from "react";
import { Upload, FileText, Check, AlertCircle, Loader2, Calendar, ShoppingBag, Percent, HeartPulse, Trash2, Plus } from "lucide-react";
import { Receipt, Product } from "../types";

interface ReceiptUploaderProps {
  onReceiptAdded: (newReceipt: Receipt) => void;
}

export default function ReceiptUploader({ onReceiptAdded }: ReceiptUploaderProps) {
  const [dragActive, setDragActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState("");
  const [error, setError] = useState<string | null>(null);
  
  // Scanned draft receipt to let user verify before commit
  const [draft, setDraft] = useState<Receipt | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const processFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Apenas arquivos de imagem são suportados para escaneamento de cupom.");
      return;
    }

    setLoading(true);
    setError(null);
    setDraft(null);

    try {
      setLoadingStep("Lendo arquivo de imagem...");
      const reader = new FileReader();
      
      const fileLoadPromise = new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error("Erro ao ler arquivo local."));
        reader.readAsDataURL(file);
      });

      const base64Url = await fileLoadPromise;
      const base64Data = base64Url.split(",")[1];
      const mimeType = file.type;

      setLoadingStep("Conectando com o Gemini 3.5-Flash...");
      
      const response = await fetch("/api/analyze-receipt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: base64Data, mimeType }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Falha ao processar o comprovante no servidor.");
      }

      setLoadingStep("Mapeando dados nutricionais e calculando score...");
      const result = await response.json();
      
      // Ensure the receipt draft has a clean client-side dynamic id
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
      setError(err.message || "Erro inesperado ao escanear o cupom fiscal. Tente novamente ou use uma imagem mais legível.");
    } finally {
      setLoading(false);
      setLoadingStep("");
    }
  };

  // Modify draft items or headers
  const updateDraftField = (field: keyof Receipt, value: any) => {
    if (!draft) return;
    setDraft({ ...draft, [field]: value });
  };

  const updateDraftItem = (itemId: string, field: keyof Product, value: any) => {
    if (!draft) return;
    const updatedItems = draft.items.map(item => {
      if (item.id === itemId) {
        const updated = { ...item, [field]: value };
        // If price or quantity changed, update the total of the item
        if (field === "price" || field === "quantity") {
          updated.total = Number((updated.price * updated.quantity).toFixed(2));
        }
        return updated;
      }
      return item;
    });
    
    // Re-calculate receipt totals
    const totalAmount = Number(updatedItems.reduce((acc, curr) => acc + curr.total, 0).toFixed(2));
    
    setDraft({
      ...draft,
      items: updatedItems,
      totalAmount
    });
  };

  const deleteDraftItem = (itemId: string) => {
    if (!draft) return;
    const updatedItems = draft.items.filter(item => item.id !== itemId);
    const totalAmount = Number(updatedItems.reduce((acc, curr) => acc + curr.total, 0).toFixed(2));
    setDraft({
      ...draft,
      items: updatedItems,
      totalAmount
    });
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
    setDraft({
      ...draft,
      items: [...draft.items, newItem]
    });
  };

  const saveDraft = () => {
    if (!draft) return;
    
    // Recalculate healthScore index based on healthiness of items vs prices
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
      // Refine feedback slightly if edited
      healthFeedback: draft.healthFeedback || "Sua compra foi analisada com sucesso!"
    };

    onReceiptAdded(finalReceipt);
    setDraft(null);
  };

  return (
    <div id="receipt-uploader-card" className="bento-card">
      <div className="flex items-center justify-between mb-4">
        <div>
          <span className="stat-label block">Novo Comprovante</span>
          <h2 id="uploader-title" className="text-sm font-extrabold text-slate-800 tracking-tight">Escanear Cupom Fiscal</h2>
          <p className="text-[11px] text-slate-500 font-normal">Envie a foto ou arquivo do cupom de mercado para a IA extrair dados automaticamente</p>
        </div>
      </div>

      {/* Drag and Drop Zone */}
      {!draft && !loading && (
        <div
          id="dropzone"
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200 
            ${dragActive 
              ? "border-emerald-500 bg-emerald-50/55" 
              : "border-slate-200 hover:border-emerald-500 hover:bg-slate-50/30"
            }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept="image/*"
            onChange={handleFileInput}
          />
          <div className="flex flex-col items-center justify-center space-y-3">
            <div className="p-3 bg-[#F8FAFC] text-slate-500 rounded-full border border-slate-100">
              <Upload className="h-6 w-6 text-emerald-600" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-700">Arrastar comprovante aqui ou procurar arquivos</p>
              <p className="text-[10px] text-slate-400 mt-1">Suporta JPG, PNG, WEBP (fotos do cupom)</p>
            </div>
          </div>
        </div>
      )}

      {/* Loading Screen */}
      {loading && (
        <div id="uploader-loader" className="flex flex-col items-center justify-center p-12 border border-dashed border-emerald-100 bg-emerald-50/10 rounded-xl space-y-4">
          <Loader2 className="h-10 w-10 text-emerald-600 animate-spin" />
          <div className="text-center">
            <p className="text-xs font-semibold text-slate-700">Analisando o Comprovante</p>
            <p className="text-[11px] text-emerald-600 mt-1 font-semibold">{loadingStep}</p>
            <p className="text-[10px] text-slate-400 mt-4 max-w-sm mx-auto leading-relaxed">
              Dica: O Gemini está lendo todos os preços, descontos, nomes e julgando o valor operacional de cada produto em paralelo.
            </p>
          </div>
        </div>
      )}

      {/* Error Message */}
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

      {/* Draft Review Area */}
      {draft && (
        <div id="draft-review-container" className="mt-2 space-y-6 animate-fade-in">
          <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl flex items-start space-x-3">
            <Check className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <h3 className="text-xs font-bold text-emerald-900">Cupom extraído com sucesso!</h3>
              <p className="text-[11px] text-emerald-700 mt-0.5">Revise as informações lidas pela IA antes de salvar em seu histórico.</p>
            </div>
            <button 
              onClick={() => setDraft(null)} 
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
              <label className="block text-[10px] font-bold text-slate-500 mb-1 uppercase tracking-wider font-semibold">Nota de Saúde Est.</label>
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

          {/* Table of items */}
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
                            item.isHealthy
                              ? ""
                              : "!bg-red-50 !text-rose-600"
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

            {/* Overall totals summary */}
            <div className="flex flex-col md:flex-row md:items-center md:justify-between p-4 bg-[#F8FAFC] border border-slate-200 rounded-xl gap-2 font-semibold text-slate-700 text-xs">
              <div>
                Total Geral Calculado: <span className="text-sm font-bold text-slate-900 font-mono">R$ {draft.totalAmount.toFixed(2)}</span>
              </div>
              <div className="text-slate-500 font-medium text-[11px] max-w-xl">
                O score final de saúde será recalculado com base nas classificações de alimentos saudáveis/não saudáveis.
              </div>
            </div>
          </div>

          {/* Feedback from AI section */}
          {draft.healthFeedback && (
            <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-4">
              <span className="stat-label block">Avaliação Nutricional da IA (Gemini)</span>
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
              onClick={() => setDraft(null)}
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
