import { describe, it, expect, beforeEach } from 'vitest';
import {
  fetchFinancialDocuments,
  saveFinancialDocument,
  deleteFinancialDocument,
  calculateFinancialMetrics,
  exportFinancialDocumentsCsv,
} from './invoiceService';
import { FinancialDocument, Task } from '../types';

describe('invoiceService', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('initializes with seed default documents when localStorage is empty', async () => {
    const docs = await fetchFinancialDocuments();
    expect(docs.length).toBeGreaterThan(0);
    expect(docs.some((d) => d.type === 'invoice')).toBe(true);
    expect(docs.some((d) => d.type === 'receipt')).toBe(true);
  });

  it('filters documents by propertyId', async () => {
    const docs = await fetchFinancialDocuments('prop-villa-bellatrix');
    expect(docs.every((d) => d.propertyId === 'prop-villa-bellatrix')).toBe(true);

    const emptyDocs = await fetchFinancialDocuments('non-existent-prop');
    expect(emptyDocs).toHaveLength(0);
  });

  it('saves a new financial document and persists it', async () => {
    const newDoc: FinancialDocument = {
      id: 'doc-test-1',
      propertyId: 'prop-villa-bellatrix',
      taskId: 'task-101',
      type: 'invoice',
      documentNumber: 'INV-TEST-999',
      supplier: 'Flos Lighting',
      amount: 5400,
      issueDate: '2026-11-12',
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    await saveFinancialDocument(newDoc);
    const retrieved = await fetchFinancialDocuments();
    const found = retrieved.find((d) => d.id === 'doc-test-1');
    expect(found).toBeDefined();
    expect(found?.documentNumber).toBe('INV-TEST-999');
    expect(found?.amount).toBe(5400);
    expect(found?.supplier).toBe('Flos Lighting');
  });

  it('updates an existing financial document', async () => {
    const docToUpdate: FinancialDocument = {
      id: 'doc-inv-001',
      propertyId: 'prop-villa-bellatrix',
      type: 'invoice',
      documentNumber: 'INV-2026-UPDATED',
      supplier: 'Precision Tradesmen Co.',
      amount: 4000,
      issueDate: '2026-11-02',
      status: 'paid',
      createdAt: '2026-11-02T10:00:00Z',
    };

    await saveFinancialDocument(docToUpdate);
    const docs = await fetchFinancialDocuments();
    const found = docs.find((d) => d.id === 'doc-inv-001');
    expect(found?.documentNumber).toBe('INV-2026-UPDATED');
    expect(found?.amount).toBe(4000);
  });

  it('deletes a financial document by ID', async () => {
    await deleteFinancialDocument('doc-rec-002');
    const docs = await fetchFinancialDocuments();
    expect(docs.find((d) => d.id === 'doc-rec-002')).toBeUndefined();
  });

  it('calculates metrics correctly', () => {
    const sampleDocs: FinancialDocument[] = [
      {
        id: '1',
        propertyId: 'p1',
        type: 'invoice',
        documentNumber: 'INV-1',
        supplier: 'S1',
        amount: 1000,
        issueDate: '2026-11-01',
        status: 'paid',
        createdAt: '',
      },
      {
        id: '2',
        propertyId: 'p1',
        type: 'receipt',
        documentNumber: 'REC-1',
        supplier: 'S2',
        amount: 500,
        issueDate: '2026-11-02',
        status: 'paid',
        createdAt: '',
      },
      {
        id: '3',
        propertyId: 'p1',
        type: 'invoice',
        documentNumber: 'INV-2',
        supplier: 'S3',
        amount: 2500,
        issueDate: '2026-11-03',
        status: 'pending',
        createdAt: '',
      },
    ];

    const metrics = calculateFinancialMetrics(sampleDocs);
    expect(metrics.totalCount).toBe(3);
    expect(metrics.totalAmount).toBe(4000);
    expect(metrics.invoicesCount).toBe(2);
    expect(metrics.invoicesAmount).toBe(3500);
    expect(metrics.receiptsCount).toBe(1);
    expect(metrics.receiptsAmount).toBe(500);
    expect(metrics.paidAmount).toBe(1500);
    expect(metrics.pendingAmount).toBe(2500);
  });

  it('generates a valid CSV export with task names', () => {
    const mockTasks: Task[] = [
      {
        id: 'task-101',
        categoryId: 'build',
        section: 'General',
        taskName: { en: 'Site Setup & Preliminaries', pt: 'Estaleiro e Trabalhos Preliminares' },
        scope: { en: 'Hoarding', pt: 'Tapumes' },
        contractorName: 'Precision Tradesmen Co.',
        estimatedBudget: 3500,
        actualCost: 3200,
        externalUrls: [],
        attachments: [],
      },
    ];

    const sampleDocs: FinancialDocument[] = [
      {
        id: '1',
        propertyId: 'p1',
        taskId: 'task-101',
        type: 'invoice',
        documentNumber: 'INV-99',
        supplier: 'Precision Tradesmen Co.',
        amount: 3200,
        issueDate: '2026-11-02',
        status: 'paid',
        notes: 'Preliminaries skip disposal',
        fileName: 'Invoice_99.pdf',
        createdAt: '',
      },
    ];

    const csvEn = exportFinancialDocumentsCsv(sampleDocs, mockTasks, '€', false);
    expect(csvEn).toContain('Type,Document #,Supplier');
    expect(csvEn).toContain('INV-99');
    expect(csvEn).toContain('Site Setup & Preliminaries');
    expect(csvEn).toContain('Precision Tradesmen Co.');
    expect(csvEn).toContain('3200');

    const csvPt = exportFinancialDocumentsCsv(sampleDocs, mockTasks, '€', true);
    expect(csvPt).toContain('Tipo,Nº Documento,Fornecedor');
    expect(csvPt).toContain('Estaleiro e Trabalhos Preliminares');
  });
});
