import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { X, Plus, Trash2, Edit2, Check, Truck, AlertCircle } from 'lucide-react';
import {
  getSuppliers,
  addSupplier,
  removeSupplier,
  updateSupplier,
} from '../services/supplierService';
import { Task } from '../types';

interface SupplierModalProps {
  isOpen: boolean;
  onClose: () => void;
  tasks?: Task[];
  onSelectSupplier?: (supplierName: string) => void;
  selectedSupplier?: string;
}

export const SupplierModal: React.FC<SupplierModalProps> = ({
  isOpen,
  onClose,
  tasks,
  onSelectSupplier,
  selectedSupplier,
}) => {
  const { i18n } = useTranslation();
  const isPt = i18n.language.startsWith('pt');

  const [suppliers, setSuppliers] = useState<string[]>([]);
  const [newSupplierName, setNewSupplierName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editName, setEditName] = useState('');

  // Load suppliers on open
  useEffect(() => {
    if (isOpen) {
      setSuppliers(getSuppliers(tasks));
      setErrorMsg(null);
      setNewSupplierName('');
      setEditingIndex(null);
    }
  }, [isOpen, tasks]);

  // Listen to external supplier updates
  useEffect(() => {
    const handleUpdate = (e: any) => {
      if (e.detail && Array.isArray(e.detail)) {
        setSuppliers(e.detail);
      }
    };
    window.addEventListener('cshabitat_suppliers_updated', handleUpdate);
    return () => window.removeEventListener('cshabitat_suppliers_updated', handleUpdate);
  }, []);

  if (!isOpen) return null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const result = addSupplier(newSupplierName, tasks);
    if (!result.success) {
      setErrorMsg(
        result.error === 'Supplier already exists'
          ? isPt
            ? 'Este fornecedor já existe na lista.'
            : 'This supplier already exists in the list.'
          : result.error || 'Invalid name'
      );
      return;
    }

    setSuppliers(result.suppliers);
    const addedName = newSupplierName.trim();
    setNewSupplierName('');

    // If caller wants selection, select the newly added supplier
    if (onSelectSupplier) {
      onSelectSupplier(addedName);
    }
  };

  const handleRemove = (name: string) => {
    const confirmText = isPt
      ? `Tem a certeza que deseja remover "${name}" da lista de fornecedores?`
      : `Are you sure you want to remove "${name}" from the supplier list?`;
    if (!window.confirm(confirmText)) return;

    const updated = removeSupplier(name, tasks);
    setSuppliers(updated);
  };

  const handleStartEdit = (index: number, currentName: string) => {
    setEditingIndex(index);
    setEditName(currentName);
  };

  const handleSaveEdit = (oldName: string) => {
    if (!editName.trim()) {
      setEditingIndex(null);
      return;
    }
    const result = updateSupplier(oldName, editName, tasks);
    if (!result.success) {
      setErrorMsg(
        result.error === 'Another supplier with this name already exists'
          ? isPt
            ? 'Já existe outro fornecedor com este nome.'
            : 'Another supplier with this name already exists.'
          : result.error || 'Failed to update'
      );
      return;
    }
    setSuppliers(result.suppliers);
    setEditingIndex(null);
    if (onSelectSupplier && selectedSupplier === oldName) {
      onSelectSupplier(editName.trim());
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-screen items-center justify-center p-4 text-center sm:p-0">
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
          onClick={onClose}
        />

        {/* Modal Window */}
        <div className="relative transform overflow-hidden rounded-3xl bg-white text-slate-900 text-left shadow-2xl transition-all sm:my-8 sm:w-full sm:max-w-lg border border-slate-200/90 animate-in fade-in zoom-in-95 duration-200">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50/80">
            <div className="flex items-center gap-2.5 min-w-0 pr-2">
              <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                <Truck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                  {isPt ? 'Gerir Fornecedores' : 'Manage Suppliers'}
                </h3>
                <p className="text-2xs text-slate-500">
                  {isPt
                    ? 'Lista de fornecedores e empreiteiros disponível para todas as tarefas'
                    : 'Configured suppliers and trades available across all renovation tasks'}
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors"
              title={isPt ? 'Fechar' : 'Close'}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 space-y-5">
            {/* Error banner */}
            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span className="flex-1">{errorMsg}</span>
                <button
                  type="button"
                  onClick={() => setErrorMsg(null)}
                  className="text-rose-500 hover:text-rose-800 text-sm font-bold"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Add New Supplier Input Form */}
            <form onSubmit={handleAdd} className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                {isPt ? 'Adicionar Novo Fornecedor' : 'Add New Supplier'}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSupplierName}
                  onChange={(e) => setNewSupplierName(e.target.value)}
                  placeholder={
                    isPt
                      ? 'ex: Roca, Porcelanosa, Pinturas Silva, Flos...'
                      : 'e.g. Porcelanosa, Flos, Artisan Timber, Delta...'
                  }
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 placeholder:text-slate-400 font-medium"
                />
                <button
                  type="submit"
                  disabled={!newSupplierName.trim()}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isPt ? 'Adicionar' : 'Add'}</span>
                </button>
              </div>
            </form>

            {/* List of Configured Suppliers */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-semibold text-slate-700">
                  {isPt ? 'Fornecedores Ativos' : 'Configured Suppliers'} ({suppliers.length})
                </span>
                <span className="text-2xs text-slate-400">
                  {isPt ? 'Clique para selecionar na tarefa' : 'Available in task dropdown'}
                </span>
              </div>

              <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-slate-50/50 p-1">
                {suppliers.length > 0 ? (
                  suppliers.map((supplier, idx) => {
                    const isSelected = selectedSupplier === supplier;
                    const isEditing = editingIndex === idx;

                    return (
                      <div
                        key={supplier}
                        className={`flex items-center justify-between px-3 py-2.5 rounded-xl transition-colors ${
                          isSelected ? 'bg-blue-50/80 border border-blue-200' : 'hover:bg-white'
                        }`}
                      >
                        {isEditing ? (
                          <div className="flex items-center gap-1.5 flex-1 mr-2">
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="flex-1 rounded-lg border border-blue-400 px-2 py-1 text-xs bg-white text-slate-900 font-medium focus:outline-none"
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveEdit(supplier);
                                if (e.key === 'Escape') setEditingIndex(null);
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(supplier)}
                              className="p-1 rounded bg-blue-600 text-white hover:bg-blue-700"
                              title={isPt ? 'Guardar' : 'Save'}
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingIndex(null)}
                              className="p-1 rounded bg-slate-200 text-slate-700 hover:bg-slate-300"
                              title={isPt ? 'Cancelar' : 'Cancel'}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div
                            className="flex items-center gap-2 flex-1 cursor-pointer min-w-0 pr-2"
                            onClick={() => {
                              if (onSelectSupplier) {
                                onSelectSupplier(supplier);
                                onClose();
                              }
                            }}
                            title={
                              onSelectSupplier
                                ? isPt
                                  ? `Selecionar "${supplier}"`
                                  : `Select "${supplier}"`
                                : supplier
                            }
                          >
                            <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                            <span className="text-xs font-semibold text-slate-800 truncate">
                              {supplier}
                            </span>
                            {isSelected && (
                              <span className="px-1.5 py-0.2 rounded text-3xs font-bold uppercase bg-blue-100 text-blue-700 shrink-0">
                                {isPt ? 'Selecionado' : 'Selected'}
                              </span>
                            )}
                          </div>
                        )}

                        {!isEditing && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleStartEdit(idx, supplier)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                              title={isPt ? 'Renomear fornecedor' : 'Rename supplier'}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemove(supplier)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                              title={isPt ? 'Remover da lista' : 'Delete supplier'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="py-6 text-center text-xs text-slate-400">
                    {isPt ? 'Nenhum fornecedor registado.' : 'No suppliers registered.'}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end px-6 py-3.5 border-t border-slate-200 bg-slate-50/60">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold transition-colors"
            >
              {isPt ? 'Concluir' : 'Done'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
