import React, { useState, useEffect } from "react";
import { 
  Scan, 
  HeartPulse, 
  TrendingDown, 
  ChefHat, 
  ShoppingBag, 
  HelpCircle, 
  Calendar, 
  RefreshCw,
  Sparkles,
  Info,
  DollarSign,
  Settings,
  Trash2
} from "lucide-react";
import { Receipt, DBState, ShoppingListItem } from "./types";
import ReceiptUploader from "./components/ReceiptUploader";
import HealthOverview from "./components/HealthOverview";
import SavingsHub from "./components/SavingsHub";
import RecipesPanel from "./components/RecipesPanel";
import ShoppingListPanel from "./components/ShoppingListPanel";
import SettingsModal from "./components/SettingsModal";

export default function App() {
  const [activeTab, setActiveTab] = useState<"uploader" | "health" | "savings" | "recipes" | "shopping">("uploader");
  const [db, setDb] = useState<DBState>({ receipts: [], shoppingList: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  // Load backend state on mount
  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/db");
      if (!response.ok) throw new Error("Erro ao carregar dados do servidor.");
      const data: DBState = await response.json();
      setDb(data);
    } catch (err: any) {
      console.error(err);
      setError("Falha ao sincronizar com banco de dados remoto. A aplicação funcionará localmente.");
    } finally {
      setLoading(false);
    }
  };

  const syncWithServer = async (updatedDb: DBState) => {
    setDb(updatedDb); // pessimistic update
    try {
      const res = await fetch("/api/db", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedDb),
      });
      if (!res.ok) throw new Error("Não foi possível salvar alterações no servidor.");
    } catch (e) {
      console.error("Sincronização offline", e);
    }
  };

  // State modifiers
  const handleReceiptAdded = (newReceipt: Receipt) => {
    const updatedReceipts = [newReceipt, ...db.receipts];
    const updatedDb = { ...db, receipts: updatedReceipts };
    syncWithServer(updatedDb);
  };

  const handleDeleteReceipt = (id: string) => {
    if (!window.confirm("Deseja realmente excluir este cupom do histórico?")) return;
    const updatedReceipts = db.receipts.filter(r => r.id !== id);
    const updatedDb = { ...db, receipts: updatedReceipts };
    syncWithServer(updatedDb);
  };

  const handleAddShoppingItem = (itemToAdd: Omit<ShoppingListItem, "id" | "completed">) => {
    const newItem: ShoppingListItem = {
      ...itemToAdd,
      id: `shop-${Date.now()}`,
      completed: false
    };
    const updatedDb = { ...db, shoppingList: [...db.shoppingList, newItem] };
    syncWithServer(updatedDb);
  };

  const handleToggleShoppingItem = (id: string) => {
    const updatedList = db.shoppingList.map(item => 
      item.id === id ? { ...item, completed: !item.completed } : item
    );
    const updatedDb = { ...db, shoppingList: updatedList };
    syncWithServer(updatedDb);
  };

  const handleDeleteShoppingItem = (id: string) => {
    const updatedList = db.shoppingList.filter(item => item.id !== id);
    const updatedDb = { ...db, shoppingList: updatedList };
    syncWithServer(updatedDb);
  };

  const handleClearCompletedList = () => {
    const updatedList = db.shoppingList.filter(item => !item.completed);
    const updatedDb = { ...db, shoppingList: updatedList };
    syncWithServer(updatedDb);
  };

  const handleResetDatabase = async () => {
    if (!window.confirm("Deseja realmente redefinir o banco de dados? Seus cupons adicionais serão apagados.")) return;
    setLoading(true);
    try {
      const response = await fetch("/api/db/reset", { method: "POST" });
      if (response.ok) {
        const result = await response.json();
        setDb(result.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/50 flex flex-col justify-between selection:bg-emerald-100">
      
      {/* Top Banner App Navigation */}
      <header className="sticky top-0 z-50 bg-white border-b border-slate-100 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 md:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            
            {/* Title Brand */}
            <div className="flex items-center space-x-3.5">
              <div className="p-2.5 bg-emerald-600 text-white rounded-xl shadow-md shadow-emerald-250">
                <HeartPulse className="h-5 w-5" />
              </div>
              <div className="text-left">
                <h1 className="text-sm font-extrabold text-slate-800 tracking-tight leading-none uppercase md:text-base">
                  NutriGasto <span className="text-emerald-600 font-medium lowercase">v2.5</span>
                </h1>
                <p className="text-[10px] text-slate-400 font-medium tracking-wide mt-1">Análise inteligente de comprovantes & nutrição</p>
              </div>
            </div>

            {/* Config resets tools */}
            <div className="flex items-center space-x-3">
              <span className="hidden md:inline-flex items-center space-x-1 text-[10px] font-bold text-slate-400 bg-slate-50 border border-slate-100 px-2.5 py-1.5 rounded-lg">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                <span>Atual: 23/06/2026</span>
              </span>
              
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                title="Configurações de chaves e provedores de IA"
                className="flex items-center space-x-1 text-xs text-slate-500 hover:text-emerald-700 bg-slate-100/60 p-2 rounded-lg hover:bg-emerald-50 transition border border-transparent hover:border-emerald-100/40"
              >
                <Settings className="h-3.5 w-3.5 text-slate-400" />
                <span className="hidden md:inline text-[11px] font-semibold">Configurações</span>
              </button>

              <button
                type="button"
                onClick={handleResetDatabase}
                title="Restaurar dados iniciais"
                className="flex items-center space-x-1 text-xs text-slate-500 hover:text-emerald-700 bg-slate-100/60 p-2 rounded-lg hover:bg-emerald-50 transition border border-transparent hover:border-emerald-100/40"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span className="hidden md:inline text-[11px] font-semibold">Redefinir Dados</span>
              </button>
            </div>

          </div>
        </div>
      </header>

      {/* Main Container Layout */}
      <main className="max-w-7xl mx-auto px-4 md:px-6 lg:px-8 py-6 w-full flex-grow mb-12">
        {error && (
          <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs flex items-center space-x-2">
            <Info className="h-4.5 w-4.5 text-amber-500 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Dynamic Navigation Tabs menu */}
        <div id="dashboard-tabs" className="flex overflow-x-auto select-none border-b border-slate-200 mb-8 pb-px space-x-6 scrollbar-none">
          <button
            onClick={() => setActiveTab("uploader")}
            className={`py-3.5 text-xs font-bold tracking-wide border-b-2 transition whitespace-nowrap flex items-center space-x-2 ${
              activeTab === "uploader" 
                ? "border-emerald-600 text-emerald-700 font-extrabold" 
                : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
            }`}
          >
            <Scan className="h-4 w-4" />
            <span>Escanear Comprovantes</span>
          </button>

          <button
            onClick={() => setActiveTab("health")}
            className={`py-3.5 text-xs font-bold tracking-wide border-b-2 transition whitespace-nowrap flex items-center space-x-2 ${
              activeTab === "health" 
                ? "border-emerald-600 text-emerald-700 font-extrabold" 
                : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
            }`}
          >
            <HeartPulse className="h-4 w-4" />
            <span>Perfil de Saúde</span>
          </button>

          <button
            onClick={() => setActiveTab("savings")}
            className={`py-3.5 text-xs font-bold tracking-wide border-b-2 transition whitespace-nowrap flex items-center space-x-2 ${
              activeTab === "savings" 
                ? "border-emerald-600 text-emerald-700 font-extrabold" 
                : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
            }`}
          >
            <TrendingDown className="h-4 w-4" />
            <span>Estratégia de Bolso</span>
          </button>

          <button
            onClick={() => setActiveTab("recipes")}
            className={`py-3.5 text-xs font-bold tracking-wide border-b-2 transition whitespace-nowrap flex items-center space-x-2 ${
              activeTab === "recipes" 
                ? "border-emerald-600 text-emerald-700 font-extrabold" 
                : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
            }`}
          >
            <ChefHat className="h-4 w-4" />
            <span>Chef Receitas</span>
          </button>

          <button
            onClick={() => setActiveTab("shopping")}
            className={`py-3.5 text-xs font-bold tracking-wide border-b-2 transition whitespace-nowrap flex items-center space-x-2 ${
              activeTab === "shopping" 
                ? "border-emerald-600 text-emerald-700 font-extrabold" 
                : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
            }`}
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Lista de Compras</span>
          </button>
        </div>

        {/* Loading Spinner blocker */}
        {loading ? (
          <div className="h-80 flex flex-col items-center justify-center space-y-4">
            <RefreshCw className="h-8 w-8 text-slate-400 animate-spin" />
            <p className="text-xs text-slate-500 font-medium">Sincronizando estatísticas nutricionais...</p>
          </div>
        ) : (
          <div id="tab-content" className="animate-fade-in duration-250">
            
            {/* TAB 1: Receipt scanner / list */}
            {activeTab === "uploader" && (
              <div className="space-y-6">
                <ReceiptUploader onReceiptAdded={handleReceiptAdded} />

                {/* Receipts Index list */}
                <div className="bento-card">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <span className="stat-label block">Base de Registros</span>
                      <h3 className="text-sm font-extrabold text-slate-800">Histórico de Compras Registradas</h3>
                      <p className="text-[11px] text-slate-500">Abaixo estão listadas as suas visitas registradas a redes de supermercados.</p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {db.receipts.map((receipt) => (
                      <div key={receipt.id} className="border border-[#E2E8F0] rounded-xl p-4 hover:border-emerald-500/55 transition-all bg-[#F8FAFC]/50">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-3">
                          <div className="flex items-center space-x-3">
                            <div className="h-10 w-10 shrink-0 bg-white border border-slate-200 text-slate-700 rounded-lg flex items-center justify-center font-bold text-xs uppercase shadow-sm">
                              {receipt.supermarketName.slice(0, 2)}
                            </div>
                            <div>
                              <span className="block text-xs font-bold text-slate-800">{receipt.supermarketName}</span>
                              <span className="block text-[10px] text-slate-500 mt-0.5">
                                Realizado em {receipt.date.split("-").reverse().join("/")}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
                            {/* Health badge score */}
                            <span className="pill-green">
                              <HeartPulse className="h-3.5 w-3.5 mr-1" />
                              Score Alimentar: {receipt.healthScore}
                            </span>

                            {/* Financial values */}
                            <div className="text-right">
                              <span className="block text-xs font-bold text-slate-800 font-mono">
                                R$ {receipt.totalAmount.toFixed(2)}
                              </span>
                              {receipt.totalDiscount > 0 && (
                                <span className="block text-[10px] text-emerald-600 font-semibold font-mono">
                                  - R$ {receipt.totalDiscount.toFixed(2)} desc
                                </span>
                              )}
                            </div>

                            {/* Delete Button */}
                            <button
                              type="button"
                              onClick={() => handleDeleteReceipt(receipt.id)}
                              title="Excluir cupom do histórico"
                              className="text-slate-400 hover:text-rose-600 hover:bg-rose-50/70 p-2 rounded-xl transition cursor-pointer"
                            >
                              <Trash2 className="h-4.5 w-4.5" />
                            </button>
                          </div>
                        </div>

                        {/* List products inside this list briefly */}
                        <div className="pt-3 space-y-2">
                          <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">Resumo de Itens ({receipt.items.length})</span>
                          <div className="flex flex-wrap gap-2">
                            {receipt.items.map((item, id) => (
                              <span 
                                key={id} 
                                className={`inline-flex items-center space-x-1 px-2.5 py-1 text-[11px] font-semibold border rounded-lg ${
                                  item.isHealthy 
                                    ? "bg-white border-emerald-100 text-emerald-800" 
                                    : "bg-red-50/40 border-red-100 text-rose-600"
                                }`}
                              >
                                <span className={`h-1.5 w-1.5 rounded-full ${item.isHealthy ? "bg-emerald-500" : "bg-red-500"}`} />
                                <span className="font-semibold">{item.name}</span>
                                <span className="text-slate-400 text-[10px]">({item.quantity}un)</span>
                              </span>
                            ))}
                          </div>

                          {receipt.healthFeedback && (
                            <p className="border-t border-slate-200/50 mt-3 pt-3 text-[11px] text-slate-500 leading-relaxed font-normal bg-white p-2.5 rounded-lg border border-dashed border-slate-200">
                              💡 <b className="text-[#64748B]">Parágrafo do Guia Nutricional:</b> {receipt.healthFeedback}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                    {db.receipts.length === 0 && (
                      <div className="py-12 text-center border-2 border-dashed border-slate-200 rounded-xl bg-white">
                        <p className="text-xs text-slate-400 font-medium">Nenhum cupom foi escaneado ou adicionado ainda.</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: Health and Nutrition Overview */}
            {activeTab === "health" && (
              <HealthOverview receipts={db.receipts} />
            )}

            {/* TAB 3: Pocket Savings Hub */}
            {activeTab === "savings" && (
              <SavingsHub receipts={db.receipts} />
            )}

            {/* TAB 4: Instant Pantry Cook Recipes */}
            {activeTab === "recipes" && (
              <RecipesPanel 
                receipts={db.receipts} 
                onAddMissingToShoppingList={handleAddShoppingItem} 
              />
            )}

            {/* TAB 5: Shopping Checklist list */}
            {activeTab === "shopping" && (
              <ShoppingListPanel 
                shoppingList={db.shoppingList}
                onAddShoppingItem={handleAddShoppingItem}
                onToggleItem={handleToggleShoppingItem}
                onDeleteItem={handleDeleteShoppingItem}
                onClearCompleted={handleClearCompletedList}
              />
            )}

          </div>
        )}
      </main>

      {/* Aesthetic Footer */}
      <footer className="w-full bg-slate-900 text-white py-6 mt-12 text-center text-xs relative border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 md:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4 font-normal text-slate-400">
          <div>
            <span className="font-semibold text-slate-200 block md:inline">NutriGasto Brasil</span> — Análise e Estruturação de Gastos Domésticos
          </div>
          <div className="text-[11px]">
            Confeccionado de acordo com o Guia Alimentar para a População Brasileira • Desenvolvido com Gemini AI 3.5-Flash
          </div>
        </div>
      </footer>

      <SettingsModal isOpen={showSettings} onClose={() => setShowSettings(false)} />
    </div>
  );
}
