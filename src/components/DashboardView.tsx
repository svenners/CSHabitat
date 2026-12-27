import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Wallet,
  TrendingDown,
  TrendingUp,
  PieChart,
  Target,
  ArrowRight,
  MapPin,
  User,
  Phone,
  Layers,
  ChevronRight,
  Hammer,
  Sparkles,
  Bath,
  Home,
  CheckCircle2,
  DollarSign,
  Eye,
  Maximize2,
  X,
  Download,
  Printer,
  FileSpreadsheet,
  ClipboardList,
  Clock,
  Package,
  AlertTriangle,
  Calendar,
  Plus,
  Receipt,
  KeyRound,
  Truck,
} from 'lucide-react';
import { Category, Task, ProjectDetails, HubSummaryMetrics, LandlordActivity, ProjectPlan } from '../types';
import { MetricCard } from './MetricCard';
import { FloorplanViewer } from './FloorplanViewer';
import { BudgetCharts } from './BudgetCharts';
import { SupplierModal } from './SupplierModal';
import { formatCurrency } from '../services/calculationService';
import { generateTasksCsv, downloadCsv, generateProjectBackup, downloadJson } from '../services/exportService';
import { fetchProjectPlan } from '../services/firebase';
import { generateDefaultProjectPlan } from '../services/projectPlanService';

interface DashboardActivityItem {
  id: string;
  source: 'phase' | 'task' | 'property';
  title: string;
  subtitle?: string;
  dueDate: string; // YYYY-MM-DD
  dateLabel: string;
  daysDelta: number; // negative = overdue, 0 = today, positive = days ahead
  isActiveNow?: boolean;
  isCritical?: boolean;
  linkedCategories?: { id: string; label: string }[];
  onClick?: () => void;
}

