import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Search,
  Plus,
  Paperclip,
  ExternalLink,
  Edit2,
  Trash2,
  Filter,
  DollarSign,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  Clock,
  PackageCheck,
  AlertCircle,
  Truck,
  Building,
  Layers,
  ArrowUpDown,
  FileSpreadsheet,
  CheckSquare,
  Square,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { Task, Category, TaskStatus, ProjectDetails, ProjectPlanPhase } from '../types';
import { formatCurrency } from '../services/calculationService';
import { generateTasksCsv, downloadCsv } from '../services/exportService';
import { SupplierModal } from './SupplierModal';

interface ScheduleViewProps {
  categories: Category[];
  tasks: Task[];
  selectedCategoryId: string;
  onSelectCategory: (id: string) => void;
  onOpenAttachments: (task: Task) => void;
  onAddTask: () => void;
  onEditTask: (task: Task, mode?: 'display' | 'edit') => void;
  onDeleteTask: (taskId: string) => void;
  onBulkUpdateTasks?: (updatedTasks: Task[]) => void;
  onBulkDeleteTasks?: (taskIds: string[]) => void;
  project: ProjectDetails;
  phases?: ProjectPlanPhase[];
  onNavigateToPlan?: () => void;
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  categories,
  tasks,
  selectedCategoryId,
  onSelectCategory,
  onOpenAttachments,
  onAddTask,
  onEditTask,
  onDeleteTask,
  onBulkUpdateTasks,
  onBulkDeleteTasks,
  project,
  phases = [],
  onNavigateToPlan,
}) => {
  const { t, i18n } = useTranslation();
  const isPt = i18n.language.startsWith('pt');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedSection, setSelectedSection] = useState<string>('all');
  const [selectedRoom, setSelectedRoom] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'default' | 'overrun' | 'budget-desc' | 'cost-desc' | 'name'>('default');
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());
  const [mobileCardIndex, setMobileCardIndex] = useState(0);
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);

  // Active Category
  const activeCategory = categories.find((c) => c.id === selectedCategoryId) || categories[0];

  // Filter tasks for the selected category
  const categoryTasks = useMemo(() => {
    return tasks.filter((t) => t.categoryId === selectedCategoryId);
  }, [tasks, selectedCategoryId]);

  // Extract unique sections in this category for filtering
  const sections = useMemo(() => {
    const set = new Set<string>();
    categoryTasks.forEach((t) => {
      if (t.section) set.add(t.section);
    });
    return Array.from(set);
  }, [categoryTasks]);

  // Apply search, status, and section filters
  const filteredTasks = useMemo(() => {
    return categoryTasks.filter((task) => {
      // Search filter
      const matchesSearch =
        searchQuery.trim() === '' ||
        task.taskName.en.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.taskName.pt?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.scope.en.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.scope.pt?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.contractorName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.productCode?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.drawingRef?.toLowerCase().includes(searchQuery.toLowerCase());

      // Status filter
      const matchesStatus =
        selectedStatus === 'all' || task.status === selectedStatus;

      // Section filter
      const matchesSection =
        selectedSection === 'all' || task.section === selectedSection;

      // Room filter
      const matchesRoom =
        selectedRoom === 'all' || task.roomId === selectedRoom;

      return matchesSearch && matchesStatus && matchesSection && matchesRoom;
    });
  }, [categoryTasks, searchQuery, selectedStatus, selectedSection, selectedRoom]);

  // Apply sorting
  const sortedAndFilteredTasks = useMemo(() => {
    const list = [...filteredTasks];
    switch (sortBy) {
      case 'overrun':
        return list.sort((a, b) => {
          const overrunA = (a.actualCost || 0) - (a.estimatedBudget || 0);
          const overrunB = (b.actualCost || 0) - (b.estimatedBudget || 0);
          return overrunB - overrunA;
        });
      case 'budget-desc':
        return list.sort((a, b) => (b.estimatedBudget || 0) - (a.estimatedBudget || 0));
      case 'cost-desc':
        return list.sort((a, b) => (b.actualCost || 0) - (a.actualCost || 0));
      case 'name':
        return list.sort((a, b) => {
          const nameA = isPt ? a.taskName.pt || a.taskName.en : a.taskName.en;
          const nameB = isPt ? b.taskName.pt || b.taskName.en : b.taskName.en;
          return nameA.localeCompare(nameB);
        });
      default:
        return list;
    }
  }, [filteredTasks, sortBy, isPt]);

  // Batch actions
  const handleToggleSelectTask = (id: string) => {
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleSelectAll = () => {
    if (selectedTaskIds.size === sortedAndFilteredTasks.length && sortedAndFilteredTasks.length > 0) {
      setSelectedTaskIds(new Set());
    } else {
      setSelectedTaskIds(new Set(sortedAndFilteredTasks.map((t) => t.id)));
    }
  };

  const handleBulkStatusChange = (newStatus: TaskStatus) => {
    if (!onBulkUpdateTasks || selectedTaskIds.size === 0) return;
    const toUpdate = tasks
      .filter((t) => selectedTaskIds.has(t.id))
      .map((t) => ({ ...t, status: newStatus }));
    onBulkUpdateTasks(toUpdate);
    setSelectedTaskIds(new Set());
  };

  const handleBulkDelete = () => {
    if (!onBulkDeleteTasks || selectedTaskIds.size === 0) return;
    onBulkDeleteTasks(Array.from(selectedTaskIds));
    setSelectedTaskIds(new Set());
  };

  const handleExportCategoryCsv = () => {
    const csv = generateTasksCsv(categoryTasks, categories, project, isPt);
    const catName = isPt ? activeCategory.namePt : activeCategory.name;
    const filename = `${project.projectName.replace(/\s+/g, '_')}_${catName.replace(/\s+/g, '_')}.csv`;
    downloadCsv(filename, csv);
  };

  // Category totals
  const totalCategoryBudget = categoryTasks.reduce((sum, t) => sum + (t.estimatedBudget || 0), 0);
  const totalCategoryCost = categoryTasks.reduce((sum, t) => sum + (t.actualCost || 0), 0);
  const remainingBudget = totalCategoryBudget - totalCategoryCost;
  const percentUsed = totalCategoryBudget > 0 ? (totalCategoryCost / totalCategoryBudget) * 100 : 0;

  // Status badge helper
  const getStatusBadge = (status?: TaskStatus) => {
    switch (status) {
      case 'Completed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-2xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle className="w-3 h-3" />
            <span>{t('completed')}</span>
          </span>
        );
      case 'In Progress':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-2xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <Clock className="w-3 h-3" />
            <span>{t('inProgress')}</span>
          </span>
        );
      case 'Ordered':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-2xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
            <PackageCheck className="w-3 h-3" />
            <span>{t('ordered')}</span>
          </span>
        );
      case 'Delivered':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-2xs font-semibold bg-teal-50 text-teal-700 border border-teal-200">
            <Truck className="w-3 h-3" />
            <span>{t('delivered')}</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-2xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
            <AlertCircle className="w-3 h-3" />
            <span>{t('notStarted')}</span>
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 pb-20">
      {/* 1. Category Switcher Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-2 shadow-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {categories.map((cat) => {
            const isSelected = cat.id === selectedCategoryId;
            return (
              <button
                key={cat.id}
                onClick={() => {
                  onSelectCategory(cat.id);
                  setSelectedSection('all');
                  setMobileCardIndex(0);
                }}
                className={`px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap flex items-center gap-2 ${
                  isSelected
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <span>{isPt ? cat.namePt : cat.name}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-2xs font-mono ${
                    isSelected ? 'bg-blue-700 text-white' : 'bg-slate-200/70 text-slate-700'
                  }`}
                >
                  {tasks.filter((t) => t.categoryId === cat.id).length}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Category Overview Header (Proposed vs Actual vs Remaining) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 uppercase">
                {activeCategory?.group}
              </span>
              <span className="text-xs text-slate-400">•</span>
              <span className="text-xs text-slate-500">
                {categoryTasks.length} line items specified
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {isPt ? activeCategory?.namePt : activeCategory?.name} {t('schedules')}
            </h1>
          </div>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3 sm:p-4 rounded-xl border border-slate-200/80">
            <div>
              <p className="text-2xs font-semibold uppercase text-slate-400">
                {t('proposedBudget')}
              </p>
              <p className="text-base sm:text-lg font-bold text-slate-900 font-mono">
                {formatCurrency(totalCategoryBudget, project.currencySymbol)}
              </p>
            </div>
            <div>
              <p className="text-2xs font-semibold uppercase text-slate-400">
                {t('totalActualCost')}
              </p>
              <p className="text-base sm:text-lg font-bold text-blue-700 font-mono">
                {formatCurrency(totalCategoryCost, project.currencySymbol)}
              </p>
            </div>
            <div>
              <p className="text-2xs font-semibold uppercase text-slate-400">
                {t('remainingBudget')}
              </p>
              <p
                className={`text-base sm:text-lg font-bold font-mono ${
                  remainingBudget >= 0 ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {formatCurrency(remainingBudget, project.currencySymbol)}
              </p>
            </div>
            <div>
              <p className="text-2xs font-semibold uppercase text-slate-400">
                {t('budgetUsed')}
              </p>
              <div className="flex items-center gap-2">
                <span className="text-base sm:text-lg font-bold text-slate-900 font-mono">
                  {percentUsed.toFixed(0)}%
                </span>
                <div className="w-12 bg-slate-200 rounded-full h-1.5 overflow-hidden hidden sm:block">
                  <div
                    className={`h-full rounded-full ${
                      percentUsed > 100 ? 'bg-rose-500' : 'bg-blue-600'
                    }`}
                    style={{ width: `${Math.min(100, percentUsed)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Toolbar (Search, Status Filter, Section Filter, Add Task) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-3 shadow-xs flex flex-wrap lg:flex-nowrap items-center gap-2">
        {/* Search */}
        <div className="relative flex-1 min-w-[160px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all text-slate-900 placeholder:text-slate-400 font-medium"
          />
        </div>

        {/* Filters & Actions */}
        <div className="flex flex-wrap lg:flex-nowrap items-center gap-1.5 shrink-0">
          {/* Sort By Filter */}
          <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl px-2 py-1.5">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <select
              value={sortBy}
              onChange={(e: any) => setSortBy(e.target.value)}
              className="text-xs bg-transparent font-semibold text-slate-800 focus:outline-none cursor-pointer max-w-[115px] truncate"
            >
              <option value="default">{isPt ? 'Ordem Padrão' : 'Default Order'}</option>
              <option value="overrun">{isPt ? '⚠️ Maior Excesso (Overrun)' : '⚠️ Highest Cost Overrun'}</option>
              <option value="budget-desc">{isPt ? 'Maior Orçamento' : 'Highest Budget'}</option>
              <option value="cost-desc">{isPt ? 'Maior Custo Real' : 'Highest Actual Cost'}</option>
              <option value="name">{isPt ? 'Nome (A-Z)' : 'Task Name (A-Z)'}</option>
            </select>
          </div>

          {/* Section filter */}
          {sections.length > 0 && (
            <select
              value={selectedSection}
              onChange={(e) => setSelectedSection(e.target.value)}
              className="text-xs rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 max-w-[135px] truncate"
            >
              <option value="all">All Sections ({sections.length})</option>
              {sections.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}

          {/* Room filter */}
          {project.rooms && project.rooms.length > 0 && (
            <select
              value={selectedRoom}
              onChange={(e) => setSelectedRoom(e.target.value)}
              className="text-xs rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 max-w-[125px] truncate"
            >
              <option value="all">All Rooms ({project.rooms.length})</option>
              {project.rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {isPt ? r.namePt : r.name}
                </option>
              ))}
            </select>
          )}

          {/* Status filter */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="text-xs rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 max-w-[115px] truncate"
          >
            <option value="all">{t('allStatuses')}</option>
            <option value="Not Started">{t('notStarted')}</option>
            <option value="In Progress">{t('inProgress')}</option>
            <option value="Ordered">{t('ordered')}</option>
            <option value="Delivered">{t('delivered')}</option>
            <option value="Completed">{t('completed')}</option>
          </select>

          {/* Export Category to CSV Button */}
          <button
            onClick={handleExportCategoryCsv}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-all shadow-xs whitespace-nowrap shrink-0"
            title={isPt ? 'Exportar categoria para planilha CSV' : 'Export category tasks to CSV'}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="hidden sm:inline">CSV</span>
          </button>

          {/* Manage Suppliers Button */}
          <button
            type="button"
            onClick={() => setIsSupplierModalOpen(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-all shadow-xs whitespace-nowrap shrink-0"
            title={isPt ? 'Gerir fornecedores' : 'Manage suppliers'}
          >
            <Truck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span className="hidden sm:inline">{t('suppliers')}</span>
          </button>

          {/* Add Task Button */}
          <button
            onClick={onAddTask}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-all shadow-sm whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>{t('addTask')}</span>
          </button>
        </div>
      </div>

      {/* Floating / Sticky Batch Action Bar when tasks are selected */}
      {selectedTaskIds.size > 0 && (
        <div className="bg-slate-900 text-white rounded-2xl p-3 sm:p-4 shadow-xl border border-slate-700 flex flex-wrap items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-blue-500/20 text-blue-300 font-mono text-xs font-bold">
              {selectedTaskIds.size} {isPt ? 'selecionadas' : 'selected'}
            </span>
            <span className="text-xs text-slate-300 hidden sm:inline">
              {isPt ? 'Ações em lote:' : 'Bulk actions:'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-2xs text-slate-400 mr-1">{isPt ? 'Mudar status:' : 'Mark as:'}</span>
            {(['Not Started', 'In Progress', 'Ordered', 'Delivered', 'Completed'] as TaskStatus[]).map((st) => (
              <button
                key={st}
                onClick={() => handleBulkStatusChange(st)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white text-xs font-medium border border-slate-700 transition-colors"
              >
                {st}
              </button>
            ))}

            {onBulkDeleteTasks && (
              <button
                onClick={handleBulkDelete}
                className="px-3 py-1 rounded-lg bg-rose-600/30 hover:bg-rose-600 text-rose-200 hover:text-white text-xs font-medium border border-rose-500/40 transition-colors ml-1 flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" />
                <span>{isPt ? 'Eliminar' : 'Delete'}</span>
              </button>
            )}

            <button
              onClick={() => setSelectedTaskIds(new Set())}
              className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-400 hover:text-slate-200 text-xs transition-colors ml-1"
            >
              {isPt ? 'Limpar' : 'Clear'}
            </button>
          </div>
        </div>
      )}

      {/* 4. Desktop Table View */}
      <div className="hidden lg:block bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs font-semibold uppercase tracking-wider">
                <th className="py-3.5 px-4 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={sortedAndFilteredTasks.length > 0 && sortedAndFilteredTasks.every((t) => selectedTaskIds.has(t.id))}
                    onChange={handleToggleSelectAll}
                    className="rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                    aria-label="Select all tasks"
                  />
                </th>
                <th className="py-3.5 px-4 w-28">{t('status')}</th>
                <th className="py-3.5 px-4">{t('task')}</th>
                <th className="py-3.5 px-4">Section / Room</th>
                <th className="py-3.5 px-4">{t('scope')}</th>
                <th className="py-3.5 px-4">{t('contractor')}</th>
                <th className="py-3.5 px-4 text-right">{t('budget')}</th>
                <th className="py-3.5 px-4 text-right">{t('actual')}</th>
                <th className="py-3.5 px-4 text-center">Docs & Links</th>
                <th className="py-3.5 px-4 text-right">{t('actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedAndFilteredTasks.length > 0 ? (
                sortedAndFilteredTasks.map((task) => {
                  const attachmentsCount = task.attachments?.length || 0;
                  const urlsCount = task.externalUrls?.length || 0;
                  const taskTitle = isPt ? task.taskName.pt || task.taskName.en : task.taskName.en;
                  const scopeDesc = isPt ? task.scope.pt || task.scope.en : task.scope.en;
                  const isSelected = selectedTaskIds.has(task.id);
                  const isCriticalTask = Boolean(task.isCritical || task.priority === 'critical');
                  const todayIso = new Date().toISOString().split('T')[0];
                  const isOverdueTask =
                    task.status !== 'Completed' && Boolean(task.targetDate) && task.targetDate! < todayIso;

                  return (
                    <tr
                      key={task.id}
                      onClick={() => onEditTask(task, 'display')}
                      className={`cursor-pointer transition-colors group ${
                        isSelected
                          ? 'bg-blue-50/60 hover:bg-blue-50/80'
                          : isOverdueTask
                          ? 'bg-red-50/40 hover:bg-red-50/70'
                          : 'hover:bg-blue-50/50'
                      }`}
                      title={isPt ? 'Clique para ver detalhes da tarefa' : 'Click row to view task details'}
                    >
                      <td className="py-3.5 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelectTask(task.id)}
                          className="rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                          aria-label={`Select ${taskTitle}`}
                        />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col items-start gap-1">
                          {getStatusBadge(task.status)}
                          {isOverdueTask && (
                            <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[9px] font-bold uppercase tracking-wider">
                              {isPt ? 'Em Atraso' : 'Overdue'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td
                        className={`py-3.5 px-4 font-semibold max-w-[220px] ${
                          isOverdueTask ? 'text-red-700' : 'text-slate-900'
                        }`}
                      >
                        <div className="flex items-center gap-0.5 min-w-0">
                          <span className="truncate" title={taskTitle}>
                            {taskTitle}
                          </span>
                          {isCriticalTask && (
                            <span
                              className="text-red-600 font-extrabold text-sm leading-none shrink-0"
                              title={isPt ? 'Tarefa Crítica (Rota Crítica)' : 'Critical Path Task'}
                            >
                              *
                            </span>
                          )}
                        </div>
                        {task.drawingRef && (
                          <span className="text-2xs text-slate-400 font-mono">
                            Ref: {task.drawingRef}
                          </span>
                        )}
                        {(task.startDate || task.targetDate) && (
                          <div
                            className={`flex items-center gap-1 text-2xs font-mono mt-0.5 ${
                              isOverdueTask ? 'text-red-600 font-semibold' : 'text-slate-500'
                            }`}
                          >
                            <Clock
                              className={`w-2.5 h-2.5 shrink-0 ${
                                isOverdueTask ? 'text-red-500' : 'text-blue-500'
                              }`}
                            />
                            <span>
                              {task.startDate && task.targetDate
                                ? `${task.startDate} → ${task.targetDate}`
                                : task.startDate
                                ? `${isPt ? 'Início' : 'Start'}: ${task.startDate}`
                                : `${isPt ? 'Limite' : 'Due'}: ${task.targetDate}`}
                            </span>
                          </div>
                        )}
                        {((task.predecessorIds?.length || 0) > 0 || (task.successorIds?.length || 0) > 0) && (
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-medium mt-0.5">
                            {(task.predecessorIds?.length || 0) > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                ← {task.predecessorIds?.length} {isPt ? 'pred' : 'pred'}
                              </span>
                            )}
                            {(task.successorIds?.length || 0) > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                {task.successorIds?.length} {isPt ? 'suc' : 'succ'} →
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col gap-1 items-start">
                          <span className="px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700">
                            {isPt ? task.sectionPt || task.section : task.section}
                          </span>
                          {(() => {
                            const room = project.rooms?.find((r) => r.id === task.roomId);
                            if (!room) return null;
                            return (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-2xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                                <span>📍</span>
                                <span>{isPt ? room.namePt : room.name}</span>
                              </span>
                            );
                          })()}
                          {(() => {
                            const phase = phases.find(
                              (p) => p.id === task.phaseId || (!task.phaseId && p.taskIds.includes(task.id))
                            );
                            if (!phase) return null;
                            return (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onNavigateToPlan?.();
                                }}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-2xs font-semibold bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white border border-blue-200 transition-colors"
                                title={`${isPt ? 'Fase' : 'Phase'} #${phase.phaseNumber}: ${isPt ? phase.namePt : phase.name}`}
                              >
                                <span>{isPt ? 'Fase' : 'Phase'} #{phase.phaseNumber}</span>
                              </button>
                            );
                          })()}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 max-w-xs">
                        <p className="truncate text-xs" title={scopeDesc}>
                          {scopeDesc}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">
                        <span className="text-xs truncate block max-w-[140px]" title={task.contractorName}>
                          {task.contractorName || '—'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-slate-600">
                        {formatCurrency(task.estimatedBudget, project.currencySymbol)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono">
                        <div className="flex flex-col items-end">
                          <span className="font-bold text-slate-900">
                            {formatCurrency(task.actualCost, project.currencySymbol)}
                          </span>
                          {task.actualCost > task.estimatedBudget && task.estimatedBudget > 0 ? (
                            <span className="px-1.5 py-0.2 rounded text-2xs font-bold bg-rose-100 text-rose-700 mt-0.5 whitespace-nowrap">
                              +{formatCurrency(task.actualCost - task.estimatedBudget, project.currencySymbol)}
                            </span>
                          ) : task.actualCost < task.estimatedBudget && task.actualCost > 0 ? (
                            <span className="px-1.5 py-0.2 rounded text-2xs font-bold bg-emerald-100 text-emerald-700 mt-0.5 whitespace-nowrap">
                              -{formatCurrency(task.estimatedBudget - task.actualCost, project.currencySymbol)}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenAttachments(task);
                          }}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                            attachmentsCount > 0 || urlsCount > 0
                              ? 'bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100'
                              : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                          }`}
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                          <span>{attachmentsCount}</span>
                          {urlsCount > 0 && (
                            <>
                              <span className="text-slate-300">|</span>
                              <ExternalLink className="w-3 h-3" />
                              <span>{urlsCount}</span>
                            </>
                          )}
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onEditTask(task, 'edit');
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                            title={t('editTask')}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteTask(task.id);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title={t('deleteTask')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400 text-xs sm:text-sm">
                    No tasks match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Mobile Swipeable / Carousel Cards View */}
      <div className="lg:hidden space-y-4">
        {sortedAndFilteredTasks.length > 0 ? (
          <>
            {/* Carousel navigation pills */}
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-slate-500">
                Item {mobileCardIndex + 1} of {sortedAndFilteredTasks.length}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setMobileCardIndex((prev) => Math.max(0, prev - 1))}
                  disabled={mobileCardIndex === 0}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-30"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setMobileCardIndex((prev) => Math.min(sortedAndFilteredTasks.length - 1, prev + 1))}
                  disabled={mobileCardIndex === sortedAndFilteredTasks.length - 1}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-30"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Active Card */}
            {(() => {
              const task = sortedAndFilteredTasks[mobileCardIndex] || sortedAndFilteredTasks[0];
              const taskTitle = isPt ? task.taskName.pt || task.taskName.en : task.taskName.en;
              const scopeDesc = isPt ? task.scope.pt || task.scope.en : task.scope.en;
              const attachmentsCount = task.attachments?.length || 0;
              const urlsCount = task.externalUrls?.length || 0;

              const isCriticalTask = Boolean(task.isCritical || task.priority === 'critical');
              const todayIso = new Date().toISOString().split('T')[0];
              const isOverdueTask =
                task.status !== 'Completed' && Boolean(task.targetDate) && task.targetDate! < todayIso;

              return (
                <div
                  onClick={() => onEditTask(task, 'display')}
                  className={`rounded-2xl border p-5 shadow-md space-y-4 cursor-pointer transition-all ${
                    isOverdueTask
                      ? 'bg-red-50/40 border-red-300 hover:border-red-400'
                      : 'bg-white border-slate-200/90 hover:border-blue-400'
                  }`}
                  title={isPt ? 'Toque para ver detalhes da tarefa' : 'Tap to view task details'}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                        {getStatusBadge(task.status)}
                        {isOverdueTask && (
                          <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[9px] font-bold uppercase">
                            {isPt ? 'Em Atraso' : 'Overdue'}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded text-2xs font-semibold bg-slate-100 text-slate-700">
                          {isPt ? task.sectionPt || task.section : task.section}
                        </span>
                        {(() => {
                          const room = project.rooms?.find((r) => r.id === task.roomId);
                          if (!room) return null;
                          return (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-2xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                              <span>📍</span>
                              <span>{isPt ? room.namePt : room.name}</span>
                            </span>
                          );
                        })()}
                      </div>
                      <h3
                        className={`text-lg font-bold tracking-tight ${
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
                      </h3>
                      {(task.startDate || task.targetDate) && (
                        <div
                          className={`flex items-center gap-1 text-2xs font-mono mt-1 ${
                            isOverdueTask ? 'text-red-600 font-semibold' : 'text-slate-500'
                          }`}
                        >
                          <Clock className={`w-3 h-3 shrink-0 ${isOverdueTask ? 'text-red-500' : 'text-blue-500'}`} />
                          <span>
                            {task.startDate && task.targetDate
                              ? `${task.startDate} → ${task.targetDate}`
                              : task.startDate
                              ? `${isPt ? 'Início' : 'Start'}: ${task.startDate}`
                              : `${isPt ? 'Limite' : 'Due'}: ${task.targetDate}`}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-100 leading-relaxed">
                    {scopeDesc}
                  </p>

                  <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      <span className="text-slate-400 block text-2xs font-semibold uppercase">
                        {t('budget')}
                      </span>
                      <span className="text-sm font-bold font-mono text-slate-800">
                        {formatCurrency(task.estimatedBudget, project.currencySymbol)}
                      </span>
                    </div>

                    <div className="bg-blue-50/70 p-2.5 rounded-xl border border-blue-100">
                      <div className="flex items-center justify-between">
                        <span className="text-blue-600 block text-2xs font-semibold uppercase">
                          {t('actual')}
                        </span>
                        {task.actualCost > task.estimatedBudget && task.estimatedBudget > 0 ? (
                          <span className="px-1.5 py-0.2 rounded text-2xs font-bold bg-rose-100 text-rose-700">
                            +{formatCurrency(task.actualCost - task.estimatedBudget, project.currencySymbol)}
                          </span>
                        ) : null}
                      </div>
                      <span className="text-sm font-bold font-mono text-blue-900">
                        {formatCurrency(task.actualCost, project.currencySymbol)}
                      </span>
                    </div>
                  </div>

                  {task.contractorName && (
                    <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                      <span className="font-medium text-slate-500">{t('contractor')}:</span>
                      <span className="font-semibold text-slate-800">{task.contractorName}</span>
                    </div>
                  )}

                  {/* Actions & Attachments */}
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenAttachments(task);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold shadow-xs"
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                      <span>{t('viewAttachments')} ({attachmentsCount + urlsCount})</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditTask(task, 'edit');
                        }}
                        className="p-2 rounded-xl text-slate-500 hover:bg-slate-100"
                        title={t('editTask')}
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteTask(task.id);
                        }}
                        className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                        title={t('deleteTask')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Thumbnails of other cards to swipe */}
            <div className="flex gap-2 overflow-x-auto pb-2 pt-1">
              {filteredTasks.map((tItem, idx) => (
                <button
                  key={tItem.id}
                  onClick={() => setMobileCardIndex(idx)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all border ${
                    mobileCardIndex === idx
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  #{idx + 1} {isPt ? tItem.taskName.pt || tItem.taskName.en : tItem.taskName.en}
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="text-center py-12 px-4 bg-white rounded-2xl border border-slate-200 text-slate-500 text-xs">
            No tasks found.
          </div>
        )}
      </div>

      {/* Configurable Supplier Management Modal */}
      <SupplierModal
        isOpen={isSupplierModalOpen}
        onClose={() => setIsSupplierModalOpen(false)}
        tasks={tasks}
      />
    </div>
  );
};
