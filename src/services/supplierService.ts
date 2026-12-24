import { Task, SupplierProfile } from '../types';
import { apiRequest, shouldUseServerApi } from './apiClient';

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

export const BRAZILIAN_BANKS: { code: string; name: string }[] = [
  { code: '001', name: 'Banco do Brasil' },
  { code: '033', name: 'Santander' },
  { code: '077', name: 'Banco Inter' },
  { code: '104', name: 'Caixa Econômica Federal' },
  { code: '197', name: 'Stone Pagamentos' },
  { code: '208', name: 'BTG Pactual' },
  { code: '237', name: 'Bradesco' },
  { code: '260', name: 'Nubank (Nu Pagamentos)' },
  { code: '290', name: 'PagBank (PagSeguro)' },
  { code: '323', name: 'Mercado Pago' },
  { code: '336', name: 'C6 Bank' },
  { code: '341', name: 'Itaú Unibanco' },
  { code: '422', name: 'Banco Safra' },
  { code: '748', name: 'Sicredi' },
  { code: '756', name: 'Sicoob' },
];

export const BRAZILIAN_STATES: string[] = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA',
  'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN',
  'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

const STORAGE_KEY = 'cshabitat_suppliers';
const PROFILES_STORAGE_KEY = 'cshabitat_supplier_profiles_v1';

/**
 * Hydrates the local supplier cache from the VPS SQLite backend.
 */
export async function hydrateSuppliersFromServer(): Promise<void> {
  if (!shouldUseServerApi()) return;
  try {
    const data = await apiRequest<{ names: string[]; profiles: SupplierProfile[] }>('/api/suppliers');
    if (Array.isArray(data.names) && data.names.length > 0) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data.names));
    }
    if (Array.isArray(data.profiles)) {
      localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(data.profiles));
    }
    window.dispatchEvent(new CustomEvent('cshabitat_suppliers_updated', { detail: data.names }));
  } catch (err) {
    console.warn('Failed to hydrate suppliers from server:', err);
  }
}

function syncSuppliersToServer(payload: { names?: string[]; profiles?: SupplierProfile[] }): void {
  if (!shouldUseServerApi()) return;
  apiRequest('/api/suppliers', {
    method: 'PUT',
    body: JSON.stringify(payload),
  }).catch((err) => {
    console.warn('Failed to sync suppliers to server:', err);
  });
}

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
 * Persists the suppliers list to localStorage (and VPS SQLite backend) and emits an update event.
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

  syncSuppliersToServer({ names: cleanList });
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

// =========================================================================
// RICH SUPPLIER PROFILES (Brazilian Fiscal, Contact & Bank/PIX Details)
// =========================================================================

function slugifySupplierId(name: string): string {
  return `sup-${name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}`;
}

function readStoredProfiles(): SupplierProfile[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PROFILES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredProfiles(profiles: SupplierProfile[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(profiles));
  } catch (err) {
    console.error('Failed to save supplier profiles to localStorage:', err);
  }
  syncSuppliersToServer({ profiles });
}

/**
 * Returns full SupplierProfile entries for every configured supplier.
 * Ensures any supplier name in the string list or tasks has at least a base profile.
 */
export function getSupplierProfiles(existingTasks?: Task[]): SupplierProfile[] {
  const names = getSuppliers(existingTasks);
  const stored = readStoredProfiles();
  const byLowerName = new Map<string, SupplierProfile>();

  stored.forEach((p) => {
    if (p.name?.trim()) {
      byLowerName.set(p.name.trim().toLowerCase(), p);
    }
  });

  const merged: SupplierProfile[] = names.map((name) => {
    const existing = byLowerName.get(name.toLowerCase());
    if (existing) return existing;
    return {
      id: slugifySupplierId(name),
      name,
      documentType: 'CNPJ',
    };
  });

  return merged.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

export function getSupplierProfileByName(
  name: string,
  existingTasks?: Task[]
): SupplierProfile | undefined {
  const lower = name.trim().toLowerCase();
  if (!lower) return undefined;
  return getSupplierProfiles(existingTasks).find((p) => p.name.toLowerCase() === lower);
}

/**
 * Creates or updates a full SupplierProfile and syncs the name list + update event.
 */
export function saveSupplierProfile(
  profile: SupplierProfile,
  existingTasks?: Task[],
  previousName?: string
): { success: boolean; profile?: SupplierProfile; profiles: SupplierProfile[]; error?: string } {
  const trimmedName = profile.name?.trim();
  if (!trimmedName) {
    return {
      success: false,
      profiles: getSupplierProfiles(existingTasks),
      error: 'Supplier name cannot be empty',
    };
  }

  const currentNames = getSuppliers(existingTasks);
  const oldLower = previousName?.trim().toLowerCase();
  const newLower = trimmedName.toLowerCase();

  // Check duplicate name against other suppliers
  const isDuplicate = currentNames.some(
    (s) => s.toLowerCase() === newLower && s.toLowerCase() !== oldLower
  );
  if (isDuplicate) {
    return {
      success: false,
      profiles: getSupplierProfiles(existingTasks),
      error: 'Another supplier with this name already exists',
    };
  }

  const cleanProfile: SupplierProfile = {
    ...profile,
    id: profile.id || slugifySupplierId(trimmedName),
    name: trimmedName,
    updatedAt: new Date().toISOString(),
  };

  // Update stored profiles
  const stored = readStoredProfiles().filter(
    (p) =>
      p.id !== cleanProfile.id &&
      p.name.toLowerCase() !== newLower &&
      (!oldLower || p.name.toLowerCase() !== oldLower)
  );
  stored.push(cleanProfile);
  writeStoredProfiles(stored);

  // Sync flat string list and dispatch update event
  let nextNames: string[];
  if (oldLower && currentNames.some((s) => s.toLowerCase() === oldLower)) {
    nextNames = currentNames.map((s) => (s.toLowerCase() === oldLower ? trimmedName : s));
  } else if (!currentNames.some((s) => s.toLowerCase() === newLower)) {
    nextNames = [...currentNames, trimmedName];
  } else {
    nextNames = currentNames;
  }
  saveSuppliers(nextNames);

  return {
    success: true,
    profile: cleanProfile,
    profiles: getSupplierProfiles(existingTasks),
  };
}

/**
 * Deletes a supplier profile and removes it from the configured supplier list.
 */
export function deleteSupplierProfile(name: string, existingTasks?: Task[]): SupplierProfile[] {
  const lower = name.trim().toLowerCase();
  const stored = readStoredProfiles().filter((p) => p.name.toLowerCase() !== lower);
  writeStoredProfiles(stored);
  removeSupplier(name, existingTasks);
  return getSupplierProfiles(existingTasks);
}
