import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  X,
  Check,
  Edit2,
  Eye,
  DollarSign,
  ExternalLink,
  Paperclip,
  MapPin,
  Tag,
  User,
  Layers,
  ArrowRight,
  TrendingDown,
  TrendingUp,
  FileText,
  Receipt,
  AlertTriangle,
  GitBranch,
  ArrowLeft,
} from 'lucide-react';
import { Task, Category, TaskStatus, Room, ProjectPlanPhase } from '../types';
import { formatCurrency } from '../services/calculationService';
import { getSuppliers } from '../services/supplierService';
import { addDaysIsoUtc, diffDaysUtc } from '../services/scheduleService';

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (task: Task) => void;
  taskToEdit?: Task | null;
  categories: Category[];
  initialCategoryId?: string;
  rooms?: Room[];
  phases?: ProjectPlanPhase[];
  projectStartDate?: string;
  initialMode?: 'display' | 'edit';
  currencySymbol?: string;
  onOpenAttachments?: (task: Task) => void;
  onOpenInvoices?: (taskId?: string) => void;
  onNavigateToPlan?: () => void;
  onNavigateToCategory?: (categoryId: string) => void;
  onSelectTask?: (task: Task) => void;
  tasks?: Task[];
}

export const TaskModal: React.FC<TaskModalProps> = ({
  isOpen,
  onClose,
  onSave,
  taskToEdit,
  categories,
  initialCategoryId = 'build',
  rooms = [],
  phases = [],
  projectStartDate,
  initialMode = 'display',
  currencySymbol = '€',
  onOpenAttachments,
  onOpenInvoices,
  onNavigateToPlan,
  onNavigateToCategory,
  onSelectTask,
  tasks = [],
}) => {
  const { t, i18n } = useTranslation();
  const isPt = i18n.language.startsWith('pt');

  // Mode: 'display' (read-only inspect) or 'edit' (form inputs)
  const [isEditMode, setIsEditMode] = useState<boolean>(initialMode === 'edit' || !taskToEdit);

  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [section, setSection] = useState('General');
  const [roomId, setRoomId] = useState('');
  const [phaseId, setPhaseId] = useState('');
  const [taskNameEn, setTaskNameEn] = useState('');
  const [taskNamePt, setTaskNamePt] = useState('');
  const [scopeEn, setScopeEn] = useState('');
  const [scopePt, setScopePt] = useState('');
  const [contractorName, setContractorName] = useState('');
  const [estimatedBudget, setEstimatedBudget] = useState('1000');
  const [actualCost, setActualCost] = useState('850');
  const [quantity, setQuantity] = useState('1');
  const [unitPrice, setUnitPrice] = useState('850');
  const [status, setStatus] = useState<TaskStatus>('Not Started');
  const [drawingRef, setDrawingRef] = useState('');
  const [productCode, setProductCode] = useState('');
  const [productBrand, setProductBrand] = useState('');
  const [finish, setFinish] = useState('');
  const [startDate, setStartDate] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [startOffsetDays, setStartOffsetDays] = useState<string>('');
  const [durationDays, setDurationDays] = useState<string>('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high' | 'critical'>('medium');
  const [isCritical, setIsCritical] = useState<boolean>(false);
  const [predecessorIds, setPredecessorIds] = useState<string[]>([]);
  const [successorIds, setSuccessorIds] = useState<string[]>([]);
  const [suppliersList, setSuppliersList] = useState<string[]>(() => getSuppliers(tasks));

  useEffect(() => {
    if (isOpen) {
      setSuppliersList(getSuppliers(tasks));
    }
  }, [isOpen, tasks]);

  useEffect(() => {
    const handleUpdate = (e: any) => {
      if (e.detail && Array.isArray(e.detail)) {
        setSuppliersList(e.detail);
      }
    };
    window.addEventListener('cshabitat_suppliers_updated', handleUpdate);
    return () => window.removeEventListener('cshabitat_suppliers_updated', handleUpdate);
  }, []);

  const activeSuppliers = useMemo(() => {
    const list = [...suppliersList];
    if (contractorName && !list.includes(contractorName)) {
      list.push(contractorName);
      list.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
    }
    return list;
  }, [suppliersList, contractorName]);

  // Escape key listener to close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, onClose]);

  useEffect(() => {
    if (taskToEdit) {
      setCategoryId(taskToEdit.categoryId);
      setSection(taskToEdit.section);
      setRoomId(taskToEdit.roomId || '');
      const inferredPhase = phases.find(
        (p) => p.id === taskToEdit.phaseId || (!taskToEdit.phaseId && p.taskIds.includes(taskToEdit.id))
      );
      setPhaseId(taskToEdit.phaseId || inferredPhase?.id || '');
      setTaskNameEn(taskToEdit.taskName.en);
      setTaskNamePt(taskToEdit.taskName.pt || taskToEdit.taskName.en);
      setScopeEn(taskToEdit.scope.en);
      setScopePt(taskToEdit.scope.pt || taskToEdit.scope.en);
      setContractorName(taskToEdit.contractorName || '');
      setEstimatedBudget(taskToEdit.estimatedBudget.toString());
      setActualCost(taskToEdit.actualCost.toString());
      setQuantity((taskToEdit.quantity || 1).toString());
      setUnitPrice((taskToEdit.unitPrice || taskToEdit.actualCost).toString());
      setStatus(taskToEdit.status || 'Not Started');
      setDrawingRef(taskToEdit.drawingRef || '');
      setProductCode(taskToEdit.productCode || '');
      setProductBrand(taskToEdit.productBrand || '');
      setFinish(taskToEdit.finish || '');
      setStartDate(taskToEdit.startDate || '');
      setTargetDate(taskToEdit.targetDate || '');
      const computedOffset =
        typeof taskToEdit.startOffsetDays === 'number'
          ? taskToEdit.startOffsetDays
          : projectStartDate && taskToEdit.startDate
          ? diffDaysUtc(projectStartDate, taskToEdit.startDate)
          : null;
      const computedDuration =
        typeof taskToEdit.durationDays === 'number'
          ? taskToEdit.durationDays
          : taskToEdit.startDate && taskToEdit.targetDate
          ? Math.max(1, diffDaysUtc(taskToEdit.startDate, taskToEdit.targetDate) ?? 1)
          : null;
      setStartOffsetDays(computedOffset !== null ? String(computedOffset) : '');
      setDurationDays(computedDuration !== null ? String(computedDuration) : '');
      setPriority(taskToEdit.priority || 'medium');
      setIsCritical(Boolean(taskToEdit.isCritical || taskToEdit.priority === 'critical'));
      setPredecessorIds(taskToEdit.predecessorIds || []);
      setSuccessorIds(taskToEdit.successorIds || []);
      setIsEditMode(initialMode === 'edit');
    } else {
      setCategoryId(initialCategoryId);
      setSection('General');
      setRoomId('');
      setPhaseId('');
      setTaskNameEn('');
      setTaskNamePt('');
      setScopeEn('');
      setScopePt('');
      setContractorName('');
      setEstimatedBudget('1000');
      setActualCost('0');
      setQuantity('1');
      setUnitPrice('0');
      setStatus('Not Started');
      setDrawingRef('');
      setProductCode('');
      setProductBrand('');
      setFinish('');
      setStartDate('');
      setTargetDate('');
      setStartOffsetDays('');
      setDurationDays('');
      setPriority('medium');
      setIsCritical(false);
      setPredecessorIds([]);
      setSuccessorIds([]);
      setIsEditMode(true);
    }
  }, [taskToEdit, initialCategoryId, isOpen, initialMode, projectStartDate]);

  if (!isOpen) return null;

  const handleStartDateInput = (nextStart: string) => {
    setStartDate(nextStart);
    if (!nextStart) {
      setStartOffsetDays('');
      return;
    }
    if (projectStartDate) {
      const offset = diffDaysUtc(projectStartDate, nextStart);
      if (offset !== null) setStartOffsetDays(String(offset));
    }
    const dur = parseInt(durationDays, 10);
    if (!Number.isNaN(dur) && dur >= 1) {
      setTargetDate(addDaysIsoUtc(nextStart, dur));
    } else if (targetDate) {
      const computed = diffDaysUtc(nextStart, targetDate);
      if (computed !== null) setDurationDays(String(Math.max(1, computed)));
    }
  };

  const handleTargetDateInput = (nextTarget: string) => {
    setTargetDate(nextTarget);
    if (startDate && nextTarget) {
      const computed = diffDaysUtc(startDate, nextTarget);
      if (computed !== null) setDurationDays(String(Math.max(1, computed)));
    }
  };

  const handleOffsetInput = (raw: string) => {
    setStartOffsetDays(raw);
    const parsed = parseInt(raw, 10);
    if (Number.isNaN(parsed) || !projectStartDate) return;
    const computedStart = addDaysIsoUtc(projectStartDate, parsed);
    setStartDate(computedStart);
    const dur = Math.max(1, parseInt(durationDays, 10) || 1);
    setDurationDays(String(dur));
    setTargetDate(addDaysIsoUtc(computedStart, dur));
  };

  const handleDurationInput = (raw: string) => {
    setDurationDays(raw);
    const dur = parseInt(raw, 10);
    if (Number.isNaN(dur) || dur < 1) return;
    const baseStart =
      startDate ||
      (projectStartDate && startOffsetDays !== '' && !Number.isNaN(parseInt(startOffsetDays, 10))
        ? addDaysIsoUtc(projectStartDate, parseInt(startOffsetDays, 10))
        : '');
    if (baseStart) {
      if (!startDate) setStartDate(baseStart);
      setTargetDate(addDaysIsoUtc(baseStart, dur));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskNameEn.trim()) return;

    const estBudgetNum = parseFloat(estimatedBudget) || 0;
    const actCostNum = parseFloat(actualCost) || 0;
    const qtyNum = parseFloat(quantity) || 1;
    const unitPriceNum = parseFloat(unitPrice) || actCostNum;
    const parsedOffset = startOffsetDays !== '' && !Number.isNaN(parseInt(startOffsetDays, 10))
      ? parseInt(startOffsetDays, 10)
      : undefined;
    const parsedDuration = durationDays !== '' && !Number.isNaN(parseInt(durationDays, 10))
      ? Math.max(1, parseInt(durationDays, 10))
      : undefined;

    const taskData: Task = {
      id: taskToEdit ? taskToEdit.id : `task-${categoryId}-${Date.now()}`,
      categoryId,
      roomId: roomId || undefined,
      phaseId: phaseId || undefined,
      section: section.trim() || 'General',
      sectionPt: section.trim() || 'Geral',
      taskName: {
        en: taskNameEn.trim(),
        pt: taskNamePt.trim() || taskNameEn.trim(),
      },
      scope: {
        en: scopeEn.trim(),
        pt: scopePt.trim() || scopeEn.trim(),
      },
      contractorName: contractorName.trim() || (isPt ? 'Fornecedor' : 'Supplier'),
      estimatedBudget: estBudgetNum,
      actualCost: actCostNum,
      quantity: qtyNum,
      unitPrice: unitPriceNum,
      status,
      drawingRef: drawingRef.trim() || undefined,
      productCode: productCode.trim() || undefined,
      productBrand: productBrand.trim() || undefined,
      finish: finish.trim() || undefined,
      startDate: startDate || undefined,
      targetDate: targetDate || undefined,
      startOffsetDays: parsedOffset,
      durationDays: parsedDuration,
      priority: isCritical ? 'critical' : priority === 'critical' ? 'high' : priority,
      isCritical,
      predecessorIds: predecessorIds.length > 0 ? predecessorIds : undefined,
      successorIds: successorIds.length > 0 ? successorIds : undefined,
      externalUrls: taskToEdit?.externalUrls || [],
      attachments: taskToEdit?.attachments || [],
    };

    onSave(taskData);
    onClose();
  };

  const activeCategory = categories.find((c) => c.id === categoryId);
  const assignedRoom = rooms.find((r) => r.id === (taskToEdit ? taskToEdit.roomId : roomId));
  const assignedPhase = phases.find(
    (p) =>
      p.id === (taskToEdit ? taskToEdit.phaseId || phaseId : phaseId) ||
      (taskToEdit && !taskToEdit.phaseId && p.taskIds.includes(taskToEdit.id))
  );

  const otherTasks = tasks.filter((tItem) => !taskToEdit || tItem.id !== taskToEdit.id);
  const linkedPredecessors = predecessorIds
    .map((id) => tasks.find((tItem) => tItem.id === id))
    .filter((tItem): tItem is Task => Boolean(tItem));
  const linkedSuccessors = successorIds
    .map((id) => tasks.find((tItem) => tItem.id === id))
    .filter((tItem): tItem is Task => Boolean(tItem));
  const getTaskLabel = (tItem: Task) =>
    isPt ? tItem.taskName.pt || tItem.taskName.en : tItem.taskName.en || tItem.taskName.pt;

  const estBudgetVal = parseFloat(estimatedBudget) || 0;
  const actCostVal = parseFloat(actualCost) || 0;
  const variance = estBudgetVal - actCostVal;

  const getStatusBadge = (st?: TaskStatus) => {
    switch (st) {
      case 'Completed':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
            {t('completed')}
          </span>
        );
      case 'In Progress':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
            {t('inProgress')}
          </span>
        );
      case 'Ordered':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-100 text-sky-800 border border-sky-200">
            {t('ordered')}
          </span>
        );
      case 'Delivered':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 border border-purple-200">
            {t('delivered')}
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
            {t('notStarted')}
          </span>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-screen items-center justify-center p-4 text-center sm:p-0">
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
          onClick={onClose}
        />

        <div className="relative transform overflow-hidden rounded-3xl bg-white text-slate-900 text-left shadow-2xl transition-all sm:my-8 sm:w-full sm:max-w-2xl border border-slate-200/90 animate-in fade-in zoom-in-95 duration-200">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50/80">
            <div className="flex items-center gap-2.5 min-w-0 pr-2">
              {getStatusBadge(status)}
              {isCritical && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-rose-600 text-white shadow-2xs shrink-0">
                  <AlertTriangle className="w-3 h-3" />
                  <span>{isPt ? 'Crítica' : 'Critical'}</span>
                </span>
              )}
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                  {taskToEdit
                    ? isPt
                      ? taskToEdit.taskName.pt || taskToEdit.taskName.en
                      : taskToEdit.taskName.en
                    : t('addTask')}
                </h3>
                <div className="flex items-center gap-2 text-2xs text-slate-500">
                  <span>{isPt ? activeCategory?.namePt : activeCategory?.name}</span>
                  {assignedRoom && (
                    <>
                      <span>•</span>
                      <span className="text-indigo-600 font-medium">
                        📍 {isPt ? assignedRoom.namePt : assignedRoom.name}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Swap between Display Mode and Edit Mode */}
              {taskToEdit && (
                <button
                  type="button"
                  onClick={() => setIsEditMode((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all shadow-xs ${
                    isEditMode
                      ? 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                  }`}
                >
                  {isEditMode ? (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>{isPt ? 'Modo Visualização' : 'View Mode'}</span>
                    </>
                  ) : (
                    <>
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>{isPt ? 'Editar Tarefa' : 'Edit Task'}</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* ========================================================= */}
          {/* 1. DISPLAY MODE (Read-only inspect)                       */}
          {/* ========================================================= */}
          {!isEditMode && taskToEdit ? (
            <div className="p-6 space-y-5">
              {/* Linked Trade Schedule & Project Management Phase Bar */}
              {(activeCategory || assignedPhase) && (
                <div className="flex flex-wrap items-center gap-2">
                  {activeCategory && onNavigateToCategory && (
                    <button
                      type="button"
                      onClick={() => {
                        onNavigateToCategory(activeCategory.id);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white border border-blue-200 text-xs font-semibold transition-colors"
                    >
                      <span>{isPt ? 'Mapa de Especialidade:' : 'Trade Schedule:'}</span>
                      <strong>{isPt ? activeCategory.namePt : activeCategory.name}</strong>
                    </button>
                  )}
                  {assignedPhase && (
                    <button
                      type="button"
                      onClick={() => {
                        onNavigateToPlan?.();
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white border border-indigo-200 text-xs font-semibold transition-colors"
                    >
                      <span>{isPt ? 'Fase do Projeto:' : 'Project Phase:'}</span>
                      <strong>
                        #{assignedPhase.phaseNumber} — {isPt ? assignedPhase.namePt : assignedPhase.name}
                      </strong>
                    </button>
                  )}
                </div>
              )}

              {/* Scope of Work */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-1.5">
                <span className="text-2xs font-bold uppercase tracking-wider text-slate-400">
                  {t('scope')}
                </span>
                <p className="text-sm text-slate-800 leading-relaxed">
                  {isPt ? taskToEdit.scope.pt || taskToEdit.scope.en : taskToEdit.scope.en}
                </p>
                {taskToEdit.scope.pt && taskToEdit.scope.en && taskToEdit.scope.pt !== taskToEdit.scope.en && (
                  <p className="text-xs text-slate-500 italic pt-1 border-t border-slate-200/60 mt-1">
                    {isPt ? taskToEdit.scope.en : taskToEdit.scope.pt}
                  </p>
                )}
              </div>

              {/* Financial Metrics Cards */}
              <div>
                <span className="text-2xs font-bold uppercase tracking-wider text-slate-400 block mb-2">
                  {isPt ? 'Valores e Custos' : 'Financial Breakdown'}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                    <span className="text-2xs font-semibold uppercase text-slate-400 block">
                      {t('budget')}
                    </span>
                    <span className="text-sm sm:text-base font-bold font-mono text-slate-800">
                      {formatCurrency(taskToEdit.estimatedBudget, currencySymbol)}
                    </span>
                  </div>

                  <div className="bg-blue-50/70 p-3 rounded-xl border border-blue-200/70">
                    <span className="text-2xs font-semibold uppercase text-blue-600 block">
                      {t('actual')}
                    </span>
                    <span className="text-sm sm:text-base font-bold font-mono text-blue-900">
                      {formatCurrency(taskToEdit.actualCost, currencySymbol)}
                    </span>
                  </div>

                  <div
                    className={`p-3 rounded-xl border ${
                      variance >= 0
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                        : 'bg-rose-50/70 border-rose-200 text-rose-800'
                    }`}
                  >
                    <span className="text-2xs font-semibold uppercase block opacity-80">
                      {variance >= 0 ? (isPt ? 'Saldo Positivo' : 'Under Budget') : isPt ? 'Excesso' : 'Over Budget'}
                    </span>
                    <span className="text-sm sm:text-base font-bold font-mono">
                      {formatCurrency(Math.abs(variance), currencySymbol)}
                    </span>
                  </div>

                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                    <span className="text-2xs font-semibold uppercase text-slate-400 block">
                      {isPt ? 'Qtd / Preço Unit.' : 'Qty / Unit Price'}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold font-mono text-slate-700">
                      {taskToEdit.quantity || 1} × {formatCurrency(taskToEdit.unitPrice || taskToEdit.actualCost, currencySymbol)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Specifications & Trade Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl border border-slate-200/80 bg-white space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-medium">{t('contractor')}:</span>
                    <strong className="text-slate-900 font-semibold">
                      {taskToEdit.contractorName || '—'}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-medium">{isPt ? 'Seção / Trade' : 'Section'}:</span>
                    <strong className="text-slate-900 font-semibold">
                      {isPt ? taskToEdit.sectionPt || taskToEdit.section : taskToEdit.section}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-medium">{isPt ? 'Divisão' : 'Room'}:</span>
                    <strong className="text-indigo-600 font-semibold">
                      {assignedRoom ? (isPt ? assignedRoom.namePt : assignedRoom.name) : (isPt ? 'Geral' : 'General')}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-medium">{isPt ? 'Data de Início' : 'Start Date'}:</span>
                    <span className="text-slate-900 font-mono font-semibold">
                      {taskToEdit.startDate || '—'}
                      {typeof taskToEdit.startOffsetDays === 'number' && (
                        <span className="ml-1.5 text-2xs text-blue-600 font-semibold">
                          ({isPt ? 'Dia' : 'Day'} {taskToEdit.startOffsetDays >= 0 ? `+${taskToEdit.startOffsetDays}` : taskToEdit.startOffsetDays})
                        </span>
                      )}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200/80 bg-white space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-medium">{isPt ? 'Ref. Desenho' : 'Drawing Ref'}:</span>
                    <span className="text-slate-900 font-mono font-semibold">
                      {taskToEdit.drawingRef || '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-medium">{isPt ? 'Código / Marca' : 'Code / Brand'}:</span>
                    <span className="text-slate-900 font-medium">
                      {taskToEdit.productCode || taskToEdit.productBrand
                        ? `${taskToEdit.productCode || ''} ${taskToEdit.productBrand ? `(${taskToEdit.productBrand})` : ''}`
                        : '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-medium">{isPt ? 'Acabamento' : 'Finish'}:</span>
                    <span className="text-slate-900 font-medium">
                      {taskToEdit.finish || '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-medium">{isPt ? 'Data Limite' : 'Target Due Date'}:</span>
                    <span className="text-slate-900 font-mono font-semibold">
                      {taskToEdit.targetDate || '—'}
                      {typeof taskToEdit.durationDays === 'number' && (
                        <span className="ml-1.5 text-2xs text-slate-500 font-semibold">
                          ({taskToEdit.durationDays}d)
                        </span>
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Task Dependencies (Predecessors & Successors) in Display Mode */}
              {(linkedPredecessors.length > 0 || linkedSuccessors.length > 0) && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                  <div className="flex items-center gap-1.5 text-2xs font-bold uppercase tracking-wider text-slate-500">
                    <GitBranch className="w-3.5 h-3.5 text-blue-600" />
                    <span>{isPt ? 'Dependências de Tarefas' : 'Task Dependencies'}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-2xs font-semibold text-slate-400 uppercase block mb-1.5">
                        {isPt ? 'Predecessoras (Antes)' : 'Predecessors (Before)'} ({linkedPredecessors.length})
                      </span>
                      {linkedPredecessors.length === 0 ? (
                        <span className="text-2xs text-slate-400 italic">—</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {linkedPredecessors.map((pred) => (
                            <button
                              key={pred.id}
                              type="button"
                              onClick={() => onSelectTask?.(pred)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-slate-700 hover:text-blue-700 text-2xs font-semibold transition-colors max-w-full"
                            >
                              <ArrowLeft className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="truncate">{getTaskLabel(pred)}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <span className="text-2xs font-semibold text-slate-400 uppercase block mb-1.5">
                        {isPt ? 'Sucessoras (Depois)' : 'Successors (After)'} ({linkedSuccessors.length})
                      </span>
                      {linkedSuccessors.length === 0 ? (
                        <span className="text-2xs text-slate-400 italic">—</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {linkedSuccessors.map((succ) => (
                            <button
                              key={succ.id}
                              type="button"
                              onClick={() => onSelectTask?.(succ)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-slate-700 hover:text-blue-700 text-2xs font-semibold transition-colors max-w-full"
                            >
                              <span className="truncate">{getTaskLabel(succ)}</span>
                              <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Attachments & Links Drawer Shortcut */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-blue-100 text-blue-700">
                    <Paperclip className="w-4 h-4" />
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-slate-800">
                      {isPt ? 'Orçamentos, Faturas & Links' : 'Quotes, Receipts & Specs'}
                    </h5>
                    <p className="text-2xs text-slate-500">
                      {taskToEdit.attachments?.length || 0} {isPt ? 'anexos' : 'attachments'} •{' '}
                      {taskToEdit.externalUrls?.length || 0} {isPt ? 'links externos' : 'links'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {onOpenInvoices && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenInvoices(taskToEdit.id);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 hover:text-blue-700 text-xs font-semibold shadow-2xs transition-colors"
                      title={isPt ? 'Gerir faturas e recibos desta tarefa' : 'Manage invoices and receipts for this task'}
                    >
                      <Receipt className="w-3.5 h-3.5 text-blue-600" />
                      <span className="hidden sm:inline">{isPt ? 'Faturas & Recibos' : 'Invoices & Receipts'}</span>
                      <span className="sm:hidden">{isPt ? 'Faturas' : 'Invoices'}</span>
                    </button>
                  )}

                  {onOpenAttachments && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAttachments(taskToEdit);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-blue-600 text-xs font-semibold shadow-2xs transition-colors"
                    >
                      <span>{isPt ? 'Ver Anexos' : 'Open Drawer'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Display Mode Footer Buttons */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-semibold transition-colors"
                >
                  {t('close')}
                </button>

                <button
                  type="button"
                  onClick={() => setIsEditMode(true)}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-sm"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>{isPt ? 'Editar Esta Tarefa' : 'Edit This Task'}</span>
                </button>
              </div>
            </div>
          ) : (
            /* ========================================================= */
            /* 2. EDIT MODE (Editable Form)                              */
            /* ========================================================= */
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 font-medium"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {isPt ? c.namePt : c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isPt ? 'Atribuir a Divisão' : 'Assign to Room'}
                  </label>
                  <select
                    value={roomId}
                    onChange={(e) => {
                      const selectedRId = e.target.value;
                      setRoomId(selectedRId);
                      const selectedRoom = rooms.find((r) => r.id === selectedRId);
                      if (selectedRoom) {
                        setSection(selectedRoom.name);
                      }
                    }}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 font-medium"
                  >
                    <option value="">{isPt ? '-- Geral / Sem Divisão --' : '-- General / Unassigned --'}</option>
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {isPt ? r.namePt : r.name} {r.floor ? `(${r.floor})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Section / Trade
                  </label>
                  <input
                    type="text"
                    value={section}
                    onChange={(e) => setSection(e.target.value)}
                    placeholder="e.g. Master Bedroom, Preliminaries"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 placeholder:text-slate-400 font-medium"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Task Name (EN) *
                  </label>
                  <input
                    type="text"
                    value={taskNameEn}
                    onChange={(e) => setTaskNameEn(e.target.value)}
                    placeholder="e.g. Double Vanity Unit"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 placeholder:text-slate-400 font-medium"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Task Name (PT)
                  </label>
                  <input
                    type="text"
                    value={taskNamePt}
                    onChange={(e) => setTaskNamePt(e.target.value)}
                    placeholder="ex: Móvel Lavatório Duplo"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 placeholder:text-slate-400 font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Scope (EN)
                  </label>
                  <textarea
                    rows={2}
                    value={scopeEn}
                    onChange={(e) => setScopeEn(e.target.value)}
                    placeholder="Scope of works or item specifications"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 placeholder:text-slate-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Scope (PT)
                  </label>
                  <textarea
                    rows={2}
                    value={scopePt}
                    onChange={(e) => setScopePt(e.target.value)}
                    placeholder="Âmbito dos trabalhos ou especificações"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 placeholder:text-slate-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t('contractor')}
                  </label>
                  <select
                    value={contractorName}
                    onChange={(e) => setContractorName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 font-medium"
                  >
                    <option value="">{isPt ? '-- Selecionar Fornecedor --' : '-- Select Supplier --'}</option>
                    {activeSuppliers.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t('status')}
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as TaskStatus)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 font-medium"
                  >
                    <option value="Not Started">{t('notStarted')}</option>
                    <option value="In Progress">{t('inProgress')}</option>
                    <option value="Ordered">{t('ordered')}</option>
                    <option value="Delivered">{t('delivered')}</option>
                    <option value="Completed">{t('completed')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Drawing Ref
                  </label>
                  <input
                    type="text"
                    value={drawingRef}
                    onChange={(e) => setDrawingRef(e.target.value)}
                    placeholder="e.g. 05-A-101"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 placeholder:text-slate-400 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isPt ? 'Data de Início' : 'Start Date'}
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => handleStartDateInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isPt ? 'Data Limite (Due Date)' : 'Target Due Date'}
                  </label>
                  <input
                    type="date"
                    value={targetDate}
                    min={startDate || undefined}
                    onChange={(e) => handleTargetDateInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isPt ? 'Dia Relativo (desde início)' : 'Relative Start (Day +N)'}
                  </label>
                  <input
                    type="number"
                    value={startOffsetDays}
                    onChange={(e) => handleOffsetInput(e.target.value)}
                    placeholder={projectStartDate ? '0' : '—'}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isPt ? 'Duração (dias)' : 'Duration (days)'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={durationDays}
                    onChange={(e) => handleDurationInput(e.target.value)}
                    placeholder="1"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 font-medium"
                  />
                </div>

                {linkedSuccessors.length > 0 && (
                  <div className="sm:col-span-2 lg:col-span-3 px-3 py-2 rounded-xl bg-blue-50 border border-blue-200/80 text-blue-800 text-2xs flex items-center gap-2">
                    <GitBranch className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>
                      {isPt
                        ? `Alterações de datas ajustam automaticamente as ${linkedSuccessors.length} tarefas subsequentes dependentes.`
                        : `Date changes will automatically cascade to ${linkedSuccessors.length} downstream dependent task(s).`}
                    </span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {isPt ? 'Prioridade' : 'Priority'}
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => {
                      const val = e.target.value as 'low' | 'medium' | 'high' | 'critical';
                      setPriority(val);
                      setIsCritical(val === 'critical');
                    }}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 font-medium"
                  >
                    <option value="low">{isPt ? 'Baixa' : 'Low'}</option>
                    <option value="medium">{isPt ? 'Média' : 'Medium'}</option>
                    <option value="high">{isPt ? 'Alta' : 'High'}</option>
                    <option value="critical">{isPt ? 'Crítica / Rota Crítica' : 'Critical Path'}</option>
                  </select>
                </div>

                {/* Mark as Critical Task Toggle */}
                <div className="sm:col-span-3">
                  <label
                    className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                      isCritical
                        ? 'bg-rose-50 border-rose-300 text-rose-900'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <AlertTriangle
                        className={`w-4 h-4 shrink-0 ${isCritical ? 'text-rose-600' : 'text-slate-400'}`}
                      />
                      <div>
                        <span className="text-xs font-bold block">
                          {isPt ? 'Marcar como Tarefa Crítica (Rota Crítica)' : 'Mark as Critical Path Task'}
                        </span>
                        <span className="text-2xs opacity-75">
                          {isPt
                            ? 'Destaca esta tarefa nos mapas de especialidade e no gráfico Gantt.'
                            : 'Highlights this task across Trade Schedules and the Project Plan Gantt chart.'}
                        </span>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={isCritical}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setIsCritical(checked);
                        if (checked) setPriority('critical');
                        else if (priority === 'critical') setPriority('high');
                      }}
                      className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500 cursor-pointer"
                    />
                  </label>
                </div>

                {/* Predecessor & Successor Dependencies */}
                {otherTasks.length > 0 && (
                  <div className="sm:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50/80 p-3.5 rounded-2xl border border-slate-200">
                    {/* Predecessors */}
                    <div className="space-y-2">
                      <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                        <ArrowLeft className="w-3.5 h-3.5 text-blue-600" />
                        <span>{isPt ? 'Tarefas Predecessoras' : 'Predecessor Tasks'}</span>
                      </label>
                      <select
                        value=""
                        onChange={(e) => {
                          const id = e.target.value;
                          if (!id) return;
                          setPredecessorIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
                          setSuccessorIds((prev) => prev.filter((s) => s !== id));
                        }}
                        className="w-full rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs bg-white text-slate-900 focus:border-blue-500 focus:outline-none"
                      >
                        <option value="">
                          {isPt ? '+ Adicionar tarefa predecessora...' : '+ Add predecessor task...'}
                        </option>
                        {otherTasks
                          .filter((tItem) => !predecessorIds.includes(tItem.id))
                          .map((tItem) => (
                            <option key={tItem.id} value={tItem.id}>
                              {getTaskLabel(tItem)} ({tItem.section})
                            </option>
                          ))}
                      </select>
                      {linkedPredecessors.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {linkedPredecessors.map((pred) => (
                            <span
                              key={pred.id}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-2xs font-semibold text-slate-700 max-w-full"
                            >
                              <span className="truncate max-w-[160px]">{getTaskLabel(pred)}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setPredecessorIds((prev) => prev.filter((id) => id !== pred.id))
                                }
                                className="text-slate-400 hover:text-rose-600"
                                title={isPt ? 'Remover' : 'Remove'}
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Successors */}
                    <div className="space-y-2">
                      <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                        <ArrowRight className="w-3.5 h-3.5 text-indigo-600" />
                        <span>{isPt ? 'Tarefas Sucessoras' : 'Successor Tasks'}</span>
                      </label>
                      <select
                        value=""
                        onChange={(e) => {
                          const id = e.target.value;
                          if (!id) return;
                          setSuccessorIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
                          setPredecessorIds((prev) => prev.filter((p) => p !== id));
                        }}
                        className="w-full rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs bg-white text-slate-900 focus:border-blue-500 focus:outline-none"
                      >
                        <option value="">
                          {isPt ? '+ Adicionar tarefa sucessora...' : '+ Add successor task...'}
                        </option>
                        {otherTasks
                          .filter((tItem) => !successorIds.includes(tItem.id))
                          .map((tItem) => (
                            <option key={tItem.id} value={tItem.id}>
                              {getTaskLabel(tItem)} ({tItem.section})
                            </option>
                          ))}
                      </select>
                      {linkedSuccessors.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {linkedSuccessors.map((succ) => (
                            <span
                              key={succ.id}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-2xs font-semibold text-slate-700 max-w-full"
                            >
                              <span className="truncate max-w-[160px]">{getTaskLabel(succ)}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setSuccessorIds((prev) => prev.filter((id) => id !== succ.id))
                                }
                                className="text-slate-400 hover:text-rose-600"
                                title={isPt ? 'Remover' : 'Remove'}
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {phases.length > 0 && (
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {isPt ? 'Fase de Gestão de Projeto (Project Plan)' : 'Linked Project Management Phase'}
                    </label>
                    <select
                      value={phaseId}
                      onChange={(e) => setPhaseId(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 font-medium"
                    >
                      <option value="">
                        {isPt ? '-- Automático (baseado na especialidade) --' : '-- Auto-linked (by trade/section) --'}
                      </option>
                      {phases.map((p) => (
                        <option key={p.id} value={p.id}>
                          #{p.phaseNumber}: {isPt ? p.namePt : p.name} ({p.startDate} → {p.endDate})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Financial Inputs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                <div>
                  <label className="block text-2xs font-semibold uppercase text-slate-500 mb-1">
                    {t('budget')} ({currencySymbol})
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={estimatedBudget}
                    onChange={(e) => setEstimatedBudget(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono font-bold focus:border-blue-500 focus:outline-none bg-white text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-2xs font-semibold uppercase text-slate-500 mb-1">
                    {t('actual')} ({currencySymbol})
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={actualCost}
                    onChange={(e) => setActualCost(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono font-bold text-blue-700 focus:border-blue-500 focus:outline-none bg-white"
                  />
                </div>

                <div>
                  <label className="block text-2xs font-semibold uppercase text-slate-500 mb-1">
                    Quantity
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono focus:border-blue-500 focus:outline-none bg-white text-slate-900 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-2xs font-semibold uppercase text-slate-500 mb-1">
                    Unit Price ({currencySymbol})
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono focus:border-blue-500 focus:outline-none bg-white text-slate-900 font-medium"
                  />
                </div>
              </div>

              {/* Specs & Product Brand */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-2xs font-semibold text-slate-600 mb-1">
                    Product Code
                  </label>
                  <input
                    type="text"
                    value={productCode}
                    onChange={(e) => setProductCode(e.target.value)}
                    placeholder="e.g. T48291"
                    className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 placeholder:text-slate-400 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-2xs font-semibold text-slate-600 mb-1">
                    Brand / Manufacturer
                  </label>
                  <input
                    type="text"
                    value={productBrand}
                    onChange={(e) => setProductBrand(e.target.value)}
                    placeholder="e.g. Flos, Hansgrohe"
                    className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 placeholder:text-slate-400 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-2xs font-semibold text-slate-600 mb-1">
                    Finish / Color
                  </label>
                  <input
                    type="text"
                    value={finish}
                    onChange={(e) => setFinish(e.target.value)}
                    placeholder="e.g. Brushed Brass"
                    className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 placeholder:text-slate-400 font-medium"
                  />
                </div>
              </div>

              {/* Form Buttons */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-200">
                {taskToEdit ? (
                  <button
                    type="button"
                    onClick={() => setIsEditMode(false)}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 border border-slate-200"
                  >
                    {isPt ? '← Cancelar e Ver Detalhes' : '← Cancel & View Details'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    {t('cancel')}
                  </button>
                )}

                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-all"
                >
                  <Check className="w-4 h-4" />
                  <span>{taskToEdit ? t('save') : t('createTask')}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
