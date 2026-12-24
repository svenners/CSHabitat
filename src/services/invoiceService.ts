import { FinancialDocument, FinancialDocumentType, FinancialDocumentStatus, Task } from '../types';
import { apiRequest, shouldUseServerApi } from './apiClient';

const STORAGE_KEY = 'cshabitat_financial_documents_v1';

/**
 * Seed initial sample invoices and receipts linked to properties and tasks.
 */
export const defaultFinancialDocuments: FinancialDocument[] = [
  {
    id: 'doc-inv-001',
    propertyId: 'prop-villa-bellatrix',
    taskId: '101',
    type: 'invoice',
    documentNumber: 'INV-2026-081',
    supplier: 'Precision Tradesmen Co.',
    amount: 3200,
    currency: 'EUR',
    currencySymbol: '€',
    issueDate: '2026-11-02',
    dueDate: '2026-11-30',
    status: 'paid',
    notes: 'Structural preliminaries, protection hoarding and waste skip disposal.',
    fileName: 'Invoice_INV-2026-081_Precision.pdf',
    createdAt: '2026-11-02T10:00:00Z',
  },
  {
    id: 'doc-rec-002',
    propertyId: 'prop-villa-bellatrix',
    taskId: '102',
    type: 'receipt',
    documentNumber: 'REC-4821',
    supplier: 'Precision Tradesmen Co.',
    amount: 1450,
    currency: 'EUR',
    currencySymbol: '€',
    issueDate: '2026-11-04',
    status: 'paid',
    notes: 'Acro props rental & demolition debris removal slip.',
    fileName: 'Receipt_REC-4821_SkipDisposal.pdf',
    createdAt: '2026-11-04T14:30:00Z',
  },
  {
    id: 'doc-inv-003',
    propertyId: 'prop-villa-bellatrix',
    taskId: '201',
    type: 'invoice',
    documentNumber: 'FT-2026/049',
    supplier: 'Elite Finishes & Decor',
    amount: 4800,
    currency: 'EUR',
    currencySymbol: '€',
    issueDate: '2026-11-06',
    dueDate: '2026-12-06',
    status: 'pending',
    notes: 'Supply and fabrication deposit for Calacatta Viola Marble vanity tops.',
    fileName: 'Fatura_FT-2026-049_Elite_Marble.pdf',
    createdAt: '2026-11-06T11:15:00Z',
  },
  {
    id: 'doc-rec-004',
    propertyId: 'prop-villa-bellatrix',
    taskId: '301',
    type: 'receipt',
    documentNumber: 'REC-9912',
    supplier: 'Lumina Tech',
    amount: 1850,
    currency: 'EUR',
    currencySymbol: '€',
    issueDate: '2026-11-08',
    status: 'paid',
    notes: 'Architectural trimless downlights & DALI dimming driver units.',
    fileName: 'Receipt_Lumina_Trimless.pdf',
    createdAt: '2026-11-08T16:00:00Z',
  },
  {
    id: 'doc-inv-005',
    propertyId: 'prop-villa-bellatrix',
    type: 'invoice',
    documentNumber: 'INV-2026-904',
    supplier: 'Alves & Silva Lda',
    amount: 2200,
    currency: 'EUR',
    currencySymbol: '€',
    issueDate: '2026-11-10',
    dueDate: '2026-11-24',
    status: 'overdue',
    notes: 'General site scaffolding rental and health & safety signage.',
    fileName: 'Scaffolding_Rental_Invoice_Nov.pdf',
    createdAt: '2026-11-10T09:20:00Z',
  },
];

/**
 * Fetch all financial documents, optionally filtered by propertyId.
 */
export async function fetchFinancialDocuments(propertyId?: string): Promise<FinancialDocument[]> {
  if (shouldUseServerApi()) {
    const query = propertyId ? `?propertyId=${encodeURIComponent(propertyId)}` : '';
    return apiRequest<FinancialDocument[]>(`/api/financial-documents${query}`);
  }

  let docs: FinancialDocument[] = [];
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        docs = parsed;
      }
    }
  } catch (err) {
    console.warn('Failed to parse financial documents from storage:', err);
  }

  // If storage is completely empty, initialize with default seed documents
  if (docs.length === 0) {
    docs = [...defaultFinancialDocuments];
    saveAllFinancialDocuments(docs);
  }

  if (propertyId) {
    return docs.filter((d) => d.propertyId === propertyId);
  }

  return docs;
}

/**
 * Save or update a financial document.
 */
