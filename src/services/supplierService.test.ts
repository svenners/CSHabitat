import { describe, it, expect, beforeEach } from 'vitest';
import {
  getSuppliers,
  saveSuppliers,
  addSupplier,
  removeSupplier,
  updateSupplier,
  DEFAULT_SUPPLIERS,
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
});
