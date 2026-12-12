import { describe, it, expect, beforeEach } from 'vitest';
import {
  getSuppliers,
  saveSuppliers,
  addSupplier,
  removeSupplier,
  updateSupplier,
  DEFAULT_SUPPLIERS,
  getSupplierProfiles,
  getSupplierProfileByName,
  saveSupplierProfile,
  deleteSupplierProfile,
} from './supplierService';
import { Task } from '../types';

describe('supplierService', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns default suppliers when localStorage is empty', () => {
    const suppliers = getSuppliers();
    expect(suppliers.length).toBeGreaterThan(0);
    expect(suppliers).toContain('Apex Roofing');
    expect(suppliers).toContain('Woodwork Ltd');
  });

  it('includes unique suppliers from tasks if not in list', () => {
    const mockTasks: Partial<Task>[] = [
      { id: 't1', contractorName: 'Bespoke Stone Co' },
      { id: 't2', contractorName: 'Apex Roofing' }, // already in default
    ];

    const suppliers = getSuppliers(mockTasks as Task[]);
    expect(suppliers).toContain('Bespoke Stone Co');
    expect(suppliers).toContain('Apex Roofing');
  });

  it('adds a new supplier and persists to localStorage', () => {
    const result = addSupplier('Custom Tile Masters');
    expect(result.success).toBe(true);
    expect(result.suppliers).toContain('Custom Tile Masters');

    // Verify retrieval after saving
    const retrieved = getSuppliers();
    expect(retrieved).toContain('Custom Tile Masters');
  });

  it('prevents adding duplicate supplier names (case-insensitive)', () => {
    addSupplier('Lighting Specialists');
    const duplicateAttempt = addSupplier('lighting specialists');
    expect(duplicateAttempt.success).toBe(false);
    expect(duplicateAttempt.error).toContain('already exists');
  });

  it('removes a supplier from the list', () => {
    addSupplier('Temporary Contractor');
    expect(getSuppliers()).toContain('Temporary Contractor');

    const updated = removeSupplier('Temporary Contractor');
    expect(updated).not.toContain('Temporary Contractor');
    expect(getSuppliers()).not.toContain('Temporary Contractor');
  });

  it('updates / renames a supplier successfully', () => {
    addSupplier('Old Name Ltd');
    const updateResult = updateSupplier('Old Name Ltd', 'New Name Ltd');
    expect(updateResult.success).toBe(true);
    expect(updateResult.suppliers).toContain('New Name Ltd');
    expect(updateResult.suppliers).not.toContain('Old Name Ltd');
  });

  it('saves, retrieves, and deletes rich Brazilian supplier profiles with bank and PIX details', () => {
    const saved = saveSupplierProfile({
      id: '',
      name: 'Marmoraria Guanabara',
      razaoSocial: 'Marmoraria Guanabara Comércio Ltda',
      documentType: 'CNPJ',
      cpfCnpj: '12.345.678/0001-99',
      inscricaoEstadual: '78.123.456',
      inscricaoMunicipal: '0412345-6',
      tradeCategory: 'Marmoraria',
      contactName: 'Carlos Silva',
      phone: '+55 (21) 99888-7766',
      email: 'financeiro@marmorariaguanabara.com.br',
      cep: '20220-000',
      address: 'Av. Cidade de Lima, 340 - Santo Cristo',
      city: 'Rio de Janeiro',
      state: 'RJ',
      bankDetails: {
        bankCode: '341',
        bankName: 'Itaú Unibanco',
        agency: '0412',
        accountNumber: '54321-0',
        accountType: 'corrente',
        pixKeyType: 'cnpj',
        pixKey: '12.345.678/0001-99',
      },
      notes: 'Emite NF-e, pagamento 50/50',
    });

    expect(saved.success).toBe(true);
    expect(getSuppliers()).toContain('Marmoraria Guanabara');

    const fetched = getSupplierProfileByName('Marmoraria Guanabara');
    expect(fetched).toBeDefined();
    expect(fetched?.cpfCnpj).toBe('12.345.678/0001-99');
    expect(fetched?.bankDetails?.bankCode).toBe('341');
    expect(fetched?.bankDetails?.pixKey).toBe('12.345.678/0001-99');
    expect(fetched?.state).toBe('RJ');

    const afterDelete = deleteSupplierProfile('Marmoraria Guanabara');
    expect(afterDelete.some((p) => p.name === 'Marmoraria Guanabara')).toBe(false);
    expect(getSuppliers()).not.toContain('Marmoraria Guanabara');
  });
});
