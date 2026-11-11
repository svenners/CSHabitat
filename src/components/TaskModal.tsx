import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { X, Check } from 'lucide-react';
import { Task, Category, TaskStatus, Room } from '../types';

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (task: Task) => void;
  taskToEdit?: Task | null;
  categories: Category[];
  initialCategoryId?: string;
  rooms?: Room[];
}

export const TaskModal: React.FC<TaskModalProps> = ({
  isOpen,
  onClose,
  onSave,
  taskToEdit,
  categories,
  initialCategoryId = 'build',
  rooms = [],
}) => {
  const { t, i18n } = useTranslation();
  const isPt = i18n.language.startsWith('pt');

  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [section, setSection] = useState('General');
  const [roomId, setRoomId] = useState('');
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

  useEffect(() => {
    if (taskToEdit) {
      setCategoryId(taskToEdit.categoryId);
      setSection(taskToEdit.section);
      setRoomId(taskToEdit.roomId || '');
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
    } else {
      setCategoryId(initialCategoryId);
      setSection('General');
      setRoomId('');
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
    }
  }, [taskToEdit, initialCategoryId, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskNameEn.trim()) return;

    const estBudgetNum = parseFloat(estimatedBudget) || 0;
    const actCostNum = parseFloat(actualCost) || 0;
    const qtyNum = parseFloat(quantity) || 1;
    const unitPriceNum = parseFloat(unitPrice) || actCostNum;

    const taskData: Task = {
      id: taskToEdit ? taskToEdit.id : `task-${categoryId}-${Date.now()}`,
      categoryId,
      roomId: roomId || undefined,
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
      contractorName: contractorName.trim() || 'Contractor',
      estimatedBudget: estBudgetNum,
      actualCost: actCostNum,
      quantity: qtyNum,
      unitPrice: unitPriceNum,
      status,
      drawingRef: drawingRef.trim() || undefined,
      productCode: productCode.trim() || undefined,
      productBrand: productBrand.trim() || undefined,
      finish: finish.trim() || undefined,
      externalUrls: taskToEdit?.externalUrls || [],
      attachments: taskToEdit?.attachments || [],
    };

    onSave(taskData);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-screen items-center justify-center p-4 text-center sm:p-0">
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
          onClick={onClose}
        />

        <div className="relative transform overflow-hidden rounded-2xl bg-white text-left shadow-2xl transition-all sm:my-8 sm:w-full sm:max-w-2xl border border-slate-200">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50/70">
            <h3 className="text-base sm:text-lg font-bold text-slate-900">
              {taskToEdit ? t('editTask') : t('addTask')}
            </h3>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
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
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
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
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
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
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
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
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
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
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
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
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('contractor')}
                </label>
                <input
                  type="text"
                  value={contractorName}
                  onChange={(e) => setContractorName(e.target.value)}
                  placeholder="Company or Tradesperson"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('budget')} (€)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={estimatedBudget}
                  onChange={(e) => setEstimatedBudget(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('actual')} (€)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={actualCost}
                  onChange={(e) => setActualCost(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('status')}
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TaskStatus)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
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
                  {t('qty')}
                </label>
                <input
                  type="number"
                  step="1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('unitPrice')} (€)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <div>
                <label className="block text-xs text-slate-500 mb-1">{t('drawingRef')}</label>
                <input
                  type="text"
                  value={drawingRef}
                  onChange={(e) => setDrawingRef(e.target.value)}
                  placeholder="e.g. A-102"
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">{t('productCode')}</label>
                <input
                  type="text"
                  value={productCode}
                  onChange={(e) => setProductCode(e.target.value)}
                  placeholder="e.g. BP-204"
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">{t('productBrand')}</label>
                <input
                  type="text"
                  value={productBrand}
                  onChange={(e) => setProductBrand(e.target.value)}
                  placeholder="e.g. Grohe"
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">{t('finish')}</label>
                <input
                  type="text"
                  value={finish}
                  onChange={(e) => setFinish(e.target.value)}
                  placeholder="e.g. Brass"
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs sm:text-sm font-medium text-white hover:bg-blue-700 shadow-sm"
              >
                <Check className="w-4 h-4" />
                <span>{t('save')}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
