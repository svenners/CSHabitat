import { Task } from '../types';

export const DEFAULT_SUPPLIERS: string[] = [
  'Alves & Silva Lda',
  'Apex Roofing',
  'Appliance Hub',
  'Artisans Guild',
  'BuildCorp',
  'DemoPro',
  'Elite Finishes & Decor',
  'Locks Ltd',
  'Lumina Tech',
  'Precision Tradesmen Co.',
  'Woodwork Ltd',
];

const STORAGE_KEY = 'cshabitat_suppliers';

/**
 * Retrieves the current configured list of suppliers.
 * Falls back to DEFAULT_SUPPLIERS and any supplier names present in existingTasks.
 */
export function getSuppliers(existingTasks?: Task[]): string[] {
  let list: string[] = [];
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        list = parsed.filter((s) => typeof s === 'string' && s.trim().length > 0);
      }
    }
  } catch (err) {
    console.warn('Failed to parse suppliers from localStorage:', err);
  }

  if (list.length === 0) {
    list = [...DEFAULT_SUPPLIERS];
  }

  // Also include any suppliers from existing tasks to prevent orphan data
  if (existingTasks && existingTasks.length > 0) {
    existingTasks.forEach((t) => {
      const name = t.contractorName?.trim();
      if (name && !list.some((existing) => existing.toLowerCase() === name.toLowerCase())) {
        list.push(name);
      }
    });
  }

  return sortSuppliers(list);
}

/**
 * Persists the suppliers list to localStorage and emits an update event.
 */
export function saveSuppliers(suppliers: string[]): string[] {
  const cleanList = sortSuppliers(
    suppliers
      .map((s) => s.trim())
      .filter((s) => s.length > 0)
  );

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanList));
      window.dispatchEvent(new CustomEvent('cshabitat_suppliers_updated', { detail: cleanList }));
    } catch (err) {
      console.error('Failed to save suppliers to localStorage:', err);
    }
  }

  return cleanList;
}

/**
 * Adds a new supplier to the configured list.
 */
export function addSupplier(name: string, existingTasks?: Task[]): { success: boolean; suppliers: string[]; error?: string } {
  const trimmed = name.trim();
  if (!trimmed) {
    return { success: false, suppliers: getSuppliers(existingTasks), error: 'Supplier name cannot be empty' };
  }

  const current = getSuppliers(existingTasks);
  const exists = current.some((s) => s.toLowerCase() === trimmed.toLowerCase());
  if (exists) {
    return { success: false, suppliers: current, error: 'Supplier already exists' };
  }

  const updated = saveSuppliers([...current, trimmed]);
  return { success: true, suppliers: updated };
}

/**
 * Removes a supplier from the configured list.
 */
export function removeSupplier(name: string, existingTasks?: Task[]): string[] {
  const current = getSuppliers(existingTasks);
  const filtered = current.filter((s) => s.toLowerCase() !== name.trim().toLowerCase());
  return saveSuppliers(filtered);
}

/**
 * Renames an existing supplier in the configured list.
 */
export function updateSupplier(oldName: string, newName: string, existingTasks?: Task[]): { success: boolean; suppliers: string[]; error?: string } {
  const trimmedNew = newName.trim();
  if (!trimmedNew) {
    return { success: false, suppliers: getSuppliers(existingTasks), error: 'Supplier name cannot be empty' };
  }

  const current = getSuppliers(existingTasks);
  const exists = current.some(
    (s) => s.toLowerCase() === trimmedNew.toLowerCase() && s.toLowerCase() !== oldName.trim().toLowerCase()
  );
  if (exists) {
    return { success: false, suppliers: current, error: 'Another supplier with this name already exists' };
  }

  const mapped = current.map((s) => (s.toLowerCase() === oldName.trim().toLowerCase() ? trimmedNew : s));
  const updated = saveSuppliers(mapped);
  return { success: true, suppliers: updated };
}

/**
 * Helper to deduplicate and sort suppliers case-insensitively.
 */
function sortSuppliers(list: string[]): string[] {
  const seen = new Set<string>();
  const unique: string[] = [];

  list.forEach((item) => {
    const trimmed = item.trim();
    const lower = trimmed.toLowerCase();
    if (trimmed && !seen.has(lower)) {
      seen.add(lower);
      unique.push(trimmed);
    }
  });

  return unique.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
}
