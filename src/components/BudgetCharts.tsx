import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BarChart3,
  PieChart,
  TrendingDown,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  DollarSign,
  Layers,
} from 'lucide-react';
import { CategorySummaryItem, GroupSummaryItem } from '../types';
import { formatCurrency } from '../services/calculationService';

interface BudgetChartsProps {
  categorySummaries: CategorySummaryItem[];
  groupSummaries: GroupSummaryItem[];
  totalBudget: number;
  totalActual: number;
  currencySymbol: string;
}

export const BudgetCharts: React.FC<BudgetChartsProps> = ({
  categorySummaries,
  groupSummaries,
  totalBudget,
  totalActual,
  currencySymbol,
}) => {
  const { t, i18n } = useTranslation();
  const isPt = i18n.language.startsWith('pt');

  const [displayMode, setDisplayMode] = useState<'all' | 'top'>('all');
  const [activeChartTab, setActiveChartTab] = useState<'bars' | 'donut'>('bars');

  // Sort summaries
  const sortedSummaries = [...categorySummaries].sort(
    (a, b) => Math.max(b.budget, b.cost) - Math.max(a.budget, a.cost)
  );

  const displayedCategories = displayMode === 'top' ? sortedSummaries.slice(0, 6) : sortedSummaries;

  // Max value for scaling bars
  const maxCategoryVal = Math.max(
    ...categorySummaries.map((c) => Math.max(c.budget, c.cost)),
    1000
  );

  // Over budget vs under budget counts
  const overBudgetCats = categorySummaries.filter((c) => c.cost > c.budget && c.budget > 0);
  const underBudgetCats = categorySummaries.filter((c) => c.cost <= c.budget);

  // Group Donut Calculations
  const groupColors = ['#2563eb', '#0d9488', '#f59e0b', '#8b5cf6'];
  const totalGroupCost = groupSummaries.reduce((sum, g) => sum + g.cost, 0) || 1;

  let cumulativePercent = 0;
  const donutSegments = groupSummaries.map((group, index) => {
    const percent = (group.cost / totalGroupCost) * 100;
    const strokeDasharray = `${percent} ${100 - percent}`;
    const strokeDashoffset = -cumulativePercent;
    cumulativePercent += percent;
    return {
      ...group,
      percent,
      strokeDasharray,
      strokeDashoffset,
      color: groupColors[index % groupColors.length],
    };
  });

  return (
    <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200/90 dark:border-slate-700/80 p-5 sm:p-7 shadow-xs space-y-6 transition-colors">
      {/* Header and Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-700/60 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400">
              <BarChart3 className="w-4 h-4" />
            </span>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
              {isPt ? 'Análise Visual de Orçamento & Gastos' : 'Interactive Budget & Spend Analytics'}
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isPt
              ? 'Comparativo visual entre orçamento previsto e custo real por categoria e grupo'
              : 'Visual comparison of proposed budget vs. actual cost across categories and trade groups'}
          </p>
        </div>

        {/* Tab Pills */}
        <div className="flex items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-700/60 border border-slate-200/60 dark:border-slate-600/60 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveChartTab('bars')}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                activeChartTab === 'bars'
                  ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>{isPt ? 'Comparativo' : 'Trade Bars'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveChartTab('donut')}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                activeChartTab === 'donut'
                  ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <PieChart className="w-3.5 h-3.5" />
              <span>{isPt ? 'Grupos (Donut)' : 'Spend Donut'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Highlights Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-750/50 border border-slate-200/60 dark:border-slate-700 text-xs">
          <span className="text-slate-400 uppercase text-2xs font-semibold block">
            {isPt ? 'Orçamento Total' : 'Proposed Budget'}
          </span>
          <span className="text-base font-bold text-slate-900 dark:text-white font-mono">
            {formatCurrency(totalBudget, currencySymbol)}
          </span>
        </div>
        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-750/50 border border-slate-200/60 dark:border-slate-700 text-xs">
          <span className="text-slate-400 uppercase text-2xs font-semibold block">
            {isPt ? 'Custo Real Total' : 'Total Actual Cost'}
          </span>
          <span className="text-base font-bold text-blue-600 dark:text-blue-400 font-mono">
            {formatCurrency(totalActual, currencySymbol)}
          </span>
        </div>
        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-750/50 border border-slate-200/60 dark:border-slate-700 text-xs">
          <span className="text-slate-400 uppercase text-2xs font-semibold block">
            {isPt ? 'Dentro do Limite' : 'Under Budget'}
          </span>
          <span className="text-base font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-mono">
            <CheckCircle2 className="w-4 h-4" />
            <span>{underBudgetCats.length} {isPt ? 'áreas' : 'trades'}</span>
          </span>
        </div>
        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-750/50 border border-slate-200/60 dark:border-slate-700 text-xs">
          <span className="text-slate-400 uppercase text-2xs font-semibold block">
            {isPt ? 'Excesso / Alerta' : 'Overrun Alert'}
          </span>
          <span
            className={`text-base font-bold flex items-center gap-1 font-mono ${
              overBudgetCats.length > 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {overBudgetCats.length > 0 ? (
              <>
                <AlertTriangle className="w-4 h-4 text-rose-500 animate-pulse" />
                <span>{overBudgetCats.length} {isPt ? 'áreas excedidas' : 'over budget'}</span>
              </>
            ) : (
              <span>0 (All On Track)</span>
            )}
          </span>
        </div>
      </div>

      {/* View 1: Category Comparison Bars */}
      {activeChartTab === 'bars' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-blue-500 inline-block" />
                <span>{isPt ? 'Orçado (Previsto)' : 'Proposed Budget'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-indigo-600 inline-block" />
                <span>{isPt ? 'Gasto Real (Actual)' : 'Actual Cost'}</span>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setDisplayMode('all')}
                className={`px-2 py-1 rounded text-2xs font-semibold ${
                  displayMode === 'all'
                    ? 'bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                {isPt ? 'Todas as 11' : 'All 11 Trades'}
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('top')}
                className={`px-2 py-1 rounded text-2xs font-semibold ${
                  displayMode === 'top'
                    ? 'bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                {isPt ? 'Top 6 Gastos' : 'Top 6 Spenders'}
              </button>
            </div>
          </div>

          <div className="space-y-3.5 pt-1">
            {displayedCategories.map((cat) => {
              const budgetPercent = Math.min(100, Math.round((cat.budget / maxCategoryVal) * 100));
              const costPercent = Math.min(100, Math.round((cat.cost / maxCategoryVal) * 100));
              const isOver = cat.cost > cat.budget && cat.budget > 0;
              const variance = cat.budget - cat.cost;

              return (
                <div key={cat.id} className="space-y-1 group">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-800 dark:text-slate-200 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {isPt ? cat.namePt : cat.name}
                    </span>
                    <div className="flex items-center gap-2 font-mono text-2xs">
                      <span className="text-slate-500 dark:text-slate-400">
                        {formatCurrency(cat.cost, currencySymbol)} / {formatCurrency(cat.budget, currencySymbol)}
                      </span>
                      {isOver ? (
                        <span className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300 font-bold">
                          +{formatCurrency(Math.abs(variance), currencySymbol)}
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 font-bold">
                          -{formatCurrency(variance, currencySymbol)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Dual Bar Track */}
                  <div className="space-y-1 bg-slate-100 dark:bg-slate-700/50 p-1.5 rounded-xl">
                    {/* Budget bar */}
                    <div className="w-full bg-slate-200/70 dark:bg-slate-600/50 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-blue-500 h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.max(2, budgetPercent)}%` }}
                        title={`Budget: ${formatCurrency(cat.budget, currencySymbol)}`}
                      />
                    </div>
                    {/* Actual Cost bar */}
                    <div className="w-full bg-slate-200/70 dark:bg-slate-600/50 rounded-full h-2 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isOver ? 'bg-rose-500' : 'bg-indigo-600 dark:bg-indigo-400'
                        }`}
                        style={{ width: `${Math.max(2, costPercent)}%` }}
                        title={`Actual Cost: ${formatCurrency(cat.cost, currencySymbol)}`}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* View 2: Group Spend Donut */}
      {activeChartTab === 'donut' && (
        <div className="flex flex-col md:flex-row items-center justify-around gap-6 py-2">
          {/* SVG Donut */}
          <div className="relative w-52 h-52 shrink-0">
            <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
              {/* Background circle */}
              <circle
                cx="18"
                cy="18"
                r="15.91549430918954"
                fill="transparent"
                stroke="currentColor"
                strokeWidth="3.2"
                className="text-slate-100 dark:text-slate-700"
              />
              {/* Segments */}
              {donutSegments.map((seg, i) => (
                <circle
                  key={seg.name}
                  cx="18"
                  cy="18"
                  r="15.91549430918954"
                  fill="transparent"
                  stroke={seg.color}
                  strokeWidth="3.4"
                  strokeDasharray={seg.strokeDasharray}
                  strokeDashoffset={seg.strokeDashoffset}
                  className="transition-all duration-500 hover:opacity-80"
                />
              ))}
            </svg>
            {/* Center Text */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="text-2xs uppercase tracking-wider text-slate-400 font-semibold">
                {isPt ? 'Gasto Total' : 'Total Spend'}
              </span>
              <span className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white font-mono">
                {formatCurrency(totalActual, currencySymbol)}
              </span>
            </div>
          </div>

          {/* Group Breakdown Legend */}
          <div className="w-full max-w-sm space-y-3">
            {donutSegments.map((seg) => (
              <div
                key={seg.name}
                className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-750/50 border border-slate-200/60 dark:border-slate-700 flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-3.5 h-3.5 rounded-md shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-white block">
                      {isPt ? seg.namePt : seg.name}
                    </span>
                    <span className="text-2xs text-slate-400 font-mono">
                      {seg.percent.toFixed(1)}% of total actual
                    </span>
                  </div>
                </div>

                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {formatCurrency(seg.cost, currencySymbol)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
