import React, { useState, useEffect } from 'react';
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
  Home,
  Edit3,
  Plus,
  Trash2,
  Check
} from 'lucide-react';
import { Property, Task, Category, ProjectPlan, ProjectPlanPhase } from '../types';
import {
  generateDefaultProjectPlan,
  recalculatePlanTimeline,
  shiftPlanStartDate,
} from '../services/projectPlanService';
import { cascadePhaseDateChange } from '../services/scheduleService';
import { fetchProjectPlan, saveProjectPlan } from '../services/firebase';
import { formatCurrency } from '../services/calculationService';
import { FloorplanViewer } from './FloorplanViewer';
import { ProjectPlanGantt } from './ProjectPlanGantt';

interface ProjectPlanViewProps {
  property: Property;
  tasks: Task[];
  categories?: Category[];
  onOpenAttachments: (task: Task) => void;
  onNavigateToCategory?: (categoryId: string) => void;
  onOpenTask?: (task: Task) => void;
  onProjectStartDateChange?: (newStartDate: string) => void;
  onTasksScheduleUpdated?: (updatedTasks: Task[]) => void;
}

export const ProjectPlanView: React.FC<ProjectPlanViewProps> = ({
  property,
  tasks,
  categories = [],
  onOpenAttachments,
  onNavigateToCategory,
  onOpenTask,
  onProjectStartDateChange,
  onTasksScheduleUpdated,
}) => {
  const { t, i18n } = useTranslation();
  const isPt = i18n.language.startsWith('pt');

  // Initialize or load saved project plan based on property size, rooms, tasks & floorplan
  const [plan, setPlan] = useState<ProjectPlan>(() => {
    return generateDefaultProjectPlan(property, tasks);
  });

  useEffect(() => {
    let cancelled = false;
    async function loadSavedPlan() {
      try {
        const saved = await fetchProjectPlan(property.id);
        if (!cancelled) {
          setPlan(saved || generateDefaultProjectPlan(property, tasks));
        }
      } catch {
        if (!cancelled) {
          setPlan(generateDefaultProjectPlan(property, tasks));
        }
      }
    }
    loadSavedPlan();
    return () => {
      cancelled = true;
    };
  }, [property.id]);

  const [expandedPhases, setExpandedPhases] = useState<Record<string, boolean>>({
    'phase-1': true,
    'phase-2': true,
  });

  const [isFloorplanModalOpen, setIsFloorplanModalOpen] = useState(false);
  const [filterPhaseStatus, setFilterPhaseStatus] = useState<string>('all');
  const [editingPhaseId, setEditingPhaseId] = useState<string | null>(null);
  const [phaseDraft, setPhaseDraft] = useState<{
    name: string;
    description: string;
    startDate: string;
    endDate: string;
    status: 'pending' | 'in_progress' | 'completed';
    milestone: string;
    tradesText: string;
  } | null>(null);

  const togglePhase = (phaseId: string) => {
    setExpandedPhases((prev) => ({ ...prev, [phaseId]: !prev[phaseId] }));
  };

  // Re-generate or optimize plan
  const handleRegenerate = () => {
    const updated = generateDefaultProjectPlan(property, tasks, plan.startDate);
    setPlan(updated);
    setEditingPhaseId(null);
    setPhaseDraft(null);
    saveProjectPlan(updated).catch(console.warn);
  };

  // Shift entire plan start date while preserving custom phase edits & durations
  const handlePlanStartDateChange = (newStartDate: string) => {
    if (!newStartDate) return;
    setPlan((prev) => {
      const updated = shiftPlanStartDate(prev, newStartDate);
      saveProjectPlan(updated).catch(console.warn);
      return updated;
    });
    onProjectStartDateChange?.(newStartDate);
  };

  // Start editing a phase inline
  const handleStartEditPhase = (phase: ProjectPlanPhase) => {
    setExpandedPhases((prev) => ({ ...prev, [phase.id]: true }));
    setEditingPhaseId(phase.id);
    setPhaseDraft({
      name: isPt ? phase.namePt || phase.name : phase.name,
      description: isPt ? phase.descriptionPt || phase.description : phase.description,
      startDate: phase.startDate || plan.startDate,
      endDate: phase.endDate || phase.startDate || plan.startDate,
      status: phase.status,
      milestone: isPt ? phase.milestonePt || phase.milestone : phase.milestone,
      tradesText: (isPt ? phase.tradesPt : phase.trades).join(', '),
    });
  };

  const handleCancelEditPhase = () => {
    setEditingPhaseId(null);
    setPhaseDraft(null);
  };

  const handleSaveEditPhase = (phaseId: string) => {
    if (!phaseDraft) return;
    const trimmedName = phaseDraft.name.trim();
    if (!trimmedName) return;

    const parsedTrades = phaseDraft.tradesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const existingPhase = plan.phases.find((p) => p.id === phaseId);
    if (!existingPhase) return;

    const nextStartDate = phaseDraft.startDate || existingPhase.startDate;
    const nextEndDate = phaseDraft.endDate || nextStartDate || existingPhase.endDate;

    const planWithMeta: ProjectPlan = {
      ...plan,
      phases: plan.phases.map((p) => {
        if (p.id !== phaseId) return p;
        return {
          ...p,
          name: isPt ? p.name : trimmedName,
          namePt: isPt ? trimmedName : p.namePt === p.name ? trimmedName : p.namePt,
          description: isPt ? p.description : phaseDraft.description.trim(),
          descriptionPt: isPt
            ? phaseDraft.description.trim()
            : p.descriptionPt === p.description
            ? phaseDraft.description.trim()
            : p.descriptionPt,
          status: phaseDraft.status,
          milestone: isPt ? p.milestone : phaseDraft.milestone.trim(),
          milestonePt: isPt
            ? phaseDraft.milestone.trim()
            : p.milestonePt === p.milestone
            ? phaseDraft.milestone.trim()
            : p.milestonePt,
          trades: isPt ? p.trades : parsedTrades,
          tradesPt: isPt ? parsedTrades : p.tradesPt,
        };
      }),
    };

    const { plan: cascadedPlan, updatedTasks } = cascadePhaseDateChange(
      planWithMeta,
      tasks,
      phaseId,
      nextStartDate,
      nextEndDate,
      property.startDate || plan.startDate
    );

    setPlan(cascadedPlan);
    saveProjectPlan(cascadedPlan).catch(console.warn);
    if (updatedTasks.length > 0) {
      onTasksScheduleUpdated?.(updatedTasks);
    }

    setEditingPhaseId(null);
    setPhaseDraft(null);
  };

  const handleAddPhase = () => {
    const lastPhase = plan.phases[plan.phases.length - 1];
    const defaultStart = lastPhase?.endDate || plan.startDate || new Date().toISOString().split('T')[0];
    const startMs = Date.parse(defaultStart) || Date.now();
    const defaultEnd = new Date(startMs + 14 * 86400000).toISOString().split('T')[0];
    const newId = `phase-${Date.now()}`;
    const newPhase: ProjectPlanPhase = {
      id: newId,
      phaseNumber: plan.phases.length + 1,
      name: isPt ? 'Nova Fase do Projeto' : 'New Project Phase',
      namePt: 'Nova Fase do Projeto',
      description: isPt ? 'Descrição dos trabalhos desta fase.' : 'Scope and deliverables for this phase.',
      descriptionPt: 'Descrição dos trabalhos desta fase.',
      trades: ['General Builder'],
      tradesPt: ['Empreiteiro Geral'],
      startWeek: 1,
      endWeek: 2,
      durationWeeks: 2,
      startDate: defaultStart,
      endDate: defaultEnd,
      status: 'pending',
      milestone: isPt ? 'Aprovação da Fase' : 'Phase Sign-off',
      milestonePt: 'Aprovação da Fase',
      dependencies: lastPhase ? [lastPhase.id] : [],
      taskIds: [],
    };

    const updated = recalculatePlanTimeline({
      ...plan,
      phases: [...plan.phases, newPhase],
    });
    setPlan(updated);
    saveProjectPlan(updated).catch(console.warn);
    setFilterPhaseStatus('all');
    handleStartEditPhase(newPhase);
  };

  const handleDeletePhase = (phaseId: string) => {
    const confirmMsg = isPt
      ? 'Tem a certeza que deseja eliminar esta fase do cronograma?'
      : 'Are you sure you want to delete this phase from the project plan?';
    if (!window.confirm(confirmMsg)) return;

    setPlan((prev) => {
      const remaining = prev.phases.filter((p) => p.id !== phaseId);
      const updated = recalculatePlanTimeline({ ...prev, phases: remaining });
      saveProjectPlan(updated).catch(console.warn);
      return updated;
    });

    if (editingPhaseId === phaseId) {
      setEditingPhaseId(null);
      setPhaseDraft(null);
    }
  };

  // Update phase status and persist
  const handleTogglePhaseStatus = (phaseId: string) => {
    setPlan((prev) => {
      const nextPhases = prev.phases.map((p) => {
        if (p.id !== phaseId) return p;
        const nextStatus: 'pending' | 'in_progress' | 'completed' =
          p.status === 'completed' ? 'pending' : p.status === 'in_progress' ? 'completed' : 'in_progress';
        return { ...p, status: nextStatus };
      });
      const updated = { ...prev, phases: nextPhases };
      saveProjectPlan(updated).catch(console.warn);
      return updated;
    });
  };

  const getCategoryLabel = (catId: string) => {
    const cat = categories.find((c) => c.id === catId);
    return cat ? (isPt ? cat.namePt : cat.name) : catId;
  };

  const completedPhasesCount = plan.phases.filter((p) => p.status === 'completed').length;
  const overallProgressPercent =
    plan.phases.length > 0 ? Math.round((completedPhasesCount / plan.phases.length) * 100) : 0;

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
          <div className="flex flex-wrap items-center gap-3">
            {property.floorplanUrl && (
              <button
                onClick={() => setIsFloorplanModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600/80 hover:bg-blue-600 text-white text-xs font-semibold shadow-xs transition-colors border border-blue-400/30"
              >
                <Eye className="w-4 h-4" />
                <span>{isPt ? 'Ver Planta Arquitetónica' : 'Inspect Floorplan Blueprint'}</span>
              </button>
            )}

            <label className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition-colors border border-white/20">
              <Calendar className="w-3.5 h-3.5 text-blue-300 shrink-0" />
              <span className="text-slate-300">{isPt ? 'Início:' : 'Start Date:'}</span>
              <input
                type="date"
                value={plan.startDate || ''}
                onChange={(e) => handlePlanStartDateChange(e.target.value)}
                className="bg-transparent text-white font-mono text-xs focus:outline-none [color-scheme:dark] cursor-pointer"
                title={isPt ? 'Alterar data de início do cronograma (ajusta todas as fases)' : 'Change plan start date (shifts all phases)'}
              />
            </label>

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

      {/* 1.5 Interactive Gantt Timeline Visualization */}
      <ProjectPlanGantt
        plan={plan}
        tasks={tasks}
        isPt={isPt}
        currencySymbol={property.currencySymbol}
        onSelectPhase={(phaseId) => {
          setFilterPhaseStatus('all');
          setExpandedPhases((prev) => ({ ...prev, [phaseId]: true }));
          setTimeout(() => {
            document.getElementById(`plan-${phaseId}`)?.scrollIntoView({
              behavior: 'smooth',
              block: 'center',
            });
          }, 50);
        }}
        onOpenTask={onOpenTask}
      />

      {/* 2. Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-blue-600" />
          <h2 className="text-sm sm:text-base font-bold text-slate-900">
            {isPt ? 'Fases Construtivas e Cronograma' : 'Sequential Phases & Gantt Breakdown'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setFilterPhaseStatus('all')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
              filterPhaseStatus === 'all'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {isPt ? 'Todas' : 'All Phases'} ({plan.phases.length})
          </button>
          <button
            onClick={() => setFilterPhaseStatus('completed')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
              filterPhaseStatus === 'completed'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {isPt ? 'Concluídas' : 'Completed'} ({completedPhasesCount})
          </button>
          <button
            onClick={() => setFilterPhaseStatus('in_progress')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
              filterPhaseStatus === 'in_progress'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {isPt ? 'Em Curso' : 'In Progress'}
          </button>

          <button
            type="button"
            onClick={handleAddPhase}
            className="ml-1 inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isPt ? 'Nova Fase' : 'Add Phase'}</span>
          </button>
        </div>
      </div>

      {/* 3. Phased Timeline Cards */}
      <div className="space-y-4">
        {filteredPhases.map((phase) => {
          const isExpanded = Boolean(expandedPhases[phase.id]);
          const phaseTasks = tasks.filter(
            (t) => t.phaseId === phase.id || (!t.phaseId && phase.taskIds.includes(t.id))
          );
          const phaseTotalCost = phaseTasks.reduce((sum, t) => sum + (t.actualCost || 0), 0);
          const phaseBudget = phaseTasks.reduce((sum, t) => sum + (t.estimatedBudget || 0), 0);
          const phaseCategoryIds = Array.from(new Set(phaseTasks.map((t) => t.categoryId)));
          if (phaseCategoryIds.length === 0) {
            if (phase.phaseNumber <= 6 || phase.phaseNumber === 10) phaseCategoryIds.push('build');
            else if (phase.phaseNumber === 7) phaseCategoryIds.push('living-finishes', 'bathroom-finishes');
            else if (phase.phaseNumber === 8) phaseCategoryIds.push('kitchen-ffe', 'bathroom-ffe', 'hardware');
            else if (phase.phaseNumber === 9) phaseCategoryIds.push('lighting', 'living-furniture');
          }

          return (
            <div
              key={phase.id}
              id={`plan-${phase.id}`}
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
                      if (editingPhaseId === phase.id) {
                        handleCancelEditPhase();
                      } else {
                        handleStartEditPhase(phase);
                      }
                    }}
                    className={`p-2 rounded-xl border transition-colors ${
                      editingPhaseId === phase.id
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-500 border-slate-200 hover:text-blue-600 hover:border-blue-300'
                    }`}
                    title={isPt ? 'Editar fase e datas' : 'Edit phase entry & dates'}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>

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
                <div className="px-5 pb-6 sm:px-6 pt-3 border-t border-slate-100 bg-slate-50/40 space-y-5 animate-in fade-in">
                  {/* Inline Phase Editor */}
                  {editingPhaseId === phase.id && phaseDraft && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSaveEditPhase(phase.id);
                      }}
                      className="p-4 rounded-2xl bg-white border-2 border-blue-200 shadow-xs space-y-3 text-xs"
                    >
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                        <span className="font-bold text-slate-800 uppercase tracking-wider text-2xs">
                          {isPt ? `Editar Fase #${phase.phaseNumber}` : `Edit Phase #${phase.phaseNumber}`}
                        </span>
                        <button
                          type="button"
                          onClick={handleCancelEditPhase}
                          className="text-slate-400 hover:text-slate-600 p-0.5"
                          title={isPt ? 'Cancelar' : 'Cancel'}
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="md:col-span-2">
                          <label className="block font-semibold text-slate-700 mb-1">
                            {isPt ? 'Nome da Fase *' : 'Phase Name *'}
                          </label>
                          <input
                            type="text"
                            required
                            value={phaseDraft.name}
                            onChange={(e) => setPhaseDraft({ ...phaseDraft, name: e.target.value })}
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">
                            {isPt ? 'Data de Início' : 'Start Date'}
                          </label>
                          <input
                            type="date"
                            required
                            value={phaseDraft.startDate}
                            onChange={(e) => setPhaseDraft({ ...phaseDraft, startDate: e.target.value })}
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">
                            {isPt ? 'Data de Fim' : 'End Date'}
                          </label>
                          <input
                            type="date"
                            required
                            min={phaseDraft.startDate}
                            value={phaseDraft.endDate}
                            onChange={(e) => setPhaseDraft({ ...phaseDraft, endDate: e.target.value })}
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">
                            {isPt ? 'Estado' : 'Status'}
                          </label>
                          <select
                            value={phaseDraft.status}
                            onChange={(e) =>
                              setPhaseDraft({
                                ...phaseDraft,
                                status: e.target.value as 'pending' | 'in_progress' | 'completed',
                              })
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 bg-white focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          >
                            <option value="pending">{isPt ? 'Pendente' : 'Pending'}</option>
                            <option value="in_progress">{isPt ? 'Em Curso' : 'In Progress'}</option>
                            <option value="completed">{isPt ? 'Concluída' : 'Completed'}</option>
                          </select>
                        </div>

                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">
                            {isPt ? 'Marco de Aprovação (Milestone)' : 'Phase Milestone Sign-off'}
                          </label>
                          <input
                            type="text"
                            value={phaseDraft.milestone}
                            onChange={(e) => setPhaseDraft({ ...phaseDraft, milestone: e.target.value })}
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                        </div>

                        <div className="md:col-span-2">
                          <label className="block font-semibold text-slate-700 mb-1">
                            {isPt ? 'Descrição' : 'Description'}
                          </label>
                          <textarea
                            rows={2}
                            value={phaseDraft.description}
                            onChange={(e) => setPhaseDraft({ ...phaseDraft, description: e.target.value })}
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                        </div>

                        <div className="md:col-span-2">
                          <label className="block font-semibold text-slate-700 mb-1">
                            {isPt ? 'Especialidades / Trades (separadas por vírgula)' : 'Required Trades (comma-separated)'}
                          </label>
                          <input
                            type="text"
                            value={phaseDraft.tradesText}
                            onChange={(e) => setPhaseDraft({ ...phaseDraft, tradesText: e.target.value })}
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => handleDeletePhase(phase.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-rose-600 hover:bg-rose-50 border border-rose-200 font-semibold transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{isPt ? 'Eliminar Fase' : 'Delete Phase'}</span>
                        </button>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleCancelEditPhase}
                            className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-semibold"
                          >
                            {isPt ? 'Cancelar' : 'Cancel'}
                          </button>
                          <button
                            type="submit"
                            className="inline-flex items-center gap-1 px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-2xs"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{isPt ? 'Guardar Alterações' : 'Save Changes'}</span>
                          </button>
                        </div>
                      </div>
                    </form>
                  )}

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
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                        {isPt ? 'Tarefas Executadas Nesta Fase' : 'Work Items Executed in this Phase'} ({phaseTasks.length})
                      </h4>
                      {onNavigateToCategory && phaseCategoryIds.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-2xs text-slate-400 font-medium">
                            {isPt ? 'Mapas de Especialidade:' : 'Trade Schedules:'}
                          </span>
                          {phaseCategoryIds.map((catId) => (
                            <button
                              key={catId}
                              type="button"
                              onClick={() => onNavigateToCategory(catId)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-2xs font-semibold transition-colors shadow-2xs"
                            >
                              <span>{getCategoryLabel(catId)}</span>
                              <ArrowRight className="w-2.5 h-2.5" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {phaseTasks.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {phaseTasks.map((tItem) => {
                          const taskTitle = isPt ? tItem.taskName.pt || tItem.taskName.en : tItem.taskName.en;
                          const roomMatch = property.rooms?.find((r) => r.id === tItem.roomId);
                          const isCriticalTask = Boolean(tItem.isCritical || tItem.priority === 'critical');
                          const todayIso = new Date().toISOString().split('T')[0];
                          const isOverdueTask =
                            tItem.status !== 'Completed' &&
                            Boolean(tItem.targetDate) &&
                            tItem.targetDate! < todayIso;

                          return (
                            <div
                              key={tItem.id}
                              onClick={() => onOpenTask?.(tItem)}
                              className={`p-3 rounded-xl bg-white border transition-colors flex items-center justify-between gap-3 shadow-2xs ${
                                isOverdueTask
                                  ? 'border-red-300 bg-red-50/40 hover:border-red-400'
                                  : 'border-slate-200/80 hover:border-blue-300'
                              } ${onOpenTask ? 'cursor-pointer' : ''}`}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                                  {onNavigateToCategory && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onNavigateToCategory(tItem.categoryId);
                                      }}
                                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white border border-blue-200/70 text-2xs font-semibold transition-colors"
                                      title={isPt ? 'Abrir no Mapa de Especialidade' : 'Open in Trade Schedule'}
                                    >
                                      <span>{getCategoryLabel(tItem.categoryId)}</span>
                                      <ArrowRight className="w-2.5 h-2.5" />
                                    </button>
                                  )}
                                  {roomMatch && (
                                    <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-2xs font-semibold">
                                      {isPt ? roomMatch.namePt : roomMatch.name}
                                    </span>
                                  )}
                                  {isOverdueTask && (
                                    <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[9px] font-bold uppercase">
                                      {isPt ? 'Em Atraso' : 'Overdue'}
                                    </span>
                                  )}
                                  <span className="text-2xs text-slate-400">
                                    {tItem.section}
                                  </span>
                                </div>
                                <p
                                  className={`text-xs font-bold truncate ${
                                    isOverdueTask ? 'text-red-700' : 'text-slate-900'
                                  }`}
                                >
                                  {taskTitle}
                                  {isCriticalTask && (
                                    <span
                                      className="text-red-600 font-extrabold ml-0.5"
                                      title={isPt ? 'Tarefa Crítica (Rota Crítica)' : 'Critical Path Task'}
                                    >
                                      *
                                    </span>
                                  )}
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
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenAttachments(tItem);
                                  }}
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
                        {isPt
                          ? 'Nenhuma tarefa específica associada a esta fase ainda.'
                          : 'No specific task assigned to this phase yet.'}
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
                    {property.projectName} — {isPt ? 'Planta Arquitetônica' : 'Architectural Floorplan Blueprint'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {property.totalSize || 350} {property.sizeUnit || 'm²'} • {property.rooms?.length || 0}{' '}
                    {isPt ? 'cômodos' : 'rooms'}
                  </p>
                </div>
                <button
                  onClick={() => setIsFloorplanModalOpen(false)}
                  className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Floorplan Viewer supporting both PDF and image blueprints */}
              <FloorplanViewer
                url={property.floorplanUrl}
                name={property.floorplanName}
                projectName={property.projectName}
                totalSize={property.totalSize}
                sizeUnit={property.sizeUnit}
                rooms={property.rooms}
                isPt={isPt}
                maxHeight="max-h-[65vh]"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
