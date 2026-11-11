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
  ArrowUpDown
} from 'lucide-react';
import { Task, Category, TaskStatus, ProjectDetails } from '../types';
import { formatCurrency } from '../services/calculationService';

interface ScheduleViewProps {
  categories: Category[];
  tasks: Task[];
  selectedCategoryId: string;
  onSelectCategory: (id: string) => void;
  onOpenAttachments: (task: Task) => void;
  onAddTask: () => void;
  onEditTask: (task: Task, mode?: 'display' | 'edit') => void;
  onDeleteTask: (taskId: string) => void;
  project: ProjectDetails;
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
  project,
}) => {
  const { t, i18n } = useTranslation();
  const isPt = i18n.language.startsWith('pt');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedSection, setSelectedSection] = useState<string>('all');
  const [selectedRoom, setSelectedRoom] = useState<string>('all');
  const [mobileCardIndex, setMobileCardIndex] = useState(0);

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
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
          />
        </div>

        {/* Filters & Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Section filter */}
          {sections.length > 0 && (
            <select
              value={selectedSection}
              onChange={(e) => setSelectedSection(e.target.value)}
              className="text-xs rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-medium text-slate-700 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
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
              className="text-xs rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-medium text-slate-700 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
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
            className="text-xs rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-medium text-slate-700 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="all">{t('allStatuses')}</option>
            <option value="Not Started">{t('notStarted')}</option>
            <option value="In Progress">{t('inProgress')}</option>
            <option value="Ordered">{t('ordered')}</option>
            <option value="Delivered">{t('delivered')}</option>
            <option value="Completed">{t('completed')}</option>
          </select>

          {/* Add Task Button */}
          <button
            onClick={onAddTask}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold transition-all shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>{t('addTask')}</span>
          </button>
        </div>
      </div>

      {/* 4. Desktop Table View */}
      <div className="hidden lg:block bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs font-semibold uppercase tracking-wider">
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
              {filteredTasks.length > 0 ? (
                filteredTasks.map((task) => {
                  const attachmentsCount = task.attachments?.length || 0;
                  const urlsCount = task.externalUrls?.length || 0;
                  const taskTitle = isPt ? task.taskName.pt || task.taskName.en : task.taskName.en;
                  const scopeDesc = isPt ? task.scope.pt || task.scope.en : task.scope.en;

                  return (
                    <tr
                      key={task.id}
                      onClick={() => onEditTask(task, 'display')}
                      className="hover:bg-blue-50/50 cursor-pointer transition-colors group"
                      title={isPt ? 'Clique para ver detalhes da tarefa' : 'Click row to view task details'}
                    >
                      <td className="py-3.5 px-4">{getStatusBadge(task.status)}</td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900 max-w-[200px]">
                        <div className="truncate" title={taskTitle}>
                          {taskTitle}
                        </div>
                        {task.drawingRef && (
                          <span className="text-2xs text-slate-400 font-mono">
                            Ref: {task.drawingRef}
                          </span>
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
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900">
                        {formatCurrency(task.actualCost, project.currencySymbol)}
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
        {filteredTasks.length > 0 ? (
          <>
            {/* Carousel navigation pills */}
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-slate-500">
                Item {mobileCardIndex + 1} of {filteredTasks.length}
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
                  onClick={() => setMobileCardIndex((prev) => Math.min(filteredTasks.length - 1, prev + 1))}
                  disabled={mobileCardIndex === filteredTasks.length - 1}
                  className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-30"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Active Card */}
            {(() => {
              const task = filteredTasks[mobileCardIndex] || filteredTasks[0];
              const taskTitle = isPt ? task.taskName.pt || task.taskName.en : task.taskName.en;
              const scopeDesc = isPt ? task.scope.pt || task.scope.en : task.scope.en;
              const attachmentsCount = task.attachments?.length || 0;
              const urlsCount = task.externalUrls?.length || 0;

              return (
                <div
                  onClick={() => onEditTask(task, 'display')}
                  className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-md space-y-4 cursor-pointer hover:border-blue-400 transition-all"
                  title={isPt ? 'Toque para ver detalhes da tarefa' : 'Tap to view task details'}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                        {getStatusBadge(task.status)}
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
                      <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                        {taskTitle}
                      </h3>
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
                      <span className="text-blue-600 block text-2xs font-semibold uppercase">
                        {t('actual')}
                      </span>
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
    </div>
  );
};
