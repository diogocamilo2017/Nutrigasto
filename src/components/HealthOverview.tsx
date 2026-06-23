import React, { useMemo } from "react";
import { ResponsiveContainer, ComposedChart, AreaChart, Line, Bar, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";
import { Heart, Activity, AlertTriangle, ShieldCheck, HelpCircle, Utensils, Sparkles } from "lucide-react";
import { Receipt, Product } from "../types";

interface HealthOverviewProps {
  receipts: Receipt[];
}

export default function HealthOverview({ receipts }: HealthOverviewProps) {
  // Sort receipts chronologically for correct graphs
  const chronologicalReceipts = useMemo(() => {
    return [...receipts].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [receipts]);

  // Aggregate stats
  const healthStats = useMemo(() => {
    if (receipts.length === 0) {
      return { avgScore: 0, healthySpentPct: 0, unhealthySpentPct: 0, totalItems: 0, unhealthyItemsCount: 0 };
    }

    let totalScoreSum = 0;
    let totalSpent = 0;
    let healthySpent = 0;
    let unhealthySpent = 0;
    let totalItemsCount = 0;
    let unhealthyItemsCount = 0;

    receipts.forEach((r) => {
      totalScoreSum += r.healthScore;
      r.items.forEach((item) => {
        totalItemsCount += 1;
        totalSpent += item.total;
        if (item.isHealthy) {
          healthySpent += item.total;
        } else {
          unhealthySpent += item.total;
          unhealthyItemsCount += 1;
        }
      });
    });

    return {
      avgScore: Number((totalScoreSum / receipts.length).toFixed(1)),
      healthySpentPct: totalSpent > 0 ? Number(((healthySpent / totalSpent) * 100).toFixed(0)) : 0,
      unhealthySpentPct: totalSpent > 0 ? Number(((unhealthySpent / totalSpent) * 105).toFixed(0)) : 0, // slightly normalized
      totalItems: totalItemsCount,
      unhealthyItemsCount
    };
  }, [receipts]);

  // Transform data for Expense & Health Score progression
  const chartProgressData = useMemo(() => {
    return chronologicalReceipts.map((r) => ({
      date: r.date.split("-").reverse().slice(0, 2).join("/"), // DD/MM format if full date, or MM/YYYY
      rawDate: r.date,
      "Gasto de Supermercado (R$)": r.totalAmount,
      "Score de Saúde (0-10)": r.healthScore,
      supermarket: r.supermarketName
    }));
  }, [chronologicalReceipts]);

  // Transform data for Category Breakdown over time
  const categoryChartData = useMemo(() => {
    const categoriesList = [
      "Frutas e Vegetais",
      "Laticínios",
      "Carnes e Peixes",
      "Padaria e Grãos",
      "Bebidas",
      "Ultraprocessados e Doces",
      "Higiene e Limpeza",
      "Outros"
    ];

    return chronologicalReceipts.map((r) => {
      const row: Record<string, any> = {
        date: r.date.split("-").reverse().slice(0, 2).join("/"),
        rawDate: r.date,
      };

      // Initialize all categories to 0
      categoriesList.forEach((c) => {
        row[c] = 0;
      });

      // Sum values for this receipt
      r.items.forEach((item) => {
        if (categoriesList.includes(item.category)) {
          row[item.category] = Number((row[item.category] + item.total).toFixed(2));
        } else {
          // Fallback or fuzzy match
          row["Outros"] = Number((row["Outros"] + item.total).toFixed(2));
        }
      });

      return row;
    });
  }, [chronologicalReceipts]);

  // Gather unique listing of purchased unhealthy items to suggest swaps
  const unhealthyProductInSights = useMemo(() => {
    const map: Record<string, Product> = {};
    receipts.forEach((r) => {
      r.items.forEach((item) => {
        if (!item.isHealthy) {
          map[item.name.toLowerCase().trim()] = item;
        }
      });
    });
    return Object.values(map);
  }, [receipts]);

  // Dynamic status feedback based on average score
  const scoreBadgeDesign = (score: number) => {
    if (score >= 8.0) return { bg: "bg-emerald-50 text-emerald-700", border: "border-emerald-200", text: "Excelente", advice: "Seu consumo doméstico familiar está no topo! Rica ingestão de antioxidantes, minerais e pratos funcionais. Continue assim para manter alta a imunidade geral!" };
    if (score >= 6.0) return { bg: "bg-teal-50 text-teal-800", border: "border-teal-200", text: "Regular e Saudável", advice: "Belo esforço familiar! Seu padrão alimentar está equilibrado, contudo, há espaço para reduzir as bolachas diárias ou refrescos químicos e cortá-los do orçamento." };
    if (score >= 4.0) return { bg: "bg-amber-50 text-amber-800", border: "border-amber-200", text: "Atenção: Moderado", advice: "Cuidado: Mais de um terço do seu armário contém açúcares refinados, embutidos e farinha branca. Suas defesas celulares podem sofrer impactos a longo prazo." };
    return { bg: "bg-rose-50 text-rose-800", border: "border-rose-200", text: "Alerta de Saúde", advice: "Alerta Crítico: Cesta repleta de comidas industrializadas pré-prontas. Você gasta muito com marcas de ultraprocessados sem valor nutricional. Recomenda-se cozinhar refeições simples do zero." };
  };

  const badge = scoreBadgeDesign(healthStats.avgScore);

  return (
    <div id="health-overview-container" className="space-y-6">

      {/* Main Scorecard Banner */}
      <div id="main-health-scorecard" className="bento-card relative overflow-hidden">
        <div className="absolute top-0 right-0 h-48 w-48 bg-emerald-50/20 rounded-full blur-2xl -mr-16 -mt-16" />
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-3">
            <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-slate-50 border border-slate-200 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
              <Activity className="h-3.5 w-3.5 text-emerald-500 animate-pulse" />
              <span>Avaliação do Perfil Familiar</span>
            </span>
            <h2 className="text-xl font-extrabold text-slate-800 tracking-tight leading-snug">O quão saudáveis estão sendo suas compras?</h2>
            <p className="text-xs text-slate-500 max-w-xl font-normal leading-relaxed">
              Mapeamos seu carrinho de mercado contra os índices do Guia Alimentar para a População Brasileira, pontuando a proporção de produtos in natura contra ultraprocessados industriais.
            </p>
          </div>

          {/* Central Score Wheel */}
          <div className="flex items-center space-x-4 shrink-0 bg-slate-50 p-4 rounded-2xl border border-slate-100">
            <div className="text-center">
              <span className="stat-label block mb-1">Score Geral</span>
              <div className="flex items-baseline justify-center">
                <span className="text-4xl font-extrabold text-slate-800 font-mono tracking-tighter">{healthStats.avgScore}</span>
                <span className="text-sm font-semibold text-slate-400 font-mono">/10</span>
              </div>
            </div>
            <div className="h-10 w-px bg-slate-200" />
            <div>
              <span className={`inline-block px-2.5 py-1 text-[11px] font-extrabold rounded-full ${badge.bg} border ${badge.border}`}>
                {badge.text}
              </span>
              <span className="block text-[9px] text-slate-500 font-medium mt-1">Média dos últimos {receipts.length} cupons</span>
            </div>
          </div>
        </div>

        {/* Dynamic Advice Text block */}
        <div className="mt-5 p-4 bg-emerald-50/15 border border-emerald-100/30 rounded-xl text-xs text-slate-600 leading-relaxed font-normal">
          <span className="font-bold text-slate-800">Dicas da Inteligência de Saúde: </span>
          {badge.advice}
        </div>
      </div>

      {/* Comparative Charts Row */}
      <div id="health-charts-row" className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Chart 1: Expenditure & Health Score */}
        <div id="progression-chart-box" className="bento-card">
          <div className="mb-4">
            <span className="stat-label block">Sincronismo Histórico</span>
            <h3 className="text-sm font-extrabold text-slate-800 tracking-tight flex items-center space-x-2">
              <Heart className="h-4.5 w-4.5 text-rose-500" />
              <span>Gastos Globais versus Score de Saúde</span>
            </h3>
            <p className="text-[11px] text-slate-500 font-normal mt-0.5">Mostra se a saúde nutricional aumentou enquanto você reduziu ou otimizou os gastos.</p>
          </div>

          <div className="h-72 w-full font-mono text-[10px]">
            {chartProgressData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartProgressData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" stroke="#94a3b8" tickLine={false} />
                  <YAxis yAxisId="left" stroke="#94a3b8" label={{ value: "Gasto (R$)", angle: -90, position: "insideLeft", style: { textAnchor: "middle", fill: "#64748b" } }} tickLine={false} />
                  <YAxis yAxisId="right" orientation="right" domain={[0, 10]} stroke="#10b981" label={{ value: "Score Saúde", angle: 90, position: "insideRight", style: { textAnchor: "middle", fill: "#10b981" } }} tickLine={false} />
                  <Tooltip contentStyle={{ fontSize: "11px", borderRadius: "12px", border: "1px solid #f1f5f9" }} />
                  <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "10px" }} />
                  <Bar yAxisId="left" dataKey="Gasto de Supermercado (R$)" fill="#0f172a" radius={[4, 4, 0, 0]} barSize={36} opacity={0.6} />
                  <Line yAxisId="right" type="monotone" dataKey="Score de Saúde (0-10)" stroke="#10b981" strokeWidth={3} dot={{ r: 5 }} />
                </ComposedChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 font-semibold">Sem dados de comparação suficientes</div>
            )}
          </div>
        </div>

        {/* Chart 2: Category Breakdown Area */}
        <div id="category-breakdown-chart-box" className="bento-card">
          <div className="mb-4">
            <span className="stat-label block">Fatia de Gastos</span>
            <h3 className="text-sm font-extrabold text-slate-800 tracking-tight flex items-center space-x-2">
              <Activity className="h-4.5 w-4.5 text-emerald-600" />
              <span>Custo por Categoria ao Longo do Tempo</span>
            </h3>
            <p className="text-[11px] text-slate-500 font-normal mt-0.5">Mapeamento empírico de qual setor do mercado está dominando seu fluxo de caixa quinzenal/mensal.</p>
          </div>

          <div className="h-72 w-full font-mono text-[10px]">
            {categoryChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={categoryChartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" stroke="#94a3b8" tickLine={false} />
                  <YAxis stroke="#94a3b8" tickLine={false} />
                  <Tooltip contentStyle={{ fontSize: "11px", borderRadius: "12px", border: "1px solid #f1f5f9" }} />
                  <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "10px" }} />
                  <Area type="monotone" dataKey="Frutas e Vegetais" stackId="1" stroke="#34d399" fill="#10b981" opacity={0.5} />
                  <Area type="monotone" dataKey="Carnes e Peixes" stackId="1" stroke="#fb7185" fill="#f43f5e" opacity={0.5} />
                  <Area type="monotone" dataKey="Padaria e Grãos" stackId="1" stroke="#fbbf24" fill="#d97706" opacity={0.5} />
                  <Area type="monotone" dataKey="Ultraprocessados e Doces" stackId="1" stroke="#a855f7" fill="#c084fc" opacity={0.5} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 font-semibold">Registre comprovantes para gerar tendências de categoria</div>
            )}
          </div>
        </div>

      </div>

      {/* Unhealthy items warning & substitutions panel */}
      <div id="unhealthy-substitutions-panel" className="bento-card">
        <span className="stat-label block">Prevenção e Custos</span>
        <h3 className="text-sm font-extrabold text-slate-800 tracking-tight flex items-center space-x-2 mb-2">
          <AlertTriangle className="h-4.5 w-4.5 text-amber-500 animate-bounce" />
          <span>Alimentos que Você Deve Minimizar nas Próximas Compras</span>
        </h3>
        <p className="text-xs text-slate-500 mb-5 max-w-2xl font-normal leading-relaxed">
          Sua IA analisou itens industriais prejudiciais detectados no seu histórico e propõe substituições mais ricas nutricionalmente e mais baratas para salvar as taxas biológicas do seu corpo e poupar seu bolso!
        </p>

        {unhealthyProductInSights.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {unhealthyProductInSights.map((prod, index) => (
              <div key={index} className="border border-slate-200 rounded-xl p-4 space-y-4 bg-slate-50/20">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-xs font-bold text-slate-800 tracking-tight block">{prod.name}</span>
                    <span className="text-[10px] text-slate-500 font-semibold">{prod.category} • Preço: R$ {prod.price.toFixed(2)}</span>
                  </div>
                  <span className="pill-red uppercase tracking-wider">
                    Evitar
                  </span>
                </div>

                <div className="p-3 bg-white border border-slate-200 rounded-lg text-xs leading-relaxed text-slate-600 font-normal">
                  <span className="font-bold text-rose-700 block mb-0.5">Por que evitar:</span>
                  {prod.unhealthyReason || "Contém calorias vazias, alta taxa de conservantes e sódio, elevando gorduras saturas nocivas."}
                </div>

                {prod.healthyReplacement ? (
                  <div className="p-3 bg-emerald-50/40 border border-emerald-100 rounded-lg space-y-2">
                    <span className="stat-label block text-[10px] !m-0">Troca Inteligente Recomendada pela IA</span>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800">{prod.healthyReplacement.name}</span>
                      <span className="pill-green">
                        Est: R$ {prod.healthyReplacement.priceEstimate.toFixed(2)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 font-normal leading-relaxed italic">
                      "{prod.healthyReplacement.nutritionBenefit}"
                    </p>
                  </div>
                ) : (
                  <div className="p-3 bg-emerald-55 border border-emerald-100/50 rounded-lg text-[11px] text-slate-600 font-normal">
                    <span className="font-bold text-emerald-800 block">Dica de saúde alternativa:</span>
                    Substitua por frutas frescas de época correspondentes ou cozidos caseiros livres de açúcares/conservantes químicos.
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="py-12 text-center border-2 border-dashed border-emerald-100 bg-emerald-50/20 rounded-xl space-y-3">
            <ShieldCheck className="h-8 w-8 text-emerald-600 mx-auto" />
            <h4 className="text-sm font-bold text-slate-800">Cesta Perfeitamente Limpa!</h4>
            <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
              Incrível! Não localizamos alimentos ultraprocessados ou prejudiciais na base escolar de dados. Sua saúde agradece por este cardápio limpo.
            </p>
          </div>
        )}
      </div>

    </div>
  );
}