interface DashboardViewProps {
  project: ProjectDetails;
  categories: Category[];
  tasks: Task[];
  metrics: HubSummaryMetrics;
  activities?: LandlordActivity[];
  onNavigateToCategory: (categoryId: string) => void;
  selectedFocusCategory: string;
  onFocusCategoryChange: (categoryId: string) => void;
  onNavigateToPlan?: () => void;
  onNavigateToInvoices?: () => void;
  onNavigateToRentals?: () => void;
  onAddTask?: () => void;
  onOpenTask?: (task: Task) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  project,
  categories,
  tasks,
  metrics,
  activities = [],
  onNavigateToCategory,
  selectedFocusCategory,
  onFocusCategoryChange,
  onNavigateToPlan,
  onNavigateToInvoices,
  onNavigateToRentals,
  onAddTask,
  onOpenTask,
}) => {
  const { t, i18n } = useTranslation();
  const isPt = i18n.language.startsWith('pt');

  const [activeBreakdownTab, setActiveBreakdownTab] = useState<'ffe' | 'furniture' | 'finishes' | 'build'>('build');
  const [activeFilterChip, setActiveFilterChip] = useState<string>('all');
  const [isFloorplanModalOpen, setIsFloorplanModalOpen] = useState(false);
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);

  const handleExportCsv = () => {
    const csv = generateTasksCsv(tasks, categories, project, isPt);
    const filename = `${project.projectName.replace(/\s+/g, '_')}_Schedule.csv`;
    downloadCsv(filename, csv);
  };

  const handleExportBackup = () => {
    const json = generateProjectBackup(project, tasks);
    const filename = `${project.projectName.replace(/\s+/g, '_')}_Backup.json`;
    downloadJson(filename, json);
  };

  const handlePrintSummary = () => {
    window.print();
  };

  const filteredCategories = activeFilterChip === 'all'
    ? metrics.categorySummaries
    : metrics.categorySummaries.filter(c => {
        const cat = categories.find(catItem => catItem.id === c.id);
        return cat?.group.toLowerCase().includes(activeFilterChip.toLowerCase());
      });

  const [projectPlan, setProjectPlan] = useState<ProjectPlan | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadPlan() {
      try {
        const saved = await fetchProjectPlan(project.id);
        if (!cancelled) {
          setProjectPlan(saved || generateDefaultProjectPlan(project, tasks));
        }
      } catch {
        if (!cancelled) {
          setProjectPlan(generateDefaultProjectPlan(project, tasks));
        }
      }
    }
    loadPlan();
    return () => {
      cancelled = true;
    };
  }, [project, tasks]);

  // Project Management live metrics
  const totalTasksCount = tasks.length;
  const completedCount = tasks.filter((tItem) => tItem.status === 'Completed').length;
  const inProgressCount = tasks.filter((tItem) => tItem.status === 'In Progress').length;
  const orderedDeliveredCount = tasks.filter(
    (tItem) => tItem.status === 'Ordered' || tItem.status === 'Delivered'
  ).length;
  const notStartedCount = tasks.filter((tItem) => tItem.status === 'Not Started').length;
  const overBudgetTasks = tasks.filter(
    (tItem) => (tItem.estimatedBudget || 0) > 0 && (tItem.actualCost || 0) > (tItem.estimatedBudget || 0)
  );
  const completionPct =
    totalTasksCount > 0 ? Math.round((completedCount / totalTasksCount) * 100) : 0;

  // Build unified Overdue & Next-4-Weeks Activities from Project Plan phases, dated Tasks, and Property Activities
  const { overdueActivities, upcomingActivities, windowRangeLabel } = useMemo(() => {
    const MS_PER_DAY = 1000 * 60 * 60 * 24;
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const fourWeeksEnd = new Date(todayStart.getTime() + 28 * MS_PER_DAY);

    const parseLocalDate = (dateStr?: string): Date | null => {
      if (!dateStr) return null;
      const parts = dateStr.split('T')[0].split('-').map(Number);
      if (parts.length !== 3 || parts.some(isNaN)) return null;
      return new Date(parts[0], parts[1] - 1, parts[2]);
    };

    const formatShortDate = (d: Date) =>
      d.toLocaleDateString(isPt ? 'pt-PT' : 'en-GB', { day: 'numeric', month: 'short' });

    const overdue: DashboardActivityItem[] = [];
    const upcoming: DashboardActivityItem[] = [];

    const getCategoryLabel = (catId: string) => {
      const found = categories.find((c) => c.id === catId);
      if (!found) return catId;
      return isPt ? found.namePt : found.name;
    };

    // 1. Project Plan Phases
    const phases = projectPlan?.phases || [];
    for (const phase of phases) {
      if (phase.status === 'completed') continue;
      const pStart = parseLocalDate(phase.startDate);
      const pEnd = parseLocalDate(phase.endDate);
      if (!pStart || !pEnd) continue;

      const phaseTitle = isPt ? phase.namePt : phase.name;
      const phaseMilestone = isPt ? phase.milestonePt : phase.milestone;

      // Determine linked trade schedule categories from tasks assigned to this phase
      const matchedPhaseTasks = tasks.filter(
        (tItem) =>
          tItem.phaseId === phase.id || (!tItem.phaseId && phase.taskIds.includes(tItem.id))
      );
      const uniqueCatIds = Array.from(new Set(matchedPhaseTasks.map((tItem) => tItem.categoryId)));
      if (uniqueCatIds.length === 0) {
        // Fallback mapping by phase number when no tasks are mapped yet
        if (phase.phaseNumber <= 6 || phase.phaseNumber === 10) uniqueCatIds.push('build');
        else if (phase.phaseNumber === 7) uniqueCatIds.push('living-finishes', 'bathroom-finishes');
        else if (phase.phaseNumber === 8) uniqueCatIds.push('kitchen-ffe', 'bathroom-ffe', 'hardware');
        else if (phase.phaseNumber === 9) uniqueCatIds.push('lighting', 'living-furniture');
      }
      const linkedCategories = uniqueCatIds.slice(0, 3).map((id) => ({
        id,
        label: getCategoryLabel(id),
      }));

      if (pEnd < todayStart) {
        const daysDelta = Math.round((pEnd.getTime() - todayStart.getTime()) / MS_PER_DAY);
        overdue.push({
          id: `phase-${phase.id}`,
          source: 'phase',
          title: `${isPt ? 'Fase' : 'Phase'} ${phase.phaseNumber}: ${phaseTitle}`,
          subtitle: phaseMilestone,
          dueDate: phase.endDate,
          dateLabel: formatShortDate(pEnd),
          daysDelta,
          linkedCategories,
          onClick: onNavigateToPlan,
        });
      } else if (pStart <= fourWeeksEnd && pEnd >= todayStart) {
        const isActiveNow = pStart <= todayStart && pEnd >= todayStart;
        const refDate = isActiveNow ? pEnd : pStart;
        const daysDelta = Math.round((refDate.getTime() - todayStart.getTime()) / MS_PER_DAY);
        upcoming.push({
          id: `phase-${phase.id}`,
          source: 'phase',
          title: `${isPt ? 'Fase' : 'Phase'} ${phase.phaseNumber}: ${phaseTitle}`,
          subtitle: phaseMilestone,
          dueDate: isActiveNow ? phase.endDate : phase.startDate,
          dateLabel: `${formatShortDate(pStart)} – ${formatShortDate(pEnd)}`,
          daysDelta,
          isActiveNow,
          linkedCategories,
          onClick: onNavigateToPlan,
        });
      }
    }

    // 2. Renovation Tasks with startDate and/or targetDate
    for (const taskItem of tasks) {
      if (taskItem.status === 'Completed') continue;
      const tStart = parseLocalDate(taskItem.startDate);
      const tEnd = parseLocalDate(taskItem.targetDate);
      const effectiveStart = tStart || tEnd;
      const effectiveEnd = tEnd || tStart;
      if (!effectiveStart || !effectiveEnd) continue;

      const title = isPt
        ? taskItem.taskName?.pt || taskItem.taskName?.en
        : taskItem.taskName?.en || taskItem.taskName?.pt;
      const subtitle = taskItem.contractorName || (isPt ? taskItem.sectionPt || taskItem.section : taskItem.section);
      const dateLabel =
        tStart && tEnd && taskItem.startDate !== taskItem.targetDate
          ? `${formatShortDate(tStart)} – ${formatShortDate(tEnd)}`
          : formatShortDate(effectiveEnd);

      const isCriticalTask = Boolean(taskItem.isCritical || taskItem.priority === 'critical');

      if (effectiveEnd < todayStart) {
        const daysDelta = Math.round((effectiveEnd.getTime() - todayStart.getTime()) / MS_PER_DAY);
        overdue.push({
          id: `task-${taskItem.id}`,
          source: 'task',
          title,
          subtitle,
          dueDate: taskItem.targetDate || taskItem.startDate || '',
          dateLabel,
          daysDelta,
          isCritical: isCriticalTask,
          linkedCategories: [{ id: taskItem.categoryId, label: getCategoryLabel(taskItem.categoryId) }],
          onClick: () =>
            onOpenTask ? onOpenTask(taskItem) : onNavigateToCategory(taskItem.categoryId),
        });
      } else if (effectiveStart <= fourWeeksEnd && effectiveEnd >= todayStart) {
        const isActiveNow = Boolean(tStart && tEnd && tStart <= todayStart && tEnd >= todayStart);
        const refDate = isActiveNow ? effectiveEnd : effectiveStart;
        const daysDelta = Math.round((refDate.getTime() - todayStart.getTime()) / MS_PER_DAY);
        upcoming.push({
          id: `task-${taskItem.id}`,
          source: 'task',
          title,
          subtitle,
          dueDate: (isActiveNow ? taskItem.targetDate : taskItem.startDate) || taskItem.targetDate || taskItem.startDate || '',
          dateLabel,
          daysDelta,
          isActiveNow,
          isCritical: isCriticalTask,
          linkedCategories: [{ id: taskItem.categoryId, label: getCategoryLabel(taskItem.categoryId) }],
          onClick: () =>
            onOpenTask ? onOpenTask(taskItem) : onNavigateToCategory(taskItem.categoryId),
        });
      }
    }

    // 3. Property Management / Landlord Activities for this property
    const propActivities = activities.filter((a) => a.propertyId === project.id && !a.completed);
    for (const act of propActivities) {
      const d = parseLocalDate(act.dueDate);
      if (!d) continue;
      const daysDelta = Math.round((d.getTime() - todayStart.getTime()) / MS_PER_DAY);
      const title = isPt ? act.titlePt || act.title : act.title || act.titlePt;

      const item: DashboardActivityItem = {
        id: `prop-${act.id}`,
        source: 'property',
        title,
        subtitle: act.notes,
        dueDate: act.dueDate,
        dateLabel: formatShortDate(d),
        daysDelta,
        onClick: onNavigateToRentals,
      };

      if (d < todayStart) {
        overdue.push(item);
      } else if (d <= fourWeeksEnd) {
        upcoming.push(item);
      }
    }

    // Sort overdue by most overdue first; upcoming by soonest first (active phases first)
    overdue.sort((a, b) => a.daysDelta - b.daysDelta);
    upcoming.sort((a, b) => {
      if (a.isActiveNow && !b.isActiveNow) return -1;
      if (!a.isActiveNow && b.isActiveNow) return 1;
      return a.dueDate.localeCompare(b.dueDate);
    });

    return {
      overdueActivities: overdue,
      upcomingActivities: upcoming,
      windowRangeLabel: `${formatShortDate(todayStart)} – ${formatShortDate(fourWeeksEnd)}`,
    };
  }, [projectPlan, tasks, categories, activities, project.id, isPt, onNavigateToPlan, onNavigateToRentals, onOpenTask, onNavigateToCategory]);

  return (
    <div className="space-y-8 pb-16">
      {/* 1. Project & Client Details Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white shadow-xl border border-slate-700/60 p-6 sm:p-8">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-80 h-80 rounded-full bg-blue-500/10 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-300 text-xs font-semibold uppercase tracking-wider">
              <span>{t('renovationHub')}</span>
              <span>•</span>
              <span>Manage My Reno</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
              {project.projectName}
            </h1>
            <p className="text-sm text-slate-300 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-blue-400 shrink-0" />
              <span>{project.projectAddress}</span>
            </p>

            {/* Property Specs Pill: Size, Rooms, Floorplan */}
            <div className="flex flex-wrap items-center gap-2 pt-2 text-xs">
              <span className="px-2.5 py-1 rounded-lg bg-white/10 text-slate-200 border border-white/15">
                {isPt ? 'Área: ' : 'Area: '}<strong className="text-white font-mono">{project.totalSize || 350} {project.sizeUnit || 'm²'}</strong>
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-white/10 text-slate-200 border border-white/15">
                {isPt ? 'Divisões: ' : 'Rooms: '}<strong className="text-white font-mono">{project.rooms?.length || 12}</strong>
              </span>
              {project.floorplanUrl && (
                <button
                  type="button"
                  onClick={() => setIsFloorplanModalOpen(true)}
                  className="px-2.5 py-1 rounded-lg bg-blue-500/30 hover:bg-blue-500/50 text-blue-200 hover:text-white border border-blue-400/40 flex items-center gap-1.5 font-semibold transition-all cursor-pointer shadow-xs hover:scale-[1.02] active:scale-[0.98]"
                  title={isPt ? 'Clique para visualizar a planta baixa' : 'Click to preview architectural floorplan'}
                >
                  <Layers className="w-3.5 h-3.5 text-blue-300" />
                  <span>{isPt ? 'Planta Anexada' : 'Floorplan Attached'}</span>
                  <Eye className="w-3 h-3 text-blue-300 ml-0.5" />
                </button>
              )}
              {onNavigateToPlan && (
                <button
                  type="button"
                  onClick={onNavigateToPlan}
                  className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold transition-all flex items-center gap-1 shadow-xs ml-1"
                >
                  <span>{isPt ? 'Ver Cronograma' : 'View Project Plan'}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Quick Export & Print Actions */}
            <div className="flex flex-wrap items-center gap-2 pt-1 print:hidden">
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white border border-white/20 flex items-center gap-1.5 text-xs font-semibold transition-all shadow-xs"
                title={isPt ? 'Exportar tarefas para planilha CSV' : 'Export tasks and budget to CSV spreadsheet'}
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                <span>{isPt ? 'Exportar CSV' : 'Export CSV'}</span>
              </button>
              <button
                type="button"
                onClick={handleExportBackup}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white border border-white/20 flex items-center gap-1.5 text-xs font-semibold transition-all shadow-xs"
                title={isPt ? 'Exportar backup completo JSON' : 'Export full project JSON backup'}
              >
                <Download className="w-3.5 h-3.5 text-blue-400" />
                <span>{isPt ? 'Backup JSON' : 'Backup JSON'}</span>
              </button>
              <button
                type="button"
                onClick={handlePrintSummary}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white border border-white/20 flex items-center gap-1.5 text-xs font-semibold transition-all shadow-xs"
                title={isPt ? 'Imprimir ou Salvar em PDF' : 'Print executive summary or save as PDF'}
              >
                <Printer className="w-3.5 h-3.5 text-purple-400" />
                <span>{isPt ? 'Imprimir / PDF' : 'Print / PDF'}</span>
              </button>
            </div>
          </div>

          {/* Client Details Box */}
          <div className="w-full lg:w-auto bg-white/10 backdrop-blur-md rounded-2xl border border-white/15 p-4 sm:p-5 text-xs sm:text-sm space-y-2.5">
            <div className="flex items-center gap-2 text-slate-200 font-semibold border-b border-white/10 pb-2">
              <User className="w-4 h-4 text-blue-400" />
              <span>{t('clientInfo')}</span>
            </div>
            <div className="space-y-1 text-slate-300 text-xs">
              <p><span className="text-slate-400">{t('clientName')}:</span> <strong className="text-white">{project.clientName}</strong></p>
              <p><span className="text-slate-400">{t('clientAddress')}:</span> {project.clientAddress}</p>
              <p><span className="text-slate-400">{t('clientPhone')}:</span> {project.clientPhoneNumber}</p>
            </div>
          </div>
        </div>
      </div>

      {/* 1.5 Project Management Overview Section */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200/80 text-blue-600 flex items-center justify-center shrink-0">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                  {isPt ? 'Gestão de Projeto' : 'Project Management'}
                </h2>
                {project.startDate && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-2xs font-semibold">
                    <Calendar className="w-3 h-3 text-slate-400" />
                    <span>{isPt ? 'Início: ' : 'Start: '}{project.startDate}</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {isPt
                  ? 'Acompanhamento de execução, estado das tarefas e acessos rápidos de gestão.'
                  : 'Live execution progress, task status overview, and quick management controls.'}
              </p>
            </div>
          </div>

          {/* Quick Management Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {onAddTask && (
              <button
                type="button"
                onClick={onAddTask}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isPt ? 'Nova Tarefa' : 'Add Task'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsSupplierModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-all"
              title={isPt ? 'Gerir lista de fornecedores' : 'Manage suppliers directory'}
            >
              <Truck className="w-3.5 h-3.5 text-blue-600" />
              <span>{t('suppliers')}</span>
            </button>
            {onNavigateToPlan && (
              <button
                type="button"
                onClick={onNavigateToPlan}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-all"
              >
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                <span>{isPt ? 'Cronograma' : 'Project Plan'}</span>
              </button>
            )}
            {onNavigateToInvoices && (
              <button
                type="button"
                onClick={onNavigateToInvoices}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-all"
              >
                <Receipt className="w-3.5 h-3.5 text-emerald-600" />
                <span>{isPt ? 'Recibos & Faturas' : 'Invoices'}</span>
              </button>
            )}
            {onNavigateToRentals && (
              <button
                type="button"
                onClick={onNavigateToRentals}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-all"
              >
                <KeyRound className="w-3.5 h-3.5 text-indigo-600" />
                <span>{isPt ? 'Gestão de Imóveis' : 'Property Mgmt'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Overall Completion Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">
              {isPt ? 'Progresso Geral da Obra' : 'Overall Renovation Completion'}
            </span>
            <span className="font-mono font-bold text-slate-900">
              {completionPct}%{' '}
              <span className="text-slate-400 font-normal">
                ({completedCount}/{totalTasksCount} {isPt ? 'tarefas concluídas' : 'tasks completed'})
              </span>
            </span>
          </div>
          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-600 to-emerald-500 rounded-full transition-all duration-500"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>

        {/* Status Summary Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-3">
            <div className="flex items-center justify-between">
              <span className="text-2xs font-bold uppercase tracking-wider text-emerald-700">
                {isPt ? 'Concluídas' : 'Completed'}
              </span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            </div>
            <p className="text-xl font-extrabold text-emerald-900 mt-1 font-mono">{completedCount}</p>
          </div>

          <div className="rounded-xl border border-blue-200/80 bg-blue-50/60 p-3">
            <div className="flex items-center justify-between">
              <span className="text-2xs font-bold uppercase tracking-wider text-blue-700">
                {isPt ? 'Em Curso' : 'In Progress'}
              </span>
              <Clock className="w-3.5 h-3.5 text-blue-600" />
            </div>
            <p className="text-xl font-extrabold text-blue-900 mt-1 font-mono">{inProgressCount}</p>
          </div>

          <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-3">
            <div className="flex items-center justify-between">
              <span className="text-2xs font-bold uppercase tracking-wider text-amber-700">
                {isPt ? 'Encomend./Entreg.' : 'Ordered / Deliv.'}
              </span>
              <Package className="w-3.5 h-3.5 text-amber-600" />
            </div>
            <p className="text-xl font-extrabold text-amber-900 mt-1 font-mono">{orderedDeliveredCount}</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center justify-between">
              <span className="text-2xs font-bold uppercase tracking-wider text-slate-600">
                {isPt ? 'Por Iniciar' : 'Not Started'}
              </span>
              <ClipboardList className="w-3.5 h-3.5 text-slate-500" />
            </div>
            <p className="text-xl font-extrabold text-slate-900 mt-1 font-mono">{notStartedCount}</p>
          </div>

          <div
            className={`rounded-xl border p-3 col-span-2 sm:col-span-1 ${
              overBudgetTasks.length > 0
                ? 'border-rose-200 bg-rose-50/70'
                : 'border-slate-200 bg-slate-50'
            }`}
          >
            <div className="flex items-center justify-between">
              <span
                className={`text-2xs font-bold uppercase tracking-wider ${
                  overBudgetTasks.length > 0 ? 'text-rose-700' : 'text-slate-600'
                }`}
              >
                {isPt ? 'Acima Orçam.' : 'Over Budget'}
              </span>
              <AlertTriangle
                className={`w-3.5 h-3.5 ${
                  overBudgetTasks.length > 0 ? 'text-rose-600' : 'text-slate-400'
                }`}
              />
            </div>
            <p
              className={`text-xl font-extrabold mt-1 font-mono ${
                overBudgetTasks.length > 0 ? 'text-rose-900' : 'text-slate-900'
              }`}
            >
              {overBudgetTasks.length}
            </p>
          </div>
        </div>

        {/* Overdue & Next 4 Weeks Activities */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          {/* Overdue Activities */}
          <div
            className={`rounded-xl border p-4 space-y-3 ${
              overdueActivities.length > 0
                ? 'border-rose-200 bg-rose-50/40'
                : 'border-slate-200/80 bg-slate-50/50'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle
                  className={`w-4 h-4 shrink-0 ${
                    overdueActivities.length > 0 ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                />
                <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                  {isPt ? 'Atividades em Atraso' : 'Overdue Activities'}
                </h3>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-2xs font-bold font-mono ${
                  overdueActivities.length > 0
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                {overdueActivities.length}
              </span>
            </div>

            {overdueActivities.length === 0 ? (
              <div className="flex items-center gap-2 py-4 px-3 rounded-lg bg-white/80 border border-slate-200/60 text-xs text-slate-500">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>
                  {isPt
                    ? 'Nenhuma atividade em atraso — projeto em dia!'
                    : 'No overdue activities — schedule is on track.'}
                </span>
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {overdueActivities.map((item) => {
                  const daysLate = Math.abs(item.daysDelta);
                  const sourceLabel =
                    item.source === 'phase'
                      ? isPt
                        ? 'Fase'
                        : 'Phase'
                      : item.source === 'task'
                      ? isPt
                        ? 'Tarefa'
                        : 'Task'
                      : isPt
                      ? 'Imóvel'
                      : 'Property';

                  return (
                    <div
                      key={item.id}
                      onClick={item.onClick}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          item.onClick?.();
                        }
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-white border border-rose-200/80 hover:border-rose-400 hover:shadow-xs transition-all cursor-pointer flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                          <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold uppercase">
                            {sourceLabel}
                          </span>
                          <span className="text-[11px] font-semibold text-rose-600">
                            {isPt ? `${daysLate}d em atraso` : `${daysLate}d overdue`}
                          </span>
                          <span className="text-[11px] text-slate-400">• {item.dateLabel}</span>
                        </div>
                        <p className="text-xs font-bold text-red-700 truncate">
                          {item.title}
                          {item.isCritical && (
                            <span
                              className="text-red-600 font-extrabold ml-0.5"
                              title={isPt ? 'Tarefa Crítica (Rota Crítica)' : 'Critical Path Task'}
                            >
                              *
                            </span>
                          )}
                        </p>
                        {item.subtitle && (
                          <p className="text-2xs text-slate-500 truncate">{item.subtitle}</p>
                        )}
                        {item.linkedCategories && item.linkedCategories.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 mt-1.5">
                            {item.linkedCategories.map((cat) => (
                              <button
                                key={cat.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onNavigateToCategory(cat.id);
                                }}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white border border-blue-200/80 text-[10px] font-semibold transition-colors"
                                title={isPt ? `Abrir mapa de ${cat.label}` : `Open ${cat.label} trade schedule`}
                              >
                                <span>{cat.label}</span>
                                <ArrowRight className="w-2.5 h-2.5" />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Next 4 Weeks Activities */}
          <div className="rounded-xl border border-blue-200/80 bg-blue-50/30 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-blue-600 shrink-0" />
                <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                  {isPt ? 'Próximas 4 Semanas' : 'Next 4 Weeks'}
                </h3>
                <span className="text-2xs text-slate-500 font-medium">({windowRangeLabel})</span>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-2xs font-bold font-mono">
                {upcomingActivities.length}
              </span>
            </div>

            {upcomingActivities.length === 0 ? (
              <div className="flex items-center justify-between gap-2 py-4 px-3 rounded-lg bg-white/80 border border-slate-200/60 text-xs text-slate-500">
                <span>
                  {isPt
                    ? 'Nenhuma atividade prevista nas próximas 4 semanas.'
                    : 'No activities scheduled in the next 4 weeks.'}
                </span>
                {onNavigateToPlan && (
                  <button
                    type="button"
                    onClick={onNavigateToPlan}
                    className="text-blue-600 hover:underline font-semibold shrink-0"
                  >
                    {isPt ? 'Ver Plano' : 'View Plan'}
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {upcomingActivities.map((item) => {
                  const sourceLabel =
                    item.source === 'phase'
                      ? isPt
                        ? 'Fase'
                        : 'Phase'
                      : item.source === 'task'
                      ? isPt
                        ? 'Tarefa'
                        : 'Task'
                      : isPt
                      ? 'Imóvel'
                      : 'Property';

                  const timingLabel = item.isActiveNow
                    ? isPt
                      ? 'Em curso'
                      : 'Active now'
                    : item.daysDelta === 0
                    ? isPt
                      ? 'Hoje'
                      : 'Today'
                    : item.daysDelta === 1
                    ? isPt
                      ? 'Amanhã'
                      : 'Tomorrow'
                    : isPt
                    ? `Em ${item.daysDelta}d`
                    : `In ${item.daysDelta}d`;

                  return (
                    <div
                      key={item.id}
                      onClick={item.onClick}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          item.onClick?.();
                        }
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-white border border-slate-200 hover:border-blue-300 hover:shadow-xs transition-all cursor-pointer flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                              item.source === 'phase'
                                ? 'bg-indigo-100 text-indigo-700'
                                : item.source === 'task'
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {sourceLabel}
                          </span>
                          <span
                            className={`text-[11px] font-semibold ${
                              item.isActiveNow ? 'text-blue-600' : 'text-slate-600'
                            }`}
                          >
                            {timingLabel}
                          </span>
                          <span className="text-[11px] text-slate-400">• {item.dateLabel}</span>
                        </div>
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {item.title}
                          {item.isCritical && (
                            <span
                              className="text-red-600 font-extrabold ml-0.5"
                              title={isPt ? 'Tarefa Crítica (Rota Crítica)' : 'Critical Path Task'}
                            >
                              *
                            </span>
                          )}
                        </p>
                        {item.subtitle && (
                          <p className="text-2xs text-slate-500 truncate">{item.subtitle}</p>
                        )}
                        {item.linkedCategories && item.linkedCategories.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 mt-1.5">
                            {item.linkedCategories.map((cat) => (
                              <button
                                key={cat.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onNavigateToCategory(cat.id);
                                }}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white border border-blue-200/80 text-[10px] font-semibold transition-colors"
                                title={isPt ? `Abrir mapa de ${cat.label}` : `Open ${cat.label} trade schedule`}
                              >
                                <span>{cat.label}</span>
                                <ArrowRight className="w-2.5 h-2.5" />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. Spreadsheet Navigation Shortcuts (matching Hub row 12-20) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Home className="w-4 h-4 text-blue-600" />
            <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">
              {t('navigation')}
            </h2>
          </div>
          <span className="text-xs text-slate-400">
            {isPt ? "Clique em 'IR' para aceder ao cronograma da especialidade" : "Click 'GO' to jump directly to any trade schedule"}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* General column */}
          <div className="bg-slate-50/80 rounded-xl p-3.5 border border-slate-200/70 space-y-2">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider pb-1 border-b border-slate-200">
              {isPt ? 'Geral' : 'General'}
            </h3>
            {categories.filter(c => c.group === 'General').map(cat => (
              <div key={cat.id} className="flex items-center justify-between py-1">
                <span className="text-xs sm:text-sm font-medium text-slate-800">
                  {isPt ? cat.namePt : cat.name}
                </span>
                <button
                  onClick={() => onNavigateToCategory(cat.id)}
                  className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-2xs flex items-center gap-1"
                >
                  <span>{t('go')}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          {/* FF&E and Furniture */}
          <div className="bg-slate-50/80 rounded-xl p-3.5 border border-slate-200/70 space-y-2">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider pb-1 border-b border-slate-200">
              {isPt ? 'Móveis, Utensílios e Equipamentos' : 'FF&E & Furniture'}
            </h3>
            {categories.filter(c => c.group === 'FF&E and Furniture').map(cat => (
              <div key={cat.id} className="flex items-center justify-between py-1">
                <span className="text-xs sm:text-sm font-medium text-slate-800">
                  {isPt ? cat.namePt : cat.name}
                </span>
                <button
                  onClick={() => onNavigateToCategory(cat.id)}
                  className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-2xs flex items-center gap-1"
                >
                  <span>{t('go')}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          {/* Finishes */}
          <div className="bg-slate-50/80 rounded-xl p-3.5 border border-slate-200/70 space-y-2">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider pb-1 border-b border-slate-200">
              {isPt ? 'Acabamentos' : 'Finishes'}
            </h3>
            {categories.filter(c => c.group === 'Finishes').map(cat => (
              <div key={cat.id} className="flex items-center justify-between py-1">
                <span className="text-xs sm:text-sm font-medium text-slate-800">
                  {isPt ? cat.namePt : cat.name}
                </span>
                <button
                  onClick={() => onNavigateToCategory(cat.id)}
                  className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-2xs flex items-center gap-1"
                >
                  <span>{t('go')}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3. Cost Summary Metric Cards (Renovation Hub Row 22-27) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Wallet className="w-5 h-5 text-blue-600" />
            <span>{t('costSummary')}</span>
          </h2>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
            {metrics.percentUsed.toFixed(1)}% {t('budgetUsed')}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {/* Card 1: Total Proposed Budget */}
          <MetricCard
            title={t('totalBudgetCost')}
            value={formatCurrency(metrics.totalProposedBudget, project.currencySymbol)}
            subtitle={isPt ? "Dotações de âmbito combinadas" : "Combined scope allocations"}
            icon={Wallet}
            badge={{ text: isPt ? 'Referência' : 'Baseline', variant: 'neutral' }}
          />

          {/* Card 2: Total Actual Cost */}
          <MetricCard
            title={t('totalActualCost')}
            value={formatCurrency(metrics.totalActualCost, project.currencySymbol)}
            subtitle={isPt ? "Custos faturados e comprometidos" : "Invoiced & committed costs"}
            icon={DollarSign}
            badge={{
              text: `${metrics.percentUsed.toFixed(1)}% ${isPt ? 'do orçamento' : 'of budget'}`,
              variant: metrics.percentUsed > 100 ? 'danger' : 'info',
            }}
          />

          {/* Card 3: Cost Difference */}
          <MetricCard
            title={t('costDifference')}
            value={formatCurrency(Math.abs(metrics.costDifference), project.currencySymbol)}
            subtitle={metrics.isUnderBudget ? (isPt ? 'Excedente restante' : 'Remaining surplus') : (isPt ? 'Excesso de custo' : 'Cost overrun')}
            icon={metrics.isUnderBudget ? TrendingDown : TrendingUp}
            badge={{
              text: metrics.isUnderBudget ? `▼ ${t('underBudget')}` : `▲ ${t('overBudget')}`,
              variant: metrics.isUnderBudget ? 'success' : 'danger',
            }}
          />

          {/* Card 4: Biggest Cost Area */}
          <MetricCard
            title={t('biggestCostArea')}
            value={isPt ? metrics.biggestCostArea.namePt : metrics.biggestCostArea.name}
            subtitle={formatCurrency(metrics.biggestCostArea.cost, project.currencySymbol)}
            icon={PieChart}
            badge={{ text: isPt ? 'Maior gasto' : 'Highest spend', variant: 'warning' }}
          />

          {/* Card 5: Focus Area Cost (Interactive Hub Formula) */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  {t('focusAreaCost')}
                </p>
                <Target className="w-4 h-4 text-blue-600" />
              </div>
              <h3 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1.5 tracking-tight">
                {formatCurrency(metrics.focusAreaCost, project.currencySymbol)}
              </h3>
            </div>

            <div className="mt-3 pt-2 border-t border-slate-100">
              <label className="block text-2xs font-semibold text-slate-500 uppercase mb-1">
                {t('selectFocusArea')}
              </label>
              <select
                value={selectedFocusCategory}
                onChange={(e) => onFocusCategoryChange(e.target.value)}
                className="w-full text-xs font-semibold rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isPt ? c.namePt : c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Visual Analytics & Comparison Charts */}
      <BudgetCharts
        categorySummaries={metrics.categorySummaries}
        groupSummaries={metrics.groupSummaries}
        totalBudget={metrics.totalProposedBudget}
        totalActual={metrics.totalActualCost}
        currencySymbol={project.currencySymbol}
      />

      {/* 4. Overall Summary Table (Renovation Hub Row 32-45) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
              {t('overallSummary')}
            </h2>
            <p className="text-xs text-slate-500">
              {isPt
                ? "Comparação categoria a categoria dos orçamentos previstos com os custos reais"
                : "Category by category comparison of proposed budgets against actual costs"}
            </p>
          </div>

          {/* Category Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {[
              { id: 'all', label: t('allCategories') },
              { id: 'General', label: isPt ? 'Geral' : 'General' },
              { id: 'FF&E', label: 'FF&E' },
              { id: 'Finishes', label: isPt ? 'Acabamentos' : 'Finishes' }
            ].map((chip) => (
              <button
                key={chip.id}
                onClick={() => setActiveFilterChip(chip.id)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                  activeFilterChip === chip.id
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs font-semibold uppercase tracking-wider">
                <th className="py-3 px-4 sm:px-6">{isPt ? 'Categoria' : 'Category'}</th>
                <th className="py-3 px-4 text-right">{t('proposedBudget')}</th>
                <th className="py-3 px-4 text-right">{t('totalActualCost')}</th>
                <th className="py-3 px-4 text-center">{t('budgetUsed')}</th>
                <th className="py-3 px-4 text-right">{t('remainingBudget')}</th>
                <th className="py-3 px-4 text-right">{isPt ? 'Ações' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCategories.map((cat) => {
                const isOver = cat.cost > cat.budget;
                const percent = cat.usedPercent;

                return (
                  <tr key={cat.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 sm:px-6 font-semibold text-slate-900">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-blue-600" />
                        <span>{isPt ? cat.namePt : cat.name}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-700 font-mono">
                      {formatCurrency(cat.budget, project.currencySymbol)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-slate-900 font-mono">
                      {formatCurrency(cat.cost, project.currencySymbol)}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-center gap-2 max-w-[140px] mx-auto">
                        <div className="flex-1 bg-slate-100 rounded-full h-2 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              percent > 100
                                ? 'bg-rose-500'
                                : percent > 85
                                ? 'bg-amber-500'
                                : 'bg-blue-600'
                            }`}
                            style={{ width: `${Math.min(100, percent)}%` }}
                          />
                        </div>
                        <span
                          className={`text-xs font-semibold font-mono w-10 text-right ${
                            isOver ? 'text-rose-600' : 'text-slate-700'
                          }`}
                        >
                          {percent.toFixed(0)}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-medium">
                      <span
                        className={
                          cat.remaining >= 0 ? 'text-emerald-700' : 'text-rose-600 font-bold'
                        }
                      >
                        {formatCurrency(cat.remaining, project.currencySymbol)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => onNavigateToCategory(cat.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800"
                      >
                        <span>{t('viewSchedule')}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100/80 font-bold border-t-2 border-slate-300 text-slate-900 text-xs sm:text-sm">
                <td className="py-3.5 px-4 sm:px-6 uppercase">{isPt ? 'Total Geral' : 'Grand Total'}</td>
                <td className="py-3.5 px-4 text-right font-mono">
                  {formatCurrency(metrics.totalProposedBudget, project.currencySymbol)}
                </td>
                <td className="py-3.5 px-4 text-right font-mono text-blue-700">
                  {formatCurrency(metrics.totalActualCost, project.currencySymbol)}
                </td>
                <td className="py-3.5 px-4 text-center font-mono">
                  {metrics.percentUsed.toFixed(1)}%
                </td>
                <td
                  className={`py-3.5 px-4 text-right font-mono ${
                    metrics.isUnderBudget ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {formatCurrency(metrics.costDifference, project.currencySymbol)}
                </td>
                <td className="py-3.5 px-4" />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* 5. Category Summary & Area Summary (Row 47-54) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Summary (FF&E, Furniture, Finishes, Build, Hardware & Lighting) */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs">
          <h3 className="text-base font-bold text-slate-900 mb-1">
            {t('categorySummary')}
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            {isPt ? "Gastos agregados por grandes categorias de aquisição" : "Aggregated spend across macro procurement categories"}
          </p>
          <div className="space-y-3.5">
            {metrics.groupSummaries.map((grp) => {
              const maxCost = Math.max(...metrics.groupSummaries.map((g) => g.cost), 1);
              const barPercent = Math.min(100, (grp.cost / maxCost) * 100);

              return (
                <div key={grp.name} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold text-slate-700">
                    <span>{isPt ? grp.namePt : grp.name}</span>
                    <span className="font-mono text-slate-900">
                      {formatCurrency(grp.cost, project.currencySymbol)}
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-blue-600 to-indigo-600 h-full rounded-full transition-all duration-500"
                      style={{ width: `${barPercent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Area Summary (Build, Kitchen, Bathroom, Bedrooms, Living) */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs">
          <h3 className="text-base font-bold text-slate-900 mb-1">
            {t('areaSummary')}
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            {isPt ? "Capital total alocado por zona física do imóvel" : "Total capital deployed per physical zone of the property"}
          </p>
          <div className="space-y-3.5">
            {metrics.areaSummaries.map((area) => {
              const maxCost = Math.max(...metrics.areaSummaries.map((a) => a.cost), 1);
              const barPercent = Math.min(100, (area.cost / maxCost) * 100);

              return (
                <div key={area.name} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold text-slate-700">
                    <span>{isPt ? area.namePt : area.name}</span>
                    <span className="font-mono text-slate-900">
                      {formatCurrency(area.cost, project.currencySymbol)}
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-emerald-600 to-teal-600 h-full rounded-full transition-all duration-500"
                      style={{ width: `${barPercent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 6. Room & Trade Breakdowns (Row 56-79) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {t('roomBreakdowns')}
            </h3>
            <p className="text-xs text-slate-500">
              {isPt ? "Distribuição detalhada de custos por divisões e fases de construção" : "Granular cost distribution across rooms and build stages"}
            </p>
          </div>

          {/* Breakdown Tabs */}
          <div className="flex p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-medium">
            <button
              onClick={() => setActiveBreakdownTab('build')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activeBreakdownTab === 'build'
                  ? 'bg-white text-blue-700 shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isPt ? 'Construção (11 Fases)' : 'Build (11 Stages)'}
            </button>
            <button
              onClick={() => setActiveBreakdownTab('ffe')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activeBreakdownTab === 'ffe'
                  ? 'bg-white text-blue-700 shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isPt ? 'Divisões FF&E' : 'FF&E Rooms'}
            </button>
            <button
              onClick={() => setActiveBreakdownTab('furniture')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activeBreakdownTab === 'furniture'
                  ? 'bg-white text-blue-700 shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isPt ? 'Divisões de Mobiliário' : 'Furniture Rooms'}
            </button>
            <button
              onClick={() => setActiveBreakdownTab('finishes')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                activeBreakdownTab === 'finishes'
                  ? 'bg-white text-blue-700 shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isPt ? 'Divisões de Acabamentos' : 'Finishes Rooms'}
            </button>
          </div>
        </div>

        {/* Selected Breakdown Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {metrics.roomBreakdowns[activeBreakdownTab].map((item, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/60 hover:bg-slate-50 transition-colors flex items-center justify-between"
            >
              <div className="min-w-0 pr-2">
                <p className="text-xs font-semibold text-slate-800 truncate">
                  {isPt ? item.roomPt : item.room}
                </p>
                <span className="text-2xs text-slate-400 uppercase tracking-wide">
                  {isPt ? `Secção #${idx + 1}` : `Section #${idx + 1}`}
                </span>
              </div>
              <span className="text-xs sm:text-sm font-bold text-slate-900 font-mono shrink-0">
                {formatCurrency(item.cost, project.currencySymbol)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Floorplan Preview Modal */}
      {isFloorplanModalOpen && project.floorplanUrl && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setIsFloorplanModalOpen(false)}
        >
          <div
            className="relative bg-white rounded-3xl max-w-4xl w-full p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Layers className="w-5 h-5 text-blue-600" />
                  <span>
                    {project.projectName} — {isPt ? 'Planta Arquitetônica' : 'Architectural Floorplan'}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {project.totalSize || 350} {project.sizeUnit || 'm²'} • {project.rooms?.length || 0}{' '}
                  {isPt ? 'cômodos' : 'rooms'}
                  {project.floorplanName && (
                    <span className="ml-2 font-mono text-slate-400">• {project.floorplanName}</span>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsFloorplanModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                title={isPt ? 'Fechar' : 'Close'}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Robust Floorplan Viewer Supporting Both PDF Documents & High-Res Images */}
            <FloorplanViewer
              url={project.floorplanUrl}
              name={project.floorplanName}
              projectName={project.projectName}
              totalSize={project.totalSize}
              sizeUnit={project.sizeUnit}
              rooms={project.rooms}
              isPt={isPt}
              maxHeight="max-h-[62vh]"
            />
          </div>
        </div>
      )}

      {/* Standalone Suppliers Directory Modal */}
      <SupplierModal
        isOpen={isSupplierModalOpen}
        onClose={() => setIsSupplierModalOpen(false)}
        tasks={tasks}
      />
    </div>
  );
};
