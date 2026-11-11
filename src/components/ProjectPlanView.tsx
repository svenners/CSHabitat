import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  MapPin,
  Building,
  Layers,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  ExternalLink,
  Hammer,
  Eye,
  Maximize2,
  X,
  Sparkles,
  ArrowRight,
  TrendingUp,
  SlidersHorizontal,
  Home
} from 'lucide-react';
import { Property, Task, ProjectPlan, ProjectPlanPhase } from '../types';
import { generateDefaultProjectPlan } from '../services/projectPlanService';
import { formatCurrency } from '../services/calculationService';

interface ProjectPlanViewProps {
  property: Property;
  tasks: Task[];
  onOpenAttachments: (task: Task) => void;
}

export const ProjectPlanView: React.FC<ProjectPlanViewProps> = ({
  property,
  tasks,
  onOpenAttachments,
}) => {
  const { t, i18n } = useTranslation();
  const isPt = i18n.language.startsWith('pt');

  // Initialize or generate project plan based on property size, rooms, tasks & floorplan
  const [plan, setPlan] = useState<ProjectPlan>(() => {
    return generateDefaultProjectPlan(property, tasks);
  });

  const [expandedPhases, setExpandedPhases] = useState<Record<string, boolean>>({
    'phase-1': true,
    'phase-2': true,
  });

  const [isFloorplanModalOpen, setIsFloorplanModalOpen] = useState(false);
  const [filterPhaseStatus, setFilterPhaseStatus] = useState<string>('all');

  const togglePhase = (phaseId: string) => {
    setExpandedPhases((prev) => ({ ...prev, [phaseId]: !prev[phaseId] }));
  };

  // Re-generate or optimize plan
  const handleRegenerate = () => {
    const updated = generateDefaultProjectPlan(property, tasks);
    setPlan(updated);
  };

  // Update phase status
  const handleTogglePhaseStatus = (phaseId: string) => {
    setPlan((prev) => {
      const nextPhases = prev.phases.map((p) => {
        if (p.id !== phaseId) return p;
        const nextStatus: 'pending' | 'in_progress' | 'completed' =
          p.status === 'completed' ? 'pending' : p.status === 'in_progress' ? 'completed' : 'in_progress';
        return { ...p, status: nextStatus };
      });
      return { ...prev, phases: nextPhases };
    });
  };

  const completedPhasesCount = plan.phases.filter((p) => p.status === 'completed').length;
  const overallProgressPercent = Math.round((completedPhasesCount / plan.phases.length) * 100);

  const filteredPhases = plan.phases.filter((p) => {
    if (filterPhaseStatus === 'all') return true;
    return p.status === filterPhaseStatus;
  });

  return (
    <div className="space-y-7 pb-20">
      {/* 1. Project Plan Executive Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-slate-700/60 relative overflow-hidden">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-80 h-80 rounded-full bg-blue-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-300 text-xs font-semibold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Automated Phasing & Trade Schedule</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
              {property.projectName}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-blue-400 shrink-0" />
              <span>{property.projectAddress}</span>
            </p>
          </div>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/15 text-xs">
            <div>
              <span className="text-slate-400 uppercase text-2xs font-semibold block">
                {isPt ? 'Área Total' : 'Total Size'}
              </span>
              <span className="text-base sm:text-lg font-bold text-white font-mono">
                {property.totalSize || 300} {property.sizeUnit || 'm²'}
              </span>
            </div>

            <div>
              <span className="text-slate-400 uppercase text-2xs font-semibold block">
                {isPt ? 'Divisões' : 'Configured Rooms'}
              </span>
              <span className="text-base sm:text-lg font-bold text-white font-mono">
                {property.rooms?.length || 8} {isPt ? 'divisões' : 'rooms'}
              </span>
            </div>

            <div>
              <span className="text-slate-400 uppercase text-2xs font-semibold block">
                {isPt ? 'Duração Est.' : 'Est. Duration'}
              </span>
              <span className="text-base sm:text-lg font-bold text-blue-300 font-mono">
                {plan.totalEstimatedWeeks} {isPt ? 'semanas' : 'weeks'}
              </span>
            </div>

            <div>
              <span className="text-slate-400 uppercase text-2xs font-semibold block">
                {isPt ? 'Conclusão Alvo' : 'Target Date'}
              </span>
              <span className="text-base sm:text-lg font-bold text-emerald-300 font-mono">
                {new Date(plan.targetCompletionDate).toLocaleDateString()}
              </span>
            </div>
          </div>
        </div>

        {/* Action Controls & Floorplan Button */}
        <div className="mt-6 pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {property.floorplanUrl && (
              <button
                onClick={() => setIsFloorplanModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600/80 hover:bg-blue-600 text-white text-xs font-semibold shadow-xs transition-colors border border-blue-400/30"
              >
                <Eye className="w-4 h-4" />
                <span>{isPt ? 'Ver Planta Arquitetónica' : 'Inspect Floorplan Blueprint'}</span>
              </button>
            )}

            <button
              onClick={handleRegenerate}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors border border-white/20"
              title="Recalculate timeline based on current tasks, size, and rooms"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{isPt ? 'Otimizar / Recalcular Cronograma' : 'Optimize Schedule'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-300 font-medium">
              Progress: <strong className="text-white">{overallProgressPercent}%</strong> ({completedPhasesCount}/{plan.phases.length} phases)
            </span>
            <div className="w-24 sm:w-32 bg-slate-700/80 rounded-full h-2 overflow-hidden">
              <div
                className="bg-emerald-400 h-full rounded-full transition-all duration-500"
                style={{ width: `${overallProgressPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2. Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-blue-600" />
          <h2 className="text-sm sm:text-base font-bold text-slate-900">
            {isPt ? 'Fases Construtivas e Cronograma' : 'Sequential Phases & Gantt Breakdown'}
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setFilterPhaseStatus('all')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
              filterPhaseStatus === 'all'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All Phases (10)
          </button>
          <button
            onClick={() => setFilterPhaseStatus('completed')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
              filterPhaseStatus === 'completed'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Completed ({completedPhasesCount})
          </button>
          <button
            onClick={() => setFilterPhaseStatus('in_progress')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
              filterPhaseStatus === 'in_progress'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            In Progress
          </button>
        </div>
      </div>

      {/* 3. Phased Timeline Cards */}
      <div className="space-y-4">
        {filteredPhases.map((phase) => {
          const isExpanded = Boolean(expandedPhases[phase.id]);
          const phaseTasks = tasks.filter((t) => phase.taskIds.includes(t.id));
          const phaseTotalCost = phaseTasks.reduce((sum, t) => sum + (t.actualCost || 0), 0);
          const phaseBudget = phaseTasks.reduce((sum, t) => sum + (t.estimatedBudget || 0), 0);

          return (
            <div
              key={phase.id}
              className={`bg-white rounded-2xl border transition-all shadow-xs overflow-hidden ${
                phase.status === 'completed'
                  ? 'border-emerald-200'
                  : phase.status === 'in_progress'
                  ? 'border-blue-300 ring-1 ring-blue-500/20'
                  : 'border-slate-200/90'
              }`}
            >
              {/* Phase Header */}
              <div
                onClick={() => togglePhase(phase.id)}
                className="p-5 sm:p-6 cursor-pointer hover:bg-slate-50/70 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-4 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-sm shrink-0 shadow-2xs ${
                      phase.status === 'completed'
                        ? 'bg-emerald-100 text-emerald-800'
                        : phase.status === 'in_progress'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    #{phase.phaseNumber}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-2xs font-semibold uppercase tracking-wider text-slate-400">
                        Weeks {phase.startWeek} – {phase.endWeek} ({phase.durationWeeks} {isPt ? 'semanas' : 'wks'})
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="text-2xs font-mono text-slate-500">
                        {new Date(phase.startDate).toLocaleDateString()} ➔ {new Date(phase.endDate).toLocaleDateString()}
                      </span>
                    </div>

                    <h3 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                      {isPt ? phase.namePt : phase.name}
                    </h3>

                    <p className="text-xs text-slate-500 line-clamp-1">
                      {isPt ? phase.descriptionPt : phase.description}
                    </p>
                  </div>
                </div>

                {/* Right Metrics & Status Toggle */}
                <div className="flex items-center justify-between lg:justify-end gap-4 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                  <div className="text-right">
                    <span className="text-2xs text-slate-400 uppercase font-semibold block">
                      {phaseTasks.length} {isPt ? 'tarefas associadas' : 'tasks'}
                    </span>
                    <span className="text-xs sm:text-sm font-bold font-mono text-slate-800">
                      {formatCurrency(phaseTotalCost, property.currencySymbol)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleTogglePhaseStatus(phase.id);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-all shadow-2xs ${
                      phase.status === 'completed'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                        : phase.status === 'in_progress'
                        ? 'bg-blue-50 text-blue-700 border-blue-300'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    {phase.status === 'completed' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <Clock className="w-3.5 h-3.5" />
                    )}
                    <span className="capitalize">{phase.status.replace('_', ' ')}</span>
                  </button>

                  <div className="text-slate-400 p-1">
                    {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                  </div>
                </div>
              </div>

              {/* Expanded Phase Content */}
              {isExpanded && (
                <div className="px-5 pb-6 sm:px-6 pt-2 border-t border-slate-100 bg-slate-50/40 space-y-5 animate-in fade-in">
                  {/* Phase Details (Milestone & Required Trades) */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 space-y-1">
                      <span className="text-2xs font-semibold text-slate-400 uppercase tracking-wider block">
                        {isPt ? 'Marco de Aprovação (Milestone)' : 'Phase Milestone Sign-off'}
                      </span>
                      <p className="font-bold text-slate-800">
                        {isPt ? phase.milestonePt : phase.milestone}
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 space-y-1">
                      <span className="text-2xs font-semibold text-slate-400 uppercase tracking-wider block">
                        {isPt ? 'Especialidades / Trades Envolvidas' : 'Required Trades & Subcontractors'}
                      </span>
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {(isPt ? phase.tradesPt : phase.trades).map((tr, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-100 text-2xs font-medium"
                          >
                            {tr}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Linked Tasks List */}
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                      {isPt ? 'Tarefas Executadas Nesta Fase' : 'Work Items Executed in this Phase'} ({phaseTasks.length})
                    </h4>

                    {phaseTasks.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {phaseTasks.map((tItem) => {
                          const taskTitle = isPt ? tItem.taskName.pt || tItem.taskName.en : tItem.taskName.en;
                          const roomMatch = property.rooms?.find((r) => r.id === tItem.roomId);

                          return (
                            <div
                              key={tItem.id}
                              className="p-3 rounded-xl bg-white border border-slate-200/80 hover:border-slate-300 transition-colors flex items-center justify-between gap-3 shadow-2xs"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 mb-0.5">
                                  {roomMatch && (
                                    <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-2xs font-semibold">
                                      {isPt ? roomMatch.namePt : roomMatch.name}
                                    </span>
                                  )}
                                  <span className="text-2xs text-slate-400">
                                    {tItem.section}
                                  </span>
                                </div>
                                <p className="text-xs font-bold text-slate-900 truncate">
                                  {taskTitle}
                                </p>
                                {tItem.contractorName && (
                                  <span className="text-2xs text-slate-500">
                                    {tItem.contractorName}
                                  </span>
                                )}
                              </div>

                              <div className="text-right shrink-0">
                                <span className="text-xs font-bold font-mono text-slate-800 block">
                                  {formatCurrency(tItem.actualCost || tItem.estimatedBudget, property.currencySymbol)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onOpenAttachments(tItem)}
                                  className="text-2xs text-blue-600 hover:underline inline-flex items-center gap-1"
                                >
                                  <span>Docs ({tItem.attachments?.length || 0})</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 italic py-2">
                        No specific task assigned to this phase yet.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 4. Floorplan Inspection Modal */}
      {isFloorplanModalOpen && property.floorplanUrl && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm transition-opacity" onClick={() => setIsFloorplanModalOpen(false)} />

          <div className="flex min-h-screen items-center justify-center p-4">
            <div className="relative bg-white rounded-3xl max-w-4xl w-full p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    {property.projectName} — Architectural Floorplan Blueprint
                  </h3>
                  <p className="text-xs text-slate-500">
                    {property.totalSize || 350} {property.sizeUnit || 'm²'} • {property.rooms?.length || 12} rooms
                  </p>
                </div>
                <button
                  onClick={() => setIsFloorplanModalOpen(false)}
                  className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Blueprint Image Preview */}
              <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 max-h-[70vh] flex items-center justify-center">
                <img
                  src={property.floorplanUrl}
                  alt="Architectural Floorplan"
                  className="w-full h-full object-contain"
                />
              </div>

              {/* Room Badges in Floorplan */}
              {property.rooms && property.rooms.length > 0 && (
                <div className="pt-2">
                  <h5 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                    Configured Rooms in Layout
                  </h5>
                  <div className="flex flex-wrap gap-2">
                    {property.rooms.map((r) => (
                      <span
                        key={r.id}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-200 text-xs font-medium flex items-center gap-1.5"
                      >
                        <Home className="w-3.5 h-3.5 text-blue-600" />
                        <span>{isPt ? r.namePt : r.name}</span>
                        {r.areaM2 && <strong className="text-slate-500 font-mono">({r.areaM2} m²)</strong>}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
