import React, { useState } from "react";
import { ListChecks, Plus, Trash2, Heart, Sparkles, Check, RefreshCw } from "lucide-react";
import { ShoppingListItem } from "../types";

interface ShoppingListPanelProps {
  shoppingList: ShoppingListItem[];
  onAddShoppingItem: (item: Omit<ShoppingListItem, "id" | "completed">) => void;
  onToggleItem: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onClearCompleted: () => void;
}

export default function ShoppingListPanel({
  shoppingList,
  onAddShoppingItem,
  onToggleItem,
  onDeleteItem,
  onClearCompleted
}: ShoppingListPanelProps) {
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("1 un");
  const [category, setCategory] = useState("Frutas e Vegetais");
  const [estimatedPrice, setEstimatedPrice] = useState("5.00");
  const [reason, setReason] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    onAddShoppingItem({
      name: name.trim(),
      quantity,
      category,
      estimatedPrice: parseFloat(estimatedPrice) || 0,
      reason: reason.trim() || "Item planejado para reposição"
    });

    setName("");
    setQuantity("1 un");
    setEstimatedPrice("5.00");
    setReason("");
  };

  // AI-generated suggestions to prevent waste / purchase healthier substitutes
  const aiRecommendations = [
    {
      name: "Ovos de Galinha Caipira",
      quantity: "1 Cartela de 12",
      category: "Carnes e Peixes",
      estimatedPrice: 11.50,
      reason: "Proteína versátil com zero desperdício. Cascas e gemas 100% aproveitáveis."
    },
    {
      name: "Limão Siciliano",
      quantity: "500g",
      category: "Frutas e Vegetais",
      estimatedPrice: 4.80,
      reason: "Substituição saudável para saborizar água gaseificada em vez de tomar refrigerantes."
    },
    {
      name: "Cebola Roxa In Natura",
      quantity: "1 Kg",
      category: "Frutas e Vegetais",
      estimatedPrice: 7.20,
      reason: "Excelente conservante natural em saladas frescas, dura semanas na geladeira sem estragar."
    },
    {
      name: "Arroz Integral Tipo 1",
      quantity: "1 Kg",
      category: "Padaria e Grãos",
      estimatedPrice: 7.90,
      reason: "Grão inteiro não-refinado de altíssima durabilidade. Zero desperdício se guardado selado."
    }
  ];

  const totalBudget = shoppingList
    .filter(item => !item.completed)
    .reduce((sum, item) => sum + item.estimatedPrice, 0);

  return (
    <div id="shopping-list-panel-container" className="grid grid-cols-1 lg:grid-cols-3 gap-6">

      {/* Main Checklist View */}
      <div className="lg:col-span-2 bento-card space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="stat-label block">Planejador Ativo</span>
            <h3 className="text-sm font-extrabold text-slate-800 flex items-center space-x-2">
              <ListChecks className="h-4.5 w-4.5 text-emerald-600" />
              <span>Lista de Compras Automatizada</span>
            </h3>
            <p className="text-[11px] text-slate-500 font-normal mt-0.5">Planeje seus gastos e evite compras por impulso para reduzir o desperdício.</p>
          </div>
          {shoppingList.some(item => item.completed) && (
            <button
              onClick={onClearCompleted}
              className="text-[10px] font-bold text-rose-600 hover:text-rose-800 bg-rose-50 px-3 py-1.5 rounded-lg transition border border-rose-100"
            >
              Excluir marcados
            </button>
          )}
        </div>

        {/* Shopping list checklist */}
        <div className="space-y-2.5">
          {shoppingList.map((item) => (
            <div 
              key={item.id} 
              className={`flex items-start justify-between p-3.5 border rounded-xl transition-all ${
                item.completed 
                  ? "bg-[#F8FAFC]/55 border-slate-200 opacity-60" 
                  : "bg-white border-slate-200 hover:border-emerald-500/40 hover:shadow-sm"
              }`}
            >
              <div className="flex items-start space-x-3.5 max-w-xl">
                <button
                  type="button"
                  onClick={() => onToggleItem(item.id)}
                  className={`mt-0.5 h-4.5 w-4.5 rounded-md border flex items-center justify-center cursor-pointer transition ${
                    item.completed 
                      ? "bg-emerald-600 border-emerald-600 text-white" 
                      : "border-slate-300 hover:border-emerald-500"
                  }`}
                >
                  {item.completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                </button>

                <div className="text-left">
                  <span className={`block text-xs font-bold leading-tight ${item.completed ? "line-through text-slate-400" : "text-slate-800"}`}>
                    {item.name} <span className="font-mono text-[10px] text-slate-400 font-medium">({item.quantity})</span>
                  </span>
                  
                  <span className={`inline-block text-[9px] font-bold px-2 py-0.5 rounded mt-1.5 ${
                    item.completed ? "bg-slate-100 text-slate-400" : "bg-slate-100 text-[#64748B]"
                  }`}>
                    {item.category}
                  </span>

                  {item.reason && (
                    <p className={`text-[10px] mt-1.5 leading-relaxed ${item.completed ? "text-slate-300" : "text-slate-500"}`}>
                      💡 {item.reason}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center space-x-3 shrink-0 ml-3">
                <div className="text-right">
                  <span className="block text-xs font-bold font-mono text-slate-700">R$ {item.estimatedPrice.toFixed(2)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteItem(item.id)}
                  className="text-slate-300 hover:text-rose-600 transition p-1"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}

          {shoppingList.length === 0 && (
            <div className="py-12 text-center border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/20">
              <p className="text-xs text-slate-400 font-medium">Sua lista de compras planejadas está vazia.</p>
              <p className="text-[10px] text-slate-400 mt-0.5">Adicione itens manualmente ou use as recomendações da IA ao lado!</p>
            </div>
          )}
        </div>

        {/* Total Cost Estimator indicator */}
        <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-200">
          <span className="text-xs font-semibold text-slate-600">Estimativa de Gasto para esta Ida Comercial:</span>
          <span className="text-sm font-bold font-mono text-slate-800">R$ {totalBudget.toFixed(2)}</span>
        </div>
      </div>

      {/* Inputs Forms & AI Recommendations Column */}
      <div className="space-y-6">

        {/* Add item manually Form */}
        <div id="add-shopping-item-box" className="bento-card">
          <span className="stat-label block">Inclusão Direta</span>
          <h3 className="text-sm font-extrabold text-slate-800 tracking-tight mb-4">Novo Item para Listar</h3>
          
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-[10px] font-bold text-[#64748B] mb-1">Nome do Item</label>
              <input
                type="text"
                placeholder="Ex: Alface Crespa Orgânica"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full text-xs p-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-[#64748B] mb-1">Quantidade</label>
                <input
                  type="text"
                  placeholder="Ex: 1 un ou 2 kg"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full text-xs p-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-[#64748B] mb-1">Preço Est. (R$)</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="Ex: 4.50"
                  value={estimatedPrice}
                  onChange={(e) => setEstimatedPrice(e.target.value)}
                  className="w-full text-xs p-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-[#64748B] mb-1">Categoria de Alimento</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full text-xs p-2.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-600 font-semibold"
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
            </div>

            <div>
              <label className="block text-[10px] font-bold text-[#64748B] mb-1">Justificativa para Evitar Desperdício</label>
              <textarea
                placeholder="Ex: Substituição saudável ao miojo comum / reposição necessária."
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full text-xs p-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center justify-center space-x-1 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Adicionar à Lista</span>
            </button>
          </form>
        </div>

        {/* AI Recommendations */}
        <div id="ai-recommends-box" className="bento-card">
          <div className="flex items-center space-x-2 mb-4">
            <Sparkles className="h-4.5 w-4.5 text-emerald-600 animate-pulse" />
            <span className="stat-label block !m-0">Recomendações da IA de Compras</span>
          </div>
          
          <div className="space-y-3">
            {aiRecommendations.map((item, idx) => (
              <div key={idx} className="p-3 bg-emerald-50/15 border border-emerald-100 rounded-xl space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-xs font-bold text-slate-700 block leading-tight">{item.name}</span>
                    <span className="text-[10px] text-slate-500 font-medium">Est. R$ {item.estimatedPrice.toFixed(2)} • Qtd: {item.quantity}</span>
                  </div>
                  <button
                    onClick={() => onAddShoppingItem(item)}
                    className="p-1 px-2.5 bg-white border border-emerald-200 hover:bg-emerald-50/60 text-emerald-750 hover:text-emerald-800 text-[10px] font-bold rounded-lg transition cursor-pointer shadow-sm"
                  >
                    Adicionar
                  </button>
                </div>
                <p className="text-[10px] text-slate-500 italic mt-1 font-normal leading-relaxed">
                  "{item.reason}"
                </p>
              </div>
            ))}
          </div>
        </div>

      </div>

    </div>
  );
}
