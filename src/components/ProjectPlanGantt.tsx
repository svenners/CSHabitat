import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, AlertTriangle, Layers, Eye, EyeOff } from 'lucide-react';
import { ProjectPlan, Task } from '../types';
import { formatCurrency } from '../services/calculationService';

interface ProjectPlanGanttProps {
  plan: ProjectPlan;
  tasks: Task[];
  isPt: boolean;
  currencySymbol: string;
  onSelectPhase: (phaseId: string) => void;
  onOpenTask?: (task: Task) => void;
}

const MS_PER_DAY = 1000 * 60 * 60 * 24;

function parseLocalDate(dateStr?: string): Date | null {
  if (!dateStr) return null;
  const parts = dateStr.split('T')[0].split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export const ProjectPlanGantt: React.FC<ProjectPlanGanttProps> = ({
  plan,
  tasks,
  isPt,
  currencySymbol,
  onSelectPhase,
  onOpenTask,
}) => {
  const [showDatedTasks, setShowDatedTasks] = useState(true);

  const {
    minTime,
    totalSpanMs,
    monthSegments,
    todayPct,
    todayStart,
    datedTasksCount,
  } = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    let minD = parseLocalDate(plan.startDate) || today;
    let maxD = parseLocalDate(plan.targetCompletionDate) || new Date(minD.getTime() + 90 * MS_PER_DAY);

    for (const p of plan.phases) {
      const ps = parseLocalDate(p.startDate);
      const pe = parseLocalDate(p.endDate);
      if (ps && ps < minD) minD = ps;
      if (pe && pe > maxD) maxD = pe;
    }

    let datedCount = 0;
    for (const t of tasks) {
      const ts = parseLocalDate(t.startDate);
      const te = parseLocalDate(t.targetDate);
      if (ts || te) datedCount++;
      if (ts && ts < minD) minD = ts;
      if (te && te > maxD) maxD = te;
    }

    // Add slight padding on the right so final labels breathe
    const paddedMax = new Date(maxD.getTime() + 7 * MS_PER_DAY);
    const minT = minD.getTime();
    const span = Math.max(paddedMax.getTime() - minT, 14 * MS_PER_DAY);

    // Build calendar month segments for the timeline header
    const months: { label: string; leftPct: number; widthPct: number }[] = [];
    let cursor = new Date(minD.getFullYear(), minD.getMonth(), 1);
    while (cursor.getTime() < paddedMax.getTime()) {
      const nextMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
      const segStart = Math.max(cursor.getTime(), minT);
      const segEnd = Math.min(nextMonth.getTime(), minT + span);
      if (segEnd > segStart) {
        months.push({
          label: cursor.toLocaleDateString(isPt ? 'pt-PT' : 'en-GB', {
            month: 'short',
            year: '2-digit',
          }),
          leftPct: ((segStart - minT) / span) * 100,
          widthPct: ((segEnd - segStart) / span) * 100,
        });
      }
      cursor = nextMonth;
    }

    const tPct =
      today.getTime() >= minT && today.getTime() <= minT + span
        ? ((today.getTime() - minT) / span) * 100
        : null;

    return {
      minTime: minT,
      totalSpanMs: span,
      monthSegments: months,
      todayPct: tPct,
      todayStart: today,
      datedTasksCount: datedCount,
    };
  }, [plan, tasks, isPt]);

  const formatShort = (d: Date) =>
    d.toLocaleDateString(isPt ? 'pt-PT' : 'en-GB', { day: 'numeric', month: 'short' });

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
      {/* Header & Legend */}
      <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200/80 text-blue-600 flex items-center justify-center shrink-0">
            <Calendar className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">
              {isPt ? 'Visualização Gantt do Cronograma' : 'Project Plan Gantt Visualization'}
            </h2>
            <p className="text-2xs sm:text-xs text-slate-500">
              {isPt
                ? 'Clique em qualquer barra de fase para abrir os detalhes ou numa tarefa para editar.'
                : 'Click any phase bar to jump to its details, or click a task bar to inspect it.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-2xs font-semibold">
          {/* Legend */}
          <div className="flex flex-wrap items-center gap-2.5 text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
              {isPt ? 'Concluída' : 'Completed'}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-blue-600" />
              {isPt ? 'Em Curso' : 'In Progress'}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-red-600" />
              {isPt ? 'Em Atraso' : 'Overdue'}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-slate-400" />
              {isPt ? 'Pendente' : 'Pending'}
            </span>
            <span className="inline-flex items-center gap-0.5">
              <span className="text-red-600 font-extrabold text-xs leading-none">*</span>
              {isPt ? 'Crítica' : 'Critical'}
            </span>
            {todayPct !== null && (
              <span className="inline-flex items-center gap-1 text-red-600">
                <span className="w-0.5 h-3 bg-red-500" />
                {isPt ? 'Hoje' : 'Today'}
              </span>
            )}
          </div>

          {datedTasksCount > 0 && (
            <button
              type="button"
              onClick={() => setShowDatedTasks((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-2xs font-semibold transition-colors ${
                showDatedTasks
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {showDatedTasks ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              <span>
                {isPt ? `Tarefas com Data (${datedTasksCount})` : `Dated Tasks (${datedTasksCount})`}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Gantt Chart Area */}
      <div className="overflow-x-auto">
        <div className="min-w-[740px]">
          {/* Month Header Row */}
          <div className="flex border-b border-slate-200 bg-slate-50/90 text-2xs font-bold text-slate-500 uppercase tracking-wider">
            <div className="w-56 sm:w-64 shrink-0 px-4 py-2.5 border-r border-slate-200 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-slate-400" />
              <span>{isPt ? 'Fase / Atividade' : 'Phase / Activity'}</span>
            </div>
            <div className="flex-1 relative h-9">
              {monthSegments.map((seg, idx) => (
                <div
                  key={idx}
                  style={{ left: `${seg.leftPct}%`, width: `${seg.widthPct}%` }}
                  className="absolute top-0 bottom-0 border-r border-slate-200/80 px-2 flex items-center overflow-hidden whitespace-nowrap"
                >
                  <span className="truncate">{seg.label}</span>
                </div>
              ))}
              {todayPct !== null && (
                <div
                  style={{ left: `${todayPct}%` }}
                  className="absolute top-0 bottom-0 z-20 pointer-events-none"
                >
                  <span className="inline-block -translate-x-1/2 mt-1 px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-bold shadow-xs">
                    {isPt ? 'Hoje' : 'Today'}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Phase Rows */}
          <div className="divide-y divide-slate-100 relative">
            {plan.phases.map((phase) => {
              const pStart = parseLocalDate(phase.startDate);
              const pEnd = parseLocalDate(phase.endDate);
              if (!pStart || !pEnd) return null;

              const leftPct = Math.max(0, ((pStart.getTime() - minTime) / totalSpanMs) * 100);
              const rawWidthPct = ((Math.max(pEnd.getTime() - pStart.getTime(), MS_PER_DAY)) / totalSpanMs) * 100;
              const widthPct = Math.min(100 - leftPct, Math.max(2.5, rawWidthPct));

              const isOverdue = phase.status !== 'completed' && pEnd < todayStart;
              const phaseTasks = tasks.filter(
                (t) => t.phaseId === phase.id || (!t.phaseId && phase.taskIds.includes(t.id))
              );
              const datedPhaseTasks = phaseTasks.filter((t) => t.startDate || t.targetDate);
              const phaseCost = phaseTasks.reduce((sum, t) => sum + (t.actualCost || t.estimatedBudget || 0), 0);

              const barGradient =
                phase.status === 'completed'
                  ? 'from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700'
                  : isOverdue
                  ? 'from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700'
                  : phase.status === 'in_progress'
                  ? 'from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700'
                  : 'from-slate-400 to-slate-500 hover:from-slate-500 hover:to-slate-600';

              const phaseTitle = isPt ? phase.namePt : phase.name;

              return (
                <div key={phase.id} className="group">
                  {/* Main Phase Row */}
                  <div className="flex items-center hover:bg-slate-50/80 transition-colors">
                    <button
                      type="button"
                      onClick={() => onSelectPhase(phase.id)}
                      className="w-56 sm:w-64 shrink-0 px-4 py-2.5 border-r border-slate-100 text-left flex items-center gap-2 min-w-0"
                      title={phaseTitle}
                    >
                      <span
                        className={`w-5 h-5 rounded-md text-[10px] font-bold flex items-center justify-center shrink-0 ${
                          phase.status === 'completed'
                            ? 'bg-emerald-100 text-emerald-700'
                            : isOverdue
                            ? 'bg-rose-100 text-rose-700'
                            : phase.status === 'in_progress'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {phase.phaseNumber}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800 truncate group-hover:text-blue-700 transition-colors">
                          {phaseTitle}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate">
                          {formatShort(pStart)} – {formatShort(pEnd)} • {phaseTasks.length}{' '}
                          {isPt ? 'tarefas' : 'tasks'}
                        </p>
                      </div>
                    </button>

                    {/* Timeline Track */}
                    <div className="flex-1 relative h-12">
                      {/* Month gridlines */}
                      {monthSegments.map((seg, idx) => (
                        <div
                          key={idx}
                          style={{ left: `${seg.leftPct}%`, width: `${seg.widthPct}%` }}
                          className="absolute top-0 bottom-0 border-r border-slate-100 pointer-events-none"
                        />
                      ))}

                      {/* Today line */}
                      {todayPct !== null && (
                        <div
                          style={{ left: `${todayPct}%` }}
                          className="absolute top-0 bottom-0 w-px bg-rose-500/80 z-10 pointer-events-none"
                        />
                      )}

                      {/* Phase Gantt Bar */}
                      <button
                        type="button"
                        onClick={() => onSelectPhase(phase.id)}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        className={`absolute top-2.5 h-7 rounded-lg bg-gradient-to-r ${barGradient} text-white px-2 flex items-center justify-between gap-1 shadow-xs transition-all cursor-pointer z-10 overflow-hidden`}
                        title={`${phaseTitle}\n${formatShort(pStart)} → ${formatShort(pEnd)} (${phase.durationWeeks} ${isPt ? 'sem' : 'wks'})\n${phaseTasks.length} ${isPt ? 'tarefas' : 'tasks'} • ${formatCurrency(phaseCost, currencySymbol)}`}
                      >
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold truncate">
                          {phase.status === 'completed' ? (
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                          ) : isOverdue ? (
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                          ) : (
                            <Clock className="w-3 h-3 shrink-0" />
                          )}
                          <span className="truncate">
                            {phase.durationWeeks}
                            {isPt ? 's' : 'w'}
                          </span>
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Nested Dated Task Bars */}
                  {showDatedTasks && datedPhaseTasks.length > 0 && (
                    <div className="bg-slate-50/40 divide-y divide-slate-100/80">
                      {datedPhaseTasks.map((tItem) => {
                        const tStart = parseLocalDate(tItem.startDate) || parseLocalDate(tItem.targetDate);
                        const tEnd = parseLocalDate(tItem.targetDate) || parseLocalDate(tItem.startDate);
                        if (!tStart || !tEnd) return null;

                        const tLeft = Math.max(0, ((tStart.getTime() - minTime) / totalSpanMs) * 100);
                        const tSpan = Math.max(tEnd.getTime() - tStart.getTime(), MS_PER_DAY);
                        const tWidth = Math.min(100 - tLeft, Math.max(1.8, (tSpan / totalSpanMs) * 100));

                        const tOverdue = tItem.status !== 'Completed' && tEnd < todayStart;
                        const tCritical = Boolean(tItem.isCritical || tItem.priority === 'critical');
                        const predCount = tItem.predecessorIds?.length || 0;
                        const succCount = tItem.successorIds?.length || 0;
                        const tTitle = isPt
                          ? tItem.taskName.pt || tItem.taskName.en
                          : tItem.taskName.en || tItem.taskName.pt;

                        const taskColor =
                          tItem.status === 'Completed'
                            ? 'bg-emerald-400/90 hover:bg-emerald-500'
                            : tOverdue
                            ? 'bg-red-600 hover:bg-red-700'
                            : tItem.status === 'In Progress'
                            ? 'bg-sky-500/90 hover:bg-sky-600'
                            : 'bg-indigo-400/80 hover:bg-indigo-500';

                        const depTooltip =
                          predCount > 0 || succCount > 0
                            ? `\n${isPt ? 'Dependências' : 'Dependencies'}: ${predCount} ${isPt ? 'pred' : 'pred'} / ${succCount} ${isPt ? 'suc' : 'succ'}`
                            : '';

                        return (
                          <div key={tItem.id} className="flex items-center hover:bg-blue-50/30 transition-colors">
                            <button
                              type="button"
                              onClick={() => onOpenTask?.(tItem)}
                              className="w-56 sm:w-64 shrink-0 pl-10 pr-4 py-1.5 border-r border-slate-100 text-left min-w-0 flex items-center gap-0.5"
                              title={`${tTitle}${tCritical ? (isPt ? ' (Crítica)' : ' (Critical)') : ''}`}
                            >
                              <p
                                className={`text-[11px] truncate hover:text-blue-600 ${
                                  tOverdue ? 'font-semibold text-red-600' : 'font-medium text-slate-600'
                                }`}
                              >
                                ↳ {tTitle}
                              </p>
                              {tCritical && (
                                <span
                                  className="text-red-600 font-bold text-xs leading-none shrink-0"
                                  title={isPt ? 'Tarefa Crítica (Rota Crítica)' : 'Critical Path Task'}
                                >
                                  *
                                </span>
                              )}
                            </button>
                            <div className="flex-1 relative h-7">
                              {monthSegments.map((seg, idx) => (
                                <div
                                  key={idx}
                                  style={{ left: `${seg.leftPct}%`, width: `${seg.widthPct}%` }}
                                  className="absolute top-0 bottom-0 border-r border-slate-100 pointer-events-none"
                                />
                              ))}
                              {todayPct !== null && (
                                <div
                                  style={{ left: `${todayPct}%` }}
                                  className="absolute top-0 bottom-0 w-px bg-red-500/60 z-10 pointer-events-none"
                                />
                              )}
                              <button
                                type="button"
                                onClick={() => onOpenTask?.(tItem)}
                                style={{ left: `${tLeft}%`, width: `${tWidth}%` }}
                                className={`absolute top-1.5 h-4 rounded-md ${taskColor} text-white px-1.5 flex items-center text-[9px] font-semibold shadow-2xs transition-colors cursor-pointer z-10 overflow-hidden`}
                                title={`${tTitle}${tCritical ? (isPt ? ' [CRÍTICA]' : ' [CRITICAL]') : ''}${tOverdue ? (isPt ? ' [EM ATRASO]' : ' [OVERDUE]') : ''}\n${formatShort(tStart)} → ${formatShort(tEnd)} (${tItem.status || 'Not Started'})${depTooltip}`}
                              >
                                <span className="truncate">
                                  {tTitle}
                                  {tCritical && (
                                    <span className={tOverdue ? 'text-white font-extrabold' : 'text-red-300 font-extrabold'}>
                                      *
                                    </span>
                                  )}
                                </span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
