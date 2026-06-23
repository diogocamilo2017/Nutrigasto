import React, { useMemo } from "react";
import { Utensils, Clock, CheckCircle2, Circle, Plus, Sparkles, BookOpen } from "lucide-react";
import { Receipt, Recipe, ShoppingListItem } from "../types";

interface RecipesPanelProps {
  receipts: Receipt[];
  onAddMissingToShoppingList: (item: Omit<ShoppingListItem, "id" | "completed">) => void;
}

export default function RecipesPanel({ receipts, onAddMissingToShoppingList }: RecipesPanelProps) {
  // Aggregate all healthy ingredients purchased
  const purchasedHealthySet = useMemo(() => {
    const set = new Set<string>();
    receipts.forEach((r) => {
      r.items.forEach((item) => {
        if (item.isHealthy) {
          // Normalize name to map easier
          const cleanName = item.name.toLowerCase();
          set.add(cleanName);
        }
      });
    });
    return set;
  }, [receipts]);

  // Check if a recipe ingredient matches any purchased item using fuzzy matching
  const checkIngredientPurchased = (ingredientName: string) => {
    const normalizedIn = ingredientName.toLowerCase().trim();
    
    // Check if any purchased string contains this ingredient word or vice versa
    for (const purchased of purchasedHealthySet) {
      if (purchased.includes(normalizedIn) || normalizedIn.includes(purchased)) {
        return true;
      }
    }
    return false;
  };

  // Structured rapid nutritious recipes
  const databaseRecipes: Recipe[] = [
    {
      id: "rec-1",
      name: "Mingau de Aveia Fit com Banana e Mel",
      description: "Um café da manhã ou lanche reconfortante rico em fibras solúveis que dão saciedade prolongada e controlam a glicemia.",
      prepTime: "5 minutos",
      ingredientsUsed: ["Aveia em Flocos", "Banana", "Iogurte Natural ou Leite"],
      instructions: [
        "Aqueça o leite ou iogurte com 3 colheres de aveia em flocos em fogo baixo, mexendo sempre por 3 minutos.",
        "Abafe para engrossar.",
        "Corte as rodelas de banana madura por cima e adoce com um fio de mel se desejar."
      ]
    },
    {
      id: "rec-2",
      name: "Bowl de Iogurte Cremoso com Aveia e Maçã Ralada",
      description: "Opção fresca e rápida rica em lactobacilos vivos e pectina da maçã, excelente para o funcionamento intestinal.",
      prepTime: "3 minutos",
      ingredientsUsed: ["Iogurte Natural", "Aveia em Flocos", "Maçã"],
      instructions: [
        "Coloque o iogurte natural em um pote fundo.",
        "Rale meia maçã fresca e misture delicadamente com o iogurte.",
        "Polvilhe aveia em flocos por cima para adicionar crocância e fibras saudáveis."
      ]
    },
    {
      id: "rec-3",
      name: "Bowl Protéico de Peito de Frango com Batata Doce Assada",
      description: "Prato perfeito pós-treino ou almoço rápido. Carboidratos de baixo índice glicêmico aliados a proteínas magras.",
      prepTime: "20 minutos",
      ingredientsUsed: ["Peito de Frango", "Batata Doce", "Azeite de Oliva"],
      instructions: [
        "Corte a batata doce em cubos pequenos e regue com um fio de azeite aromatizado, alecrim e sal de ervas.",
        "Asse na airfryer a 180°C por 15 minutos até dourar.",
        "Grelhe tiras de peito de frango picado em frigideira quente com alho por 6 minutos.",
        "Sirva em um bowl com limão espremido."
      ]
    },
    {
      id: "rec-4",
      name: "Salmão Nobre ao Forno com Brócolis Orgânico",
      description: "Jantar gourmet de altíssimo valor nutricional rico em Ômega-3 e antioxidantes anticancerígenos derivados dos brócolis.",
      prepTime: "15 minutos",
      ingredientsUsed: ["Salmão", "Brócolis", "Azeite de Oliva"],
      instructions: [
        "Disponha o filé de salmão fresco em uma assadeira antiaderente com a pele para baixo.",
        "Pincele com azeite de oliva e tempere com sal e noz-moscada.",
        "Adicione os ramos de brócolis orgânico ao redor, também salpicados de azeite.",
        "Grelhe/asse a 200°C por 12-15 minutos no forno ou airfryer."
      ]
    },
    {
      id: "rec-5",
      name: "Mexido Integrador de Arroz e Feijão com Brócolis e Azeite",
      description: "O básico brasileiro completo em aminoácidos revestido de vegetais frescos. Rápido, barato e altamente nutritivo.",
      prepTime: "8 minutos",
      ingredientsUsed: ["Arroz Integral", "Feijão Preto", "Brócolis", "Azeite de Oliva"],
      instructions: [
        "Esquente o arroz em uma panela com o feijão preto já cozido.",
        "Pique o brócolis cozido ou rale cru e misture ao mexido para que cozinhe no próprio vapor quente.",
        "Finalize com um fio generoso de azeite de oliva cru extravirgem."
      ]
    }
  ];

  // Map database recipes with dynamic bought statistics
  const processedRecipes = useMemo(() => {
    return databaseRecipes.map((recipe) => {
      let matchedCount = 0;
      const ingredientsStatus = recipe.ingredientsUsed.map((ing) => {
        const hasIt = checkIngredientPurchased(ing);
        if (hasIt) matchedCount++;
        return { name: ing, owned: hasIt };
      });

      return {
        ...recipe,
        ingredientsStatus,
        matchPercent: recipe.ingredientsUsed.length > 0 ? (matchedCount / recipe.ingredientsUsed.length) * 100 : 0,
        allOwned: matchedCount === recipe.ingredientsUsed.length
      };
    }).sort((a, b) => b.matchPercent - a.matchPercent); // Show highest matches first
  }, [receipts, purchasedHealthySet]);

  const triggerAddMissing = (ingName: string, recipeName: string) => {
    onAddMissingToShoppingList({
      name: ingName,
      quantity: "1 un",
      category: "Outros", // Default placeholder
      estimatedPrice: 5.50,
      reason: `Necessário para fazer a receita: ${recipeName}`
    });
  };

  return (
    <div id="recipes-panel-container" className="space-y-6">

      {/* Intro Header */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 relative overflow-hidden shadow-sm">
        <div className="absolute top-0 right-0 h-40 w-40 bg-emerald-500/20 rounded-full blur-2xl -mr-12 -mt-12" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-emerald-800 text-[10px] font-bold text-emerald-200 uppercase tracking-widest mb-3">
              <Sparkles className="h-3 w-3" />
              <span>Gero-Receitas Saudáveis</span>
            </span>
            <h2 className="text-lg font-extrabold tracking-tight">Cozinha Integrada Sem Desperdício</h2>
            <p className="text-xs text-slate-300 max-w-xl font-normal mt-1 leading-relaxed">
              Descubra pratos rápidos saudáveis que você pode preparar usando <b className="text-emerald-300">apenas os ingredientes saudáveis já comprados</b> no supermercado em suas visitas registradas.
            </p>
          </div>
          <div className="bg-slate-800/80 border border-slate-700/50 p-4 rounded-xl text-center shrink-0">
            <span className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wide mb-1">Ingredientes Saudáveis no Armário</span>
            <span className="text-2xl font-bold font-mono text-emerald-400">{purchasedHealthySet.size}</span>
          </div>
        </div>
      </div>

      {/* Recipes Listing */}
      <div id="recipes-grid" className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {processedRecipes.map((recipe) => (
          <div 
            key={recipe.id} 
            className={`bento-card justify-between ${
              recipe.allOwned 
                ? "!border-emerald-500 bg-emerald-50/5" 
                : "border-slate-200"
            }`}
          >
            <div className="space-y-2">
              {/* Ready status badge / Match index */}
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold text-slate-500 flex items-center space-x-1 uppercase tracking-wider">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  <span>{recipe.prepTime}</span>
                </span>
                
                {recipe.allOwned ? (
                  <span className="pill-green uppercase tracking-wider">
                    Comprado! Pronto para cozinhar
                  </span>
                ) : (
                  <span className="pill-red uppercase tracking-wider">
                    {recipe.ingredientsStatus.filter(i => i.owned).length}/{recipe.ingredientsUsed.length} ingredientes
                  </span>
                )}
              </div>

              <h3 className="text-sm font-extrabold text-slate-800 tracking-tight leading-snug">{recipe.name}</h3>
              <p className="text-xs text-slate-500 leading-relaxed font-normal">{recipe.description}</p>
            </div>

            {/* Ingredients status list */}
            <div className="py-2.5 border-y border-slate-200 my-3 space-y-2">
              <span className="stat-label block text-[10px] !m-0">Lista de Ingredientes</span>
              <div className="flex flex-wrap gap-2">
                {recipe.ingredientsStatus.map((ing, idx) => (
                  <div 
                     key={idx} 
                     className={`flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-normal border ${
                       ing.owned 
                         ? "bg-emerald-50/45 border-emerald-200 text-slate-700" 
                         : "bg-rose-50/10 border-rose-200 text-slate-500"
                     }`}
                  >
                    {ing.owned ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Circle className="h-3.5 w-3.5 text-rose-400" />
                    )}
                    <span className="font-semibold">{ing.name}</span>
                    
                    {!ing.owned && (
                      <button
                        title="Adicionar à Lista de Compras"
                        onClick={() => triggerAddMissing(ing.name, recipe.name)}
                        className="ml-1.5 p-0.5 hover:bg-rose-100 text-rose-600 hover:text-rose-800 rounded transition"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Instructions block */}
            <div className="pt-2 text-xs text-slate-600 font-normal space-y-2">
              <span className="stat-label block text-[10px]">Modo de Preparo</span>
              <ol className="list-decimal pl-4 space-y-1.5 leading-relaxed">
                {recipe.instructions.map((step, idx) => (
                  <li key={idx} className="marker:text-slate-400 font-medium">{step}</li>
                ))}
              </ol>
            </div>
          </div>
        ))}
      </div>

    </div>
  );
}
