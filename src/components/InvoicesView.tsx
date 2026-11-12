import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FileText,
  Receipt,
  Plus,
  Search,
  Download,
  Filter,
  DollarSign,
  Calendar,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Paperclip,
  Trash2,
  Edit2,
  ExternalLink,
  Truck,
  Building,
  ArrowUpDown,
  FileSpreadsheet,
  Layers,
  X,
  Eye,
  Check,
  ChevronRight
} from 'lucide-react';
import {
  FinancialDocument,
  FinancialDocumentType,
  FinancialDocumentStatus,
  Property,
  Task,
  Category,
} from '../types';
import { formatCurrency } from '../services/calculationService';
import {
  calculateFinancialMetrics,
  exportFinancialDocumentsCsv,
} from '../services/invoiceService';
import { InvoiceModal } from './InvoiceModal';
import { SupplierModal } from './SupplierModal';

interface InvoicesViewProps {
  documents: FinancialDocument[];
  properties: Property[];
  activeProperty: Property;
  tasks: Task[];
  categories: Category[];
  onSaveDocument: (doc: FinancialDocument) => void;
  onDeleteDocument: (docId: string) => void;
  onOpenTaskDetails?: (task: Task) => void;
}

export const InvoicesView: React.FC<InvoicesViewProps> = ({
  documents,
  properties,
  activeProperty,
  tasks,
  categories,
  onSaveDocument,
  onDeleteDocument,
  onOpenTaskDetails,
}) => {
  const { t, i18n } = useTranslation();
  const isPt = i18n.language.startsWith('pt');

  // Search & Filters State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedTaskFilter, setSelectedTaskFilter] = useState<string>('all');
  const [selectedSupplierFilter, setSelectedSupplierFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc' | 'number'>('date-desc');

  // Modals state
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<FinancialDocument | null>(null);
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);

  // File Preview Modal
  const [previewDoc, setPreviewDoc] = useState<FinancialDocument | null>(null);

  // Property-scoped documents
  const propertyDocs = useMemo(() => {
    return documents.filter((d) => !d.propertyId || d.propertyId === activeProperty.id);
  }, [documents, activeProperty.id]);

  // Task lookup map
  const taskMap = useMemo(() => {
    const map = new Map<string, Task>();
    tasks.forEach((t) => map.set(t.id, t));
    return map;
  }, [tasks]);

  // Unique suppliers from propertyDocs
  const uniqueSuppliers = useMemo(() => {
    const set = new Set<string>();
    propertyDocs.forEach((d) => {
      if (d.supplier) set.add(d.supplier);
    });
    return Array.from(set).sort();
  }, [propertyDocs]);

  // Filtered and Sorted Documents
  const filteredDocuments = useMemo(() => {
    return propertyDocs
      .filter((doc) => {
        // Search filter
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const task = doc.taskId ? taskMap.get(doc.taskId) : null;
          const taskNameEn = task?.taskName?.en?.toLowerCase() || '';
          const taskNamePt = task?.taskName?.pt?.toLowerCase() || '';
          const matchNum = doc.documentNumber.toLowerCase().includes(q);
          const matchSup = doc.supplier.toLowerCase().includes(q);
          const matchNotes = doc.notes?.toLowerCase().includes(q) || false;
          const matchTask = taskNameEn.includes(q) || taskNamePt.includes(q) || doc.taskId?.toLowerCase().includes(q);
          if (!matchNum && !matchSup && !matchNotes && !matchTask) return false;
        }

        // Type filter
        if (selectedType !== 'all' && doc.type !== selectedType) return false;

        // Status filter
        if (selectedStatus !== 'all' && doc.status !== selectedStatus) return false;

        // Task filter
        if (selectedTaskFilter === 'unassigned') {
          if (doc.taskId) return false;
        } else if (selectedTaskFilter !== 'all') {
          if (doc.taskId !== selectedTaskFilter) return false;
        }

        // Supplier filter
        if (selectedSupplierFilter !== 'all' && doc.supplier !== selectedSupplierFilter) return false;

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'date-desc') {
          return new Date(b.issueDate).getTime() - new Date(a.issueDate).getTime();
        }
        if (sortBy === 'date-asc') {
          return new Date(a.issueDate).getTime() - new Date(b.issueDate).getTime();
        }
        if (sortBy === 'amount-desc') {
          return (b.amount || 0) - (a.amount || 0);
        }
        if (sortBy === 'amount-asc') {
          return (a.amount || 0) - (b.amount || 0);
        }
        if (sortBy === 'number') {
          return a.documentNumber.localeCompare(b.documentNumber);
        }
        return 0;
      });
  }, [propertyDocs, searchQuery, selectedType, selectedStatus, selectedTaskFilter, selectedSupplierFilter, sortBy, taskMap]);

  // Calculate Metrics
  const metrics = useMemo(() => {
    return calculateFinancialMetrics(propertyDocs);
  }, [propertyDocs]);

  // Export to CSV
  const handleExportCsv = () => {
    const csvContent = exportFinancialDocumentsCsv(
      filteredDocuments,
      tasks,
      activeProperty.currencySymbol || '€',
      isPt
    );
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `CSHabitat_${activeProperty.projectName.replace(/\s+/g, '_')}_Invoices_Receipts_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getStatusBadge = (status: FinancialDocumentStatus) => {
    switch (status) {
      case 'paid':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            <span>{isPt ? 'Pago' : 'Paid'}</span>
          </span>
        );
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
            <Clock className="w-3 h-3 text-amber-600" />
            <span>{isPt ? 'Pendente' : 'Pending'}</span>
          </span>
        );
      case 'overdue':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200">
            <AlertTriangle className="w-3 h-3 text-rose-600" />
            <span>{isPt ? 'Vencido' : 'Overdue'}</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
            <span>{status}</span>
          </span>
        );
    }
  };

  const getTypeBadge = (type: FinancialDocumentType) => {
    switch (type) {
      case 'invoice':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-bold uppercase tracking-wider bg-blue-100 text-blue-700 border border-blue-200">
            <FileText className="w-3 h-3" />
            <span>{isPt ? 'Fatura' : 'Invoice'}</span>
          </span>
        );
      case 'receipt':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-bold uppercase tracking-wider bg-emerald-100 text-emerald-700 border border-emerald-200">
            <Receipt className="w-3 h-3" />
            <span>{isPt ? 'Recibo' : 'Receipt'}</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-bold uppercase tracking-wider bg-purple-100 text-purple-700 border border-purple-200">
            <Paperclip className="w-3 h-3" />
            <span>{isPt ? 'Orçamento' : 'Quote'}</span>
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* 1. Header Banner & Context */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-7 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md text-xs font-bold uppercase bg-blue-50 text-blue-700 border border-blue-200">
                {isPt ? 'Gestão Financeira & Comprovativos' : 'Financial Documents & Invoicing'}
              </span>
              <span className="text-xs text-slate-400">•</span>
              <span className="text-xs font-semibold text-slate-600">
                {activeProperty.projectName}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {isPt ? 'Recibos & Faturas da Obra' : 'Receipts & Invoices Manager'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              {isPt
                ? 'Centralize todas as faturas, recibos fiscais e comprovativos vinculados às tarefas e à propriedade.'
                : 'Centralize and track all contractor invoices, supplier receipts, and fiscal documents linked to tasks.'}
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              onClick={() => setIsSupplierModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-all shadow-xs"
              title={isPt ? 'Gerir fornecedores' : 'Manage suppliers'}
            >
              <Truck className="w-3.5 h-3.5 text-blue-600" />
              <span>{isPt ? 'Fornecedores' : 'Suppliers'}</span>
            </button>

            <button
              onClick={handleExportCsv}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-all shadow-xs"
              title={isPt ? 'Exportar relatório CSV' : 'Export CSV Report'}
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>CSV</span>
            </button>

            <button
              onClick={() => {
                setEditingDoc(null);
                setIsInvoiceModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold transition-all shadow-sm shadow-blue-500/20"
            >
              <Plus className="w-4 h-4" />
              <span>{isPt ? 'Nova Fatura / Recibo' : 'Add Invoice / Receipt'}</span>
            </button>
          </div>
        </div>

        {/* 2. Financial KPI Metric Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mt-6 pt-6 border-t border-slate-100">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>{isPt ? 'Total Registado' : 'Total Registered'}</span>
              <DollarSign className="w-4 h-4 text-slate-400" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono text-slate-900 mt-1">
              {formatCurrency(metrics.totalAmount, activeProperty.currencySymbol)}
            </div>
            <p className="text-2xs text-slate-500 mt-1">
              {metrics.totalCount} {isPt ? 'documentos no projeto' : 'documents recorded'}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200/80">
            <div className="flex items-center justify-between text-emerald-800 text-xs font-medium">
              <span>{isPt ? 'Pago / Liquidado' : 'Paid / Settled'}</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono text-emerald-700 mt-1">
              {formatCurrency(metrics.paidAmount, activeProperty.currencySymbol)}
            </div>
            <p className="text-2xs text-emerald-600 mt-1">
              {metrics.totalAmount > 0
                ? `${((metrics.paidAmount / metrics.totalAmount) * 100).toFixed(0)}% ${isPt ? 'do total liquidado' : 'settled'}`
                : isPt ? '0 liquidado' : '0 settled'}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200/80">
            <div className="flex items-center justify-between text-amber-800 text-xs font-medium">
              <span>{isPt ? 'Pendente de Pagamento' : 'Pending Payment'}</span>
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono text-amber-700 mt-1">
              {formatCurrency(metrics.pendingAmount, activeProperty.currencySymbol)}
            </div>
            <p className="text-2xs text-amber-600 mt-1">
              {metrics.invoicesCount} {isPt ? 'faturas emitidas' : 'invoices tracked'}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-rose-50/60 border border-rose-200/80">
            <div className="flex items-center justify-between text-rose-800 text-xs font-medium">
              <span>{isPt ? 'Vencido / Em Atraso' : 'Overdue Invoices'}</span>
              <AlertTriangle className="w-4 h-4 text-rose-600" />
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono text-rose-700 mt-1">
              {formatCurrency(metrics.overdueAmount, activeProperty.currencySymbol)}
            </div>
            <p className="text-2xs text-rose-600 mt-1">
              {isPt ? 'Requer atenção imediata' : 'Requires immediate payment'}
            </p>
          </div>
        </div>
      </div>

      {/* 3. Toolbar: Search & Multi-Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              isPt
                ? 'Pesquisar nº da fatura, fornecedor, tarefa, notas...'
                : 'Search document #, supplier, task name, notes...'
            }
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all text-slate-900 placeholder:text-slate-400 font-medium"
          />
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Type Filter */}
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="text-xs rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="all">{isPt ? 'Todos os Tipos' : 'All Types'}</option>
            <option value="invoice">{isPt ? 'Faturas' : 'Invoices'}</option>
            <option value="receipt">{isPt ? 'Recibos' : 'Receipts'}</option>
            <option value="quote">{isPt ? 'Orçamentos' : 'Quotes'}</option>
          </select>

          {/* Status Filter */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="text-xs rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="all">{isPt ? 'Todos os Estados' : 'All Statuses'}</option>
            <option value="paid">{isPt ? 'Pagos' : 'Paid'}</option>
            <option value="pending">{isPt ? 'Pendentes' : 'Pending'}</option>
            <option value="overdue">{isPt ? 'Vencidos' : 'Overdue'}</option>
          </select>

          {/* Supplier Filter */}
          {uniqueSuppliers.length > 0 && (
            <select
              value={selectedSupplierFilter}
              onChange={(e) => setSelectedSupplierFilter(e.target.value)}
              className="text-xs rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 max-w-[150px] truncate"
            >
              <option value="all">{isPt ? 'Todos os Fornecedores' : 'All Suppliers'}</option>
              {uniqueSuppliers.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}

          {/* Task Link Filter */}
          <select
            value={selectedTaskFilter}
            onChange={(e) => setSelectedTaskFilter(e.target.value)}
            className="text-xs rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 max-w-[150px] truncate"
          >
            <option value="all">{isPt ? 'Todas as Tarefas' : 'All Tasks'}</option>
            <option value="unassigned">{isPt ? 'Geral (Sem Tarefa)' : 'General (No Task)'}</option>
            {tasks.map((t) => (
              <option key={t.id} value={t.id}>
                #{t.id} {isPt ? t.taskName.pt || t.taskName.en : t.taskName.en}
              </option>
            ))}
          </select>

          {/* Sort By */}
          <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl px-2 py-1">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e: any) => setSortBy(e.target.value)}
              className="text-xs bg-transparent font-semibold text-slate-800 focus:outline-none cursor-pointer"
            >
              <option value="date-desc">{isPt ? 'Mais Recentes' : 'Newest First'}</option>
              <option value="date-asc">{isPt ? 'Mais Antigos' : 'Oldest First'}</option>
              <option value="amount-desc">{isPt ? 'Maior Valor' : 'Highest Amount'}</option>
              <option value="amount-asc">{isPt ? 'Menor Valor' : 'Lowest Amount'}</option>
              <option value="number">{isPt ? 'Nº Documento' : 'Document #'}</option>
            </select>
          </div>
        </div>
      </div>

      {/* 4. Table View (Desktop) */}
      <div className="hidden md:block bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs font-semibold uppercase tracking-wider">
                <th className="py-3.5 px-4 w-32">{isPt ? 'Tipo / Nº' : 'Type / Number'}</th>
                <th className="py-3.5 px-4">{isPt ? 'Tarefa Vinculada' : 'Linked Task'}</th>
                <th className="py-3.5 px-4">{t('contractor')}</th>
                <th className="py-3.5 px-4">{isPt ? 'Data Emissão' : 'Issue Date'}</th>
                <th className="py-3.5 px-4 text-right">{isPt ? 'Valor' : 'Amount'}</th>
                <th className="py-3.5 px-4 text-center">{isPt ? 'Estado' : 'Status'}</th>
                <th className="py-3.5 px-4 text-center">{isPt ? 'Anexo' : 'Attachment'}</th>
                <th className="py-3.5 px-4 text-right">{t('actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredDocuments.length > 0 ? (
                filteredDocuments.map((doc) => {
                  const linkedTask = doc.taskId ? taskMap.get(doc.taskId) : null;
                  const taskTitle = linkedTask
                    ? isPt
                      ? linkedTask.taskName.pt || linkedTask.taskName.en
                      : linkedTask.taskName.en
                    : null;

                  return (
                    <tr
                      key={doc.id}
                      className="hover:bg-blue-50/40 transition-colors group"
                    >
                      {/* Document Type & Number */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          {getTypeBadge(doc.type)}
                          <div className="font-mono font-bold text-slate-900 truncate">
                            {doc.documentNumber}
                          </div>
                        </div>
                      </td>

                      {/* Linked Task */}
                      <td className="py-3.5 px-4 max-w-[220px]">
                        {linkedTask ? (
                          <div
                            onClick={() => onOpenTaskDetails && onOpenTaskDetails(linkedTask)}
                            className="cursor-pointer group-hover:text-blue-600 transition-colors"
                            title={isPt ? 'Clique para abrir tarefa' : 'Click to view task details'}
                          >
                            <span className="font-bold text-slate-800 block truncate">
                              #{linkedTask.id} {taskTitle}
                            </span>
                            <span className="text-2xs text-slate-400 block truncate">
                              {linkedTask.section}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic text-xs">
                            {isPt ? 'Despesa Geral da Obra' : 'General Property Expense'}
                          </span>
                        )}
                      </td>

                      {/* Supplier */}
                      <td className="py-3.5 px-4 font-medium text-slate-800 max-w-[160px] truncate">
                        <div className="flex items-center gap-1.5">
                          <Truck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{doc.supplier}</span>
                        </div>
                      </td>

                      {/* Issue Date & Due Date */}
                      <td className="py-3.5 px-4 text-slate-600 font-medium">
                        <div>{doc.issueDate}</div>
                        {doc.dueDate && (
                          <div className="text-2xs text-slate-400">
                            {isPt ? 'Vence: ' : 'Due: '} {doc.dueDate}
                          </div>
                        )}
                      </td>

                      {/* Amount */}
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 text-sm">
                        {formatCurrency(doc.amount, doc.currencySymbol || activeProperty.currencySymbol)}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 text-center">
                        {getStatusBadge(doc.status)}
                      </td>

                      {/* Attachment file */}
                      <td className="py-3.5 px-4 text-center">
                        {doc.fileName ? (
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 text-2xs font-semibold border border-blue-200 transition-colors"
                            title={doc.fileName}
                          >
                            <Paperclip className="w-3 h-3" />
                            <span className="max-w-[70px] truncate">{doc.fileName}</span>
                          </button>
                        ) : (
                          <span className="text-slate-300 text-xs">—</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingDoc(doc);
                              setIsInvoiceModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 transition-colors"
                            title={isPt ? 'Editar documento' : 'Edit document'}
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  isPt
                                    ? `Tem certeza que deseja excluir o documento ${doc.documentNumber}?`
                                    : `Are you sure you want to delete ${doc.documentNumber}?`
                                )
                              ) {
                                onDeleteDocument(doc.id);
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title={isPt ? 'Eliminar documento' : 'Delete document'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400 text-xs">
                    {isPt
                      ? 'Nenhum recibo ou fatura encontrado com os filtros atuais.'
                      : 'No receipts or invoices found matching your filters.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Mobile Cards View */}
      <div className="md:hidden space-y-3">
        {filteredDocuments.length > 0 ? (
          filteredDocuments.map((doc) => {
            const linkedTask = doc.taskId ? taskMap.get(doc.taskId) : null;
            const taskTitle = linkedTask
              ? isPt
                ? linkedTask.taskName.pt || linkedTask.taskName.en
                : linkedTask.taskName.en
              : null;

            return (
              <div
                key={doc.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {getTypeBadge(doc.type)}
                      {getStatusBadge(doc.status)}
                    </div>
                    <div className="font-mono font-bold text-slate-900 text-sm">
                      {doc.documentNumber}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-base font-bold font-mono text-slate-900">
                      {formatCurrency(doc.amount, doc.currencySymbol || activeProperty.currencySymbol)}
                    </div>
                    <div className="text-2xs text-slate-400">{doc.issueDate}</div>
                  </div>
                </div>

                {/* Linked Task & Supplier */}
                <div className="pt-2 border-t border-slate-100 text-xs space-y-1">
                  <div className="flex items-center justify-between text-slate-600">
                    <span className="font-medium text-slate-400">{isPt ? 'Tarefa:' : 'Task:'}</span>
                    <span className="font-semibold text-slate-800 truncate max-w-[200px]">
                      {linkedTask ? `#${linkedTask.id} ${taskTitle}` : isPt ? 'Geral' : 'General'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-slate-600">
                    <span className="font-medium text-slate-400">{t('contractor')}:</span>
                    <span className="font-semibold text-slate-800 truncate max-w-[200px]">
                      {doc.supplier}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  {doc.fileName ? (
                    <button
                      type="button"
                      onClick={() => setPreviewDoc(doc)}
                      className="inline-flex items-center gap-1 text-xs text-blue-600 font-semibold"
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                      <span>{doc.fileName}</span>
                    </button>
                  ) : (
                    <span className="text-2xs text-slate-400">No file</span>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingDoc(doc);
                        setIsInvoiceModalOpen(true);
                      }}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm('Delete document?')) onDeleteDocument(doc.id);
                      }}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="text-center py-10 bg-white rounded-2xl border border-slate-200 text-slate-400 text-xs">
            {isPt ? 'Nenhum documento encontrado.' : 'No documents found.'}
          </div>
        )}
      </div>

      {/* 6. Document Preview Lightbox Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-screen items-center justify-center p-4 text-center">
            <div
              className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs transition-opacity"
              onClick={() => setPreviewDoc(null)}
            />

            <div className="relative transform overflow-hidden rounded-3xl bg-white text-slate-900 text-left shadow-2xl transition-all sm:my-8 sm:w-full sm:max-w-3xl border border-slate-200">
              <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-base">
                      {previewDoc.documentNumber} - {previewDoc.fileName}
                    </h3>
                    <p className="text-2xs text-slate-500">
                      {previewDoc.supplier} • {formatCurrency(previewDoc.amount, previewDoc.currencySymbol || activeProperty.currencySymbol)}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setPreviewDoc(null)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6">
                {previewDoc.fileUrl ? (
                  previewDoc.fileUrl.startsWith('data:image') ||
                  /\.(png|jpe?g|webp|gif)$/i.test(previewDoc.fileName || '') ? (
                    <div className="max-h-[70vh] overflow-auto flex justify-center bg-slate-100 rounded-2xl p-4">
                      <img
                        src={previewDoc.fileUrl}
                        alt={previewDoc.fileName || 'Document preview'}
                        className="max-h-[60vh] object-contain rounded-lg shadow-sm"
                      />
                    </div>
                  ) : (
                    <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                      <FileText className="w-12 h-12 text-blue-600 mx-auto" />
                      <div className="font-bold text-slate-800 text-sm">
                        {previewDoc.fileName}
                      </div>
                      <p className="text-xs text-slate-500">
                        {isPt ? 'Documento PDF carregado com sucesso.' : 'PDF Document ready for inspection.'}
                      </p>
                      <a
                        href={previewDoc.fileUrl}
                        download={previewDoc.fileName}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors"
                      >
                        <Download className="w-4 h-4" />
                        <span>{isPt ? 'Transferir Documento' : 'Download Document'}</span>
                      </a>
                    </div>
                  )
                ) : (
                  <div className="p-8 text-center text-xs text-slate-400">
                    {isPt ? 'Sem ficheiro anexo disponível para visualização.' : 'No file attachment available to preview.'}
                  </div>
                )}

                {previewDoc.notes && (
                  <div className="mt-4 p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700">
                    <span className="font-bold block mb-0.5">{isPt ? 'Notas:' : 'Notes:'}</span>
                    <p>{previewDoc.notes}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 7. Create/Edit Document Modal */}
      <InvoiceModal
        isOpen={isInvoiceModalOpen}
        onClose={() => {
          setIsInvoiceModalOpen(false);
          setEditingDoc(null);
        }}
        onSave={onSaveDocument}
        documentToEdit={editingDoc}
        properties={properties}
        activePropertyId={activeProperty.id}
        tasks={tasks}
      />

      {/* 8. Supplier Management Modal */}
      <SupplierModal
        isOpen={isSupplierModalOpen}
        onClose={() => setIsSupplierModalOpen(false)}
        tasks={tasks}
      />
    </div>
  );
};
