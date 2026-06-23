import React, { useMemo } from "react";
import { TrendingUp, Award, DollarSign, Lightbulb, PiggyBank, Receipt as ReceiptIcon, ArrowUpRight, Scale } from "lucide-react";
import { Receipt, Product } from "../types";

interface SavingsHubProps {
  receipts: Receipt[];
}

export default function SavingsHub({ receipts }: SavingsHubProps) {
  // Sort receipts by date
  const sortedReceipts = useMemo(() => {
    return [...receipts].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [receipts]);

  // Compile statistics
  const stats = useMemo(() => {
    const itemMap: Record<string, { name: string; count: number; totalSpent: number; totalQty: number; isHealthy: boolean }> = {};
    const priceHistory: Record<string, Array<{ date: string; price: number }>> = {};
    let totalSpentUSD = 0;
    let totalDiscountUSD = 0;

    receipts.forEach((receipt) => {
      totalSpentUSD += receipt.totalAmount;
      totalDiscountUSD += receipt.totalDiscount;

      receipt.items.forEach((item) => {
        const cleanName = item.name.trim().toLowerCase();
        // Item aggregations
        if (!itemMap[cleanName]) {
          itemMap[cleanName] = { 
            name: item.name, 
            count: 0, 
            totalSpent: 0, 
            totalQty: 0,
            isHealthy: item.isHealthy
          };
        }
        itemMap[cleanName].count += 1;
        itemMap[cleanName].totalSpent += item.total;
        itemMap[cleanName].totalQty += item.quantity;

        // Price trends
        if (!priceHistory[cleanName]) {
          priceHistory[cleanName] = [];
        }
        priceHistory[cleanName].push({ date: receipt.date, price: item.price });
      });
    });

    // Top bought items (sorted by spent)
    const topBought = Object.values(itemMap)
      .sort((a, b) => b.totalSpent - a.totalSpent)
      .slice(0, 5);

    // Calculate price increases/inflation
    const inflations: Array<{ name: string; oldPrice: number; newPrice: number; percentChange: number }> = [];
    Object.entries(priceHistory).forEach(([cleanName, history]) => {
      if (history.length >= 2) {
        // Sort history by date
        const sortedHistory = [...history].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        const first = sortedHistory[0];
        const last = sortedHistory[sortedHistory.length - 1];
        
        if (last.price > first.price && first.price > 0) {
          const diff = last.price - first.price;
          const pct = (diff / first.price) * 100;
          inflations.push({
            name: itemMap[cleanName].name,
            oldPrice: first.price,
            newPrice: last.price,
            percentChange: Number(pct.toFixed(1))
          });
        }
      }
    });

    // Sort inflations by highest percentage change
    const topInflations = inflations.sort((a, b) => b.percentChange - a.percentChange);

    // Potential savings estimate from swapping all unhealthy items in receipts for suggested healthy options
    let potentialMonthlySavings = 0;
    const replaceableUnhealthyItems: Array<{ original: string; replacement: string; savings: number; reason: string }> = [];

    receipts.forEach(receipt => {
      receipt.items.forEach(item => {
        if (!item.isHealthy && item.healthyReplacement) {
          const currentSpent = item.total;
          const replacementTotal = item.healthyReplacement.priceEstimate * item.quantity;
          const diff = currentSpent - replacementTotal;
          potentialMonthlySavings += diff > 0 ? diff : 0;

          // Deduplicate suggestions
          const alreadyListed = replaceableUnhealthyItems.some(r => r.original.toLowerCase() === item.name.toLowerCase());
          if (!alreadyListed) {
            replaceableUnhealthyItems.push({
              original: item.name,
              replacement: item.healthyReplacement.name,
              savings: Number((item.price - item.healthyReplacement.priceEstimate).toFixed(2)),
              reason: item.healthyReplacement.nutritionBenefit
            });
          }
        }
      });
    });

    return {
      totalSpent: totalSpentUSD,
      totalDiscount: totalDiscountUSD,
      topBought,
      topInflations,
      replaceableUnhealthyItems: replaceableUnhealthyItems.slice(0, 5),
      potentialSavings: potentialMonthlySavings
    };
  }, [receipts]);

  // Generates intelligent, responsive suggestions in Portuguese
  const systemTips = useMemo(() => {
    const tips: string[] = [];
    if (receipts.length === 0) return ["Adicione o seu primeiro comprovante de supermercado para receber previsões financeiras inteligentes!"];

    if (stats.potentialSavings > 0) {
      tips.push(`Trocando os alimentos ultraprocessados da sua lista pelas alternativas saudáveis sugeridas, você pode economizar cerca de R$ ${stats.potentialSavings.toFixed(2)} acumulados nestas compras.`);
    } else {
      tips.push("Suas compras estão muito eficientes e saudáveis! Continue escolhendo alimentos naturais in natura.");
    }

    if (stats.topInflations.length > 0) {
      const worst = stats.topInflations[0];
      tips.push(`Alerta de inflação: O item ${worst.name} sofreu aumento de ${worst.percentChange}% nos seus registros. Considere buscar marcas secundárias ou comprar esse item em dias específicos de promoção.`);
    } else {
      tips.push("Até o momento, não foram detectadas variações inflacionárias abruptas nos itens de marcas idênticas e recorrentes.");
    }

    // Category check
    let unhealthyTotal = 0;
    let totalItemsValue = 0;
    receipts.forEach(r => {
      r.items.forEach(i => {
        totalItemsValue += i.total;
        if (!i.isHealthy) unhealthyTotal += i.total;
      });
    });

    const unhealthyRatio = totalItemsValue > 0 ? (unhealthyTotal / totalItemsValue) * 100 : 0;
    if (unhealthyRatio > 35) {
      tips.push(`Atualmente, ${unhealthyRatio.toFixed(0)}% do seu orçamento é direcionado a alimentos industrializados e supérfluos. Reduzir esse percentual para menos de 20% é o caminho ideal tanto para o seu bolso quanto para os exames médicos de sua família.`);
    }

    tips.push("Planeje seu cardápio semanal antes de sair de casa. Comprar vegetais em grandes redes de hortifrúti locais em dias de feira reduz o preço por quilo em até 40% em comparação com supermercados premium.");
    tips.push("Sempre compare o preço por quilo ou litro (geralmente escrito nas etiquetas pequenas da prateleira). Às vezes embalagens maiores 'tamanho família' não trazem desconto real.");

    return tips;
  }, [receipts, stats]);

  return (
    <div id="savings-hub-container" className="space-y-6">
      
      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        <div id="card-total-spent" className="bento-card flex-row items-center space-x-4">
          <div className="p-3 bg-[#F8FAFC] text-slate-700 rounded-xl border border-slate-200 shadow-sm">
            <DollarSign className="h-6 w-6 text-slate-700" />
          </div>
          <div>
            <span className="stat-label block m-0">Total Gasto Recorrente</span>
            <span className="text-2xl font-extrabold font-mono text-slate-800">R$ {stats.totalSpent.toFixed(2)}</span>
            <span className="block text-[10px] text-slate-500 font-medium mt-0.5">{receipts.length} comprovantes registrados</span>
          </div>
        </div>

        <div id="card-total-discounts" className="bento-card flex-row items-center space-x-4">
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100 shadow-sm">
            <Award className="h-6 w-6" />
          </div>
          <div>
            <span className="stat-label block m-0">Total em Descontos</span>
            <span className="text-2xl font-extrabold font-mono text-emerald-700">R$ {stats.totalDiscount.toFixed(2)}</span>
            <span className="block text-[10px] text-emerald-600/80 font-bold mt-0.5">Dinheiro salvo em cupons/promoções</span>
          </div>
        </div>

        <div id="card-savings-opportunities" className="bento-card flex-row items-center space-x-4">
          <div className="p-3 bg-amber-50 text-amber-700 rounded-xl border border-amber-100 shadow-sm">
            <PiggyBank className="h-6 w-6" />
          </div>
          <div>
            <span className="stat-label block m-0">Economia Estimada</span>
            <span className="text-2xl font-extrabold font-mono text-amber-700">R$ {stats.potentialSavings.toFixed(2)}</span>
            <span className="block text-[10px] text-slate-500 font-medium mt-0.5">Atingível fazendo substituições</span>
          </div>
        </div>

      </div>

      {/* Main Analysis Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Most Purchased & Inflation Rates */}
        <div className="space-y-6">
          
          {/* Top Bought Items */}
          <div id="top-bought-box" className="bento-card">
            <span className="stat-label block">Rank do Carrinho</span>
            <h3 className="text-sm font-extrabold text-slate-800 flex items-center space-x-2 tracking-tight mb-4">
              <Scale className="h-4.5 w-4.5 text-slate-55" />
              <span>Itens com Maior Peso no Orçamento (Top 5)</span>
            </h3>
            <div className="space-y-3">
              {stats.topBought.map((item, index) => (
                <div key={index} className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <div className="flex items-center space-x-3">
                    <span className="text-xs font-bold font-mono text-slate-400 w-5">#{index + 1}</span>
                    <div>
                      <span className="block text-xs font-bold text-slate-700">{item.name}</span>
                      <span className="block text-[10px] text-slate-500 font-medium">
                        Comprado {item.count}x • Total acumulado: {item.totalQty.toFixed(1)} un
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="block text-xs font-bold font-mono text-slate-800">R$ {item.totalSpent.toFixed(2)}</span>
                    <span className={item.isHealthy ? "pill-green mt-1" : "pill-red mt-1"}>
                      {item.isHealthy ? "Saudável" : "Evitável"}
                    </span>
                  </div>
                </div>
              ))}
              {stats.topBought.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-6 font-medium">Sem dados analíticos suficientes. Envie comprovantes fiscais!</p>
              )}
            </div>
          </div>

          {/* Price Inflation Tracker */}
          <div id="price-inflation-box" className="bento-card">
            <span className="stat-label block">Rastreamento de Marcas</span>
            <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-widest flex items-center space-x-2 mb-4">
              <TrendingUp className="h-4.5 w-4.5 text-rose-500" />
              <span>Alta Histórica de Preços (Inflação de Unidade)</span>
            </h3>
            
            {stats.topInflations.length > 0 ? (
              <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-200 bg-white">
                {stats.topInflations.map((item, idx) => (
                  <div key={idx} className="p-3 flex items-center justify-between hover:bg-slate-50/40">
                    <div>
                      <span className="block text-xs font-bold text-slate-700">{item.name}</span>
                      <div className="flex items-center space-x-2 text-[10px] text-slate-400 mt-1">
                        <span>Preço inicial: <b className="font-mono text-slate-500">R$ {item.oldPrice.toFixed(2)}</b></span>
                        <span>•</span>
                        <span>Preço atual: <b className="font-mono text-slate-700">R$ {item.newPrice.toFixed(2)}</b></span>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="inline-flex items-center space-x-0.5 text-rose-600 text-xs font-bold bg-rose-50 px-2 py-0.5 rounded-lg border border-rose-100">
                        <ArrowUpRight className="h-3 w-3" />
                        <span className="font-mono">+{item.percentChange}%</span>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center border border-dashed border-slate-200 bg-slate-50/10 rounded-xl">
                <p className="text-xs text-slate-400 font-medium max-w-xs mx-auto leading-relaxed">
                  Não foram detectadas compras repetidas com preços flutuantes. Envie cupons de datas diferentes para a IA mapear se o custo unitário subiu.
                </p>
              </div>
            )}
          </div>

        </div>

        {/* Econ-nutrition swapping table and intelligence tips */}
        <div className="space-y-6">

          {/* Intelligent Swaps */}
          <div id="intelligent-swaps" className="bento-card">
            <span className="stat-label block">Recomendação Estrita</span>
            <h3 className="text-sm font-extrabold text-slate-800 tracking-tight flex items-center space-x-2 mb-4">
              <Scale className="h-4.5 w-4.5 text-emerald-600" />
              <span>Estratégia: Trocas Inteligentes (Bolso + Saúde)</span>
            </h3>

            {stats.replaceableUnhealthyItems.length > 0 ? (
              <div className="space-y-4">
                {stats.replaceableUnhealthyItems.map((swap, idx) => (
                  <div key={idx} className="p-3 bg-[#F8FAFC] border border-slate-200 rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500 line-through decoration-rose-400/80">{swap.original}</span>
                      <span className="text-xs font-extrabold text-emerald-700">Substituir por:</span>
                    </div>
                    <div className="flex items-start justify-between bg-white border border-slate-200 rounded-lg p-2.5">
                      <div>
                        <span className="block text-xs font-bold text-slate-800">{swap.replacement}</span>
                        <span className="block text-[10px] text-slate-55 mt-1 italic">{swap.reason}</span>
                      </div>
                      <div className="text-right shrink-0 ml-3">
                        <span className="block text-[10px] text-emerald-600 font-bold">Economiza até</span>
                        <span className="block text-xs font-bold text-emerald-700 font-mono">R$ {swap.savings.toFixed(2)} / un</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center text-slate-400 font-semibold text-xs">
                Nenhum item prejudicial encontrado para troca! Seu carrinho está extremamente saudável.
              </div>
            )}
          </div>

          {/* AI Advisor Tips List */}
          <div id="ai-advisor-tips" className="bento-card">
            <span className="stat-label block">Aconselhamento Clínico</span>
            <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center space-x-2 mb-4">
              <Lightbulb className="h-4.5 w-4.5 text-amber-500" />
              <span>Dicas de Economia & Nutrição Familiar</span>
            </h3>
            <div className="space-y-3.5">
              {systemTips.map((tip, idx) => (
                <div key={idx} className="flex space-x-3 text-xs leading-relaxed text-slate-600 font-normal">
                  <div className="h-2 w-2 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
                  <p>{tip}</p>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
