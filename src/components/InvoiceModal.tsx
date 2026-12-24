import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  X,
  Check,
  Receipt,
  FileText,
  UploadCloud,
  Calendar,
  DollarSign,
  AlertCircle,
  Building,
  Paperclip,
  CheckCircle2,
  Clock,
  AlertTriangle,
  HardDrive
} from 'lucide-react';
import {
  FinancialDocument,
  FinancialDocumentType,
  FinancialDocumentStatus,
  Property,
  Task,
} from '../types';
import { getSuppliers } from '../services/supplierService';
import { SupplierModal } from './SupplierModal';
import { GoogleDriveBrowser } from './GoogleDriveBrowser';

interface InvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (doc: FinancialDocument) => void;
  documentToEdit?: FinancialDocument | null;
  properties: Property[];
  activePropertyId: string;
  tasks: Task[];
  initialTaskId?: string;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({
  isOpen,
  onClose,
  onSave,
  documentToEdit,
  properties,
  activePropertyId,
  tasks,
  initialTaskId,
}) => {
  const { t, i18n } = useTranslation();
  const isPt = i18n.language.startsWith('pt');

  const [type, setType] = useState<FinancialDocumentType>('invoice');
  const [propertyId, setPropertyId] = useState(activePropertyId);
  const [taskId, setTaskId] = useState(initialTaskId || '');
  const [documentNumber, setDocumentNumber] = useState('');
  const [supplier, setSupplier] = useState('');
  const [amount, setAmount] = useState('');
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState('');
  const [status, setStatus] = useState<FinancialDocumentStatus>('paid');
  const [notes, setNotes] = useState('');

  // File Attachment State
  const [fileName, setFileName] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [fileSize, setFileSize] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Supplier & Google Drive modals
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);
  const [isDriveOpen, setIsDriveOpen] = useState(false);
  const [suppliersList, setSuppliersList] = useState<string[]>(() => getSuppliers(tasks));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Active property object for currency
  const activeProperty = properties.find((p) => p.id === propertyId) || properties[0];
  const currencySymbol = activeProperty?.currencySymbol || '€';

  // Available tasks for selected property
  const availableTasks = tasks.filter((t) => !t.propertyId || t.propertyId === propertyId);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      setSuppliersList(getSuppliers(tasks));

      if (documentToEdit) {
        setType(documentToEdit.type || 'invoice');
        setPropertyId(documentToEdit.propertyId || activePropertyId);
        setTaskId(documentToEdit.taskId || '');
        setDocumentNumber(documentToEdit.documentNumber || '');
        setSupplier(documentToEdit.supplier || '');
        setAmount(documentToEdit.amount ? documentToEdit.amount.toString() : '');
        setIssueDate(documentToEdit.issueDate || new Date().toISOString().split('T')[0]);
        setDueDate(documentToEdit.dueDate || '');
        setStatus(documentToEdit.status || 'paid');
        setNotes(documentToEdit.notes || '');
        setFileName(documentToEdit.fileName || '');
        setFileUrl(documentToEdit.fileUrl || '');
        setFileSize(documentToEdit.fileSize || '');
      } else {
        setType('invoice');
        setPropertyId(activePropertyId);
        setTaskId(initialTaskId || '');
        setDocumentNumber(`INV-${Date.now().toString().slice(-4)}`);
        setSupplier(suppliersList[0] || '');
        setAmount('');
        setIssueDate(new Date().toISOString().split('T')[0]);
        setDueDate('');
        setStatus('paid');
        setNotes('');
        setFileName('');
        setFileUrl('');
        setFileSize('');
      }
    }
  }, [isOpen, documentToEdit, activePropertyId, initialTaskId, tasks]);

  if (!isOpen) return null;

  // File Upload Handlers
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processFile(file);
  };

  const processFile = (file: File) => {
    setFileName(file.name);
    setFileSize(`${(file.size / 1024).toFixed(1)} KB`);

    const reader = new FileReader();
    reader.onload = () => {
      setFileUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg(isPt ? 'Por favor insira um valor válido.' : 'Please enter a valid document amount.');
      return;
    }

    if (!documentNumber.trim()) {
      setErrorMsg(isPt ? 'Insira o número do documento/fatura.' : 'Please enter the document or invoice number.');
      return;
    }

    const doc: FinancialDocument = {
      id: documentToEdit ? documentToEdit.id : `doc-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      propertyId,
      taskId: taskId || undefined,
      type,
      documentNumber: documentNumber.trim(),
      supplier: supplier.trim() || (isPt ? 'Fornecedor Geral' : 'General Supplier'),
      amount: parsedAmount,
      currency: activeProperty?.currency || 'EUR',
      currencySymbol,
      issueDate,
      dueDate: dueDate || undefined,
      status,
      notes: notes.trim() || undefined,
      fileName: fileName || undefined,
      fileUrl: fileUrl || undefined,
      fileSize: fileSize || undefined,
      createdAt: documentToEdit ? documentToEdit.createdAt : new Date().toISOString(),
    };

    onSave(doc);
    onClose();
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
        <div className="relative transform overflow-hidden rounded-3xl bg-white text-slate-900 text-left shadow-2xl transition-all sm:my-8 sm:w-full sm:max-w-2xl border border-slate-200/90 animate-in fade-in zoom-in-95 duration-200">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50/80">
            <div className="flex items-center gap-2.5 min-w-0 pr-2">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  type === 'invoice'
                    ? 'bg-blue-100 text-blue-700'
                    : type === 'receipt'
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-purple-100 text-purple-700'
                }`}
              >
                {type === 'invoice' ? <FileText className="w-5 h-5" /> : <Receipt className="w-5 h-5" />}
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                  {documentToEdit
                    ? isPt
                      ? 'Editar Fatura / Recibo'
                      : 'Edit Invoice / Receipt'
                    : isPt
                    ? 'Adicionar Nova Fatura ou Recibo'
                    : 'Add New Invoice or Receipt'}
                </h3>
                <p className="text-2xs text-slate-500">
                  {isPt
                    ? 'Associe despesas e comprovativos à obra e às tarefas correspondentes'
                    : 'Link financial records and receipts to properties and renovation tasks'}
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

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {/* Error Message */}
            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span className="flex-1">{errorMsg}</span>
              </div>
            )}

            {/* Document Type Selector Tabs */}
            <div>
              <label className="block text-2xs font-semibold uppercase text-slate-500 mb-1.5">
                {isPt ? 'Tipo de Documento' : 'Document Type'}
              </label>
              <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setType('invoice')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    type === 'invoice'
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{isPt ? 'Fatura' : 'Invoice'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setType('receipt')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    type === 'receipt'
                      ? 'bg-white text-emerald-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>{isPt ? 'Recibo' : 'Receipt'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setType('quote')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    type === 'quote'
                      ? 'bg-white text-purple-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  <span>{isPt ? 'Orçamento' : 'Quote'}</span>
                </button>
              </div>
            </div>

            {/* Linking Row: Property and Task */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isPt ? 'Propriedade / Obra' : 'Linked Property'} *
                </label>
                <select
                  value={propertyId}
                  onChange={(e) => {
                    setPropertyId(e.target.value);
                    setTaskId('');
                  }}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 font-medium"
                >
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.projectName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {isPt ? 'Vincular a Tarefa Específica' : 'Link to Specific Task'}
                </label>
                <select
                  value={taskId}
                  onChange={(e) => setTaskId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 font-medium truncate"
                >
                  <option value="">{isPt ? '-- Geral / Despesa Global da Obra --' : '-- General Property Expense (No Task) --'}</option>
                  {availableTasks.map((t) => {
                    const title = isPt ? t.taskName.pt || t.taskName.en : t.taskName.en;
                    return (
                      <option key={t.id} value={t.id}>
                        #{t.id} {title} {t.section ? `(${t.section})` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {/* Details Grid: Document #, Supplier, Amount, Status */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isPt ? 'Número do Documento' : 'Document / Invoice Number'} *
                </label>
                <input
                  type="text"
                  value={documentNumber}
                  onChange={(e) => setDocumentNumber(e.target.value)}
                  placeholder="e.g. INV-2026-081"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono font-bold focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 placeholder:text-slate-400"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    {t('contractor')} *
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsSupplierModalOpen(true)}
                    className="text-2xs font-semibold text-blue-600 hover:text-blue-800 transition-colors"
                  >
                    ⚙️ {isPt ? 'Gerir' : 'Manage'}
                  </button>
                </div>
                <select
                  value={supplier}
                  onChange={(e) => {
                    if (e.target.value === '__MANAGE__') {
                      setIsSupplierModalOpen(true);
                    } else {
                      setSupplier(e.target.value);
                    }
                  }}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 font-medium"
                >
                  <option value="">{isPt ? '-- Selecionar Fornecedor --' : '-- Select Supplier --'}</option>
                  {suppliersList.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                  <option value="__MANAGE__" className="text-blue-600 font-semibold">
                    {isPt ? '⚙️ + Gerir Fornecedores...' : '⚙️ + Manage Suppliers...'}
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isPt ? 'Valor Total' : 'Total Amount'} ({currencySymbol}) *
                </label>
                <input
                  type="number"
                  step="any"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono font-bold focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 placeholder:text-slate-400"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isPt ? 'Estado do Pagamento' : 'Payment Status'}
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as FinancialDocumentStatus)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 font-medium"
                >
                  <option value="paid">{isPt ? 'Pago / Liquidado' : 'Paid / Settled'}</option>
                  <option value="pending">{isPt ? 'Pendente' : 'Pending Payment'}</option>
                  <option value="overdue">{isPt ? 'Em Atraso / Vencido' : 'Overdue'}</option>
                  <option value="cancelled">{isPt ? 'Cancelado / Anulado' : 'Cancelled'}</option>
                </select>
              </div>
            </div>

            {/* Dates: Issue Date & Due Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isPt ? 'Data de Emissão' : 'Issue Date'} *
                </label>
                <input
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 font-medium"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isPt ? 'Data de Vencimento' : 'Payment Due Date'}
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 font-medium"
                />
              </div>
            </div>

            {/* Notes / Description */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isPt ? 'Descrição & Observações' : 'Description & Itemized Notes'}
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  isPt
                    ? 'ex: Pagamento de adiantamento de 50% de caixilharia, recibo fiscal anexo...'
                    : 'e.g. 50% fabrication deposit for bespoke joinery, fiscal receipt attached...'
                }
                rows={2}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 placeholder:text-slate-400 font-medium"
              />
            </div>

            {/* File Upload Zone */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                  {isPt ? 'Comprovativo / Fatura em PDF ou Imagem' : 'Receipt / Invoice File (PDF, PNG, JPG)'}
                </label>
                <button
                  type="button"
                  onClick={() => setIsDriveOpen(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-2xs font-semibold transition-colors"
                >
                  <HardDrive className="w-3.5 h-3.5" />
                  <span>{isPt ? 'Importar do Google Drive' : 'Import from Google Drive'}</span>
                </button>
              </div>

              <div
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`relative border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-all ${
                  dragActive
                    ? 'border-blue-500 bg-blue-50/50'
                    : 'border-slate-300 hover:border-slate-400 hover:bg-slate-50'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  onChange={handleFileChange}
                  className="hidden"
                />

                {fileName ? (
                  <div className="flex items-center justify-between p-2 bg-emerald-50 border border-emerald-200 rounded-xl">
                    <div className="flex items-center gap-2 truncate pr-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="text-xs font-bold text-emerald-800 truncate">
                        {fileName}
                      </span>
                      {fileSize && (
                        <span className="text-2xs text-emerald-600 font-mono shrink-0">
                          ({fileSize})
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setFileName('');
                        setFileUrl('');
                        setFileSize('');
                      }}
                      className="text-emerald-700 hover:text-rose-600 text-xs font-bold px-2 py-0.5 rounded"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-center gap-2 text-slate-500 py-1">
                    <UploadCloud className="w-5 h-5 text-blue-600" />
                    <span className="text-xs font-medium">
                      {isPt
                        ? 'Clique ou arraste um PDF ou foto do recibo para anexar'
                        : 'Click or drop PDF/photo of invoice or receipt to attach'}
                    </span>
                  </div>
                )}
              </div>

              <GoogleDriveBrowser
                isOpen={isDriveOpen}
                onClose={() => setIsDriveOpen(false)}
                entityType="financial_doc"
                entityId={documentToEdit?.id || documentNumber || 'pending'}
                onImported={(file) => {
                  setFileName(file.name);
                  setFileUrl(file.url);
                  setFileSize(file.size);
                }}
              />
            </div>

            {/* Modal Buttons */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 border border-slate-200"
              >
                {t('cancel')}
              </button>

              <button
                type="submit"
                className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-all"
              >
                <Check className="w-4 h-4" />
                <span>{documentToEdit ? t('save') : (isPt ? 'Criar Documento' : 'Save Document')}</span>
              </button>
            </div>
          </form>

          {/* Supplier Modal */}
          <SupplierModal
            isOpen={isSupplierModalOpen}
            onClose={() => setIsSupplierModalOpen(false)}
            tasks={tasks}
            onSelectSupplier={(s) => setSupplier(s)}
            selectedSupplier={supplier}
          />
        </div>
      </div>
    </div>
  );
};