export async function saveFinancialDocument(doc: FinancialDocument): Promise<FinancialDocument> {
  if (shouldUseServerApi()) {
    const saved = await apiRequest<FinancialDocument>(
      `/api/financial-documents/${encodeURIComponent(doc.id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(doc),
      }
    );
    window.dispatchEvent(new CustomEvent('cshabitat_financial_docs_updated', { detail: saved }));
    return saved;
  }

  const docs = await fetchFinancialDocuments();
  const index = docs.findIndex((d) => d.id === doc.id);

  let updatedDocs: FinancialDocument[];
  if (index >= 0) {
    updatedDocs = [...docs];
    updatedDocs[index] = { ...doc };
  } else {
    updatedDocs = [doc, ...docs];
  }

  saveAllFinancialDocuments(updatedDocs);
  return doc;
}

/**
 * Delete a financial document by ID.
 */
export async function deleteFinancialDocument(id: string): Promise<void> {
  if (shouldUseServerApi()) {
    await apiRequest(`/api/financial-documents/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    window.dispatchEvent(new CustomEvent('cshabitat_financial_docs_updated', { detail: id }));
    return;
  }

  const docs = await fetchFinancialDocuments();
  const filtered = docs.filter((d) => d.id !== id);
  saveAllFinancialDocuments(filtered);
}

/**
 * Save all documents to localStorage and emit custom update event.
 */
function saveAllFinancialDocuments(docs: FinancialDocument[]): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(docs));
      window.dispatchEvent(new CustomEvent('cshabitat_financial_docs_updated', { detail: docs }));
    } catch (err) {
      console.error('Failed to save financial documents:', err);
    }
  }
}

export interface FinancialMetrics {
  totalCount: number;
  totalAmount: number;
  invoicesCount: number;
  invoicesAmount: number;
  receiptsCount: number;
  receiptsAmount: number;
  paidAmount: number;
  pendingAmount: number;
  overdueAmount: number;
}

/**
 * Calculate financial totals and breakdown for the given documents.
 */
export function calculateFinancialMetrics(docs: FinancialDocument[]): FinancialMetrics {
  let totalAmount = 0;
  let invoicesCount = 0;
  let invoicesAmount = 0;
  let receiptsCount = 0;
  let receiptsAmount = 0;
  let paidAmount = 0;
  let pendingAmount = 0;
  let overdueAmount = 0;

  docs.forEach((d) => {
    const amt = Number(d.amount) || 0;
    totalAmount += amt;

    if (d.type === 'invoice') {
      invoicesCount += 1;
      invoicesAmount += amt;
    } else if (d.type === 'receipt') {
      receiptsCount += 1;
      receiptsAmount += amt;
    }

    if (d.status === 'paid') {
      paidAmount += amt;
    } else if (d.status === 'pending') {
      pendingAmount += amt;
    } else if (d.status === 'overdue') {
      overdueAmount += amt;
    }
  });

  return {
    totalCount: docs.length,
    totalAmount,
    invoicesCount,
    invoicesAmount,
    receiptsCount,
    receiptsAmount,
    paidAmount,
    pendingAmount,
    overdueAmount,
  };
}

/**
 * Export financial documents list to clean CSV format.
 */
export function exportFinancialDocumentsCsv(
  docs: FinancialDocument[],
  tasks: Task[],
  currencySymbol = '€',
  isPt = false
): string {
  const taskMap = new Map<string, Task>();
  tasks.forEach((t) => taskMap.set(t.id, t));

  const headers = isPt
    ? [
        'Tipo',
        'Nº Documento',
        'Fornecedor',
        `Valor (${currencySymbol})`,
        'Estado',
        'Data de Emissão',
        'Data de Vencimento',
        'ID da Tarefa',
        'Nome da Tarefa',
        'Notas',
        'Ficheiro Anexo',
      ]
    : [
        'Type',
        'Document #',
        'Supplier',
        `Amount (${currencySymbol})`,
        'Status',
        'Issue Date',
        'Due Date',
        'Task ID',
        'Task Name',
        'Notes',
        'Attachment',
      ];

  const escapeCsv = (val: any): string => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows: string[] = [headers.map(escapeCsv).join(',')];

  docs.forEach((d) => {
    const task = d.taskId ? taskMap.get(d.taskId) : undefined;
    const taskTitle = task
      ? isPt
        ? task.taskName.pt || task.taskName.en
        : task.taskName.en
      : isPt
      ? 'Geral / Sem Tarefa'
      : 'General Expense';

    const typeLabel =
      d.type === 'invoice'
        ? isPt
          ? 'Fatura'
          : 'Invoice'
        : d.type === 'receipt'
        ? isPt
          ? 'Recibo'
          : 'Receipt'
        : isPt
        ? 'Orçamento'
        : 'Quote';

    const statusLabel =
      d.status === 'paid'
        ? isPt
          ? 'Pago'
          : 'Paid'
        : d.status === 'pending'
        ? isPt
          ? 'Pendente'
          : 'Pending'
        : d.status === 'overdue'
        ? isPt
          ? 'Vencido'
          : 'Overdue'
        : d.status;

    const row = [
      typeLabel,
      d.documentNumber,
      d.supplier,
      d.amount,
      statusLabel,
      d.issueDate,
      d.dueDate || '',
      d.taskId || '',
      taskTitle,
      d.notes || '',
      d.fileName || '',
    ];

    rows.push(row.map(escapeCsv).join(','));
  });

  return rows.join('\r\n');
}
