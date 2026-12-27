import { Category, Task, Attachment, AttachmentType, Property, AdminSettings, Room, ProjectPlan } from '../types';
import seedDataRaw from '../seed/renovationData.json';
import { apiRequest, apiUpload, shouldUseServerApi } from './apiClient';
import {
  verifyAdminPin,
  saveNewPin,
  resetPinRateLimit,
  RateLimitStatus,
  checkPinRateLimit,
} from './securityService';
import {
  MIRANTE_PROPERTY_ID,
  CIATA_PROPERTY_ID,
  isRioNewBuildProperty,
  buildRioNewBuildTasksForProperty,
  generateRioNewBuildProjectPlan,
} from '../seed/rioNewBuildTemplate';

export const isConfiguredWithRealFirebase = false;

// Local storage key constants (used for offline/unit-test fallback)
const LOCAL_STORAGE_KEY_CATEGORIES = 'cshabitat_categories_v1';
const LOCAL_STORAGE_KEY_TASKS = 'cshabitat_tasks_v2';
const LOCAL_STORAGE_KEY_PROPERTIES = 'cshabitat_properties_v2';
const LOCAL_STORAGE_KEY_ADMIN_SETTINGS = 'cshabitat_admin_settings_v1';
const LOCAL_STORAGE_KEY_PLANS = 'cshabitat_project_plans_v1';
export const LOCAL_STORAGE_KEY_DEFAULTS_LOADED = 'cshabitat_default_entries_loaded_v1';

// Default Properties
export const DEFAULT_PROPERTY_ID = 'prop-villa-bellatrix';

export const defaultRoomsVillaBellatrix: Room[] = [
  { id: 'room-master-bed', name: 'Master Bedroom', namePt: 'Quarto Principal', areaM2: 32, floor: 'First Floor' },
  { id: 'room-master-ensuite', name: 'Master En-Suite', namePt: 'Suíte Principal', areaM2: 14, floor: 'First Floor' },
  { id: 'room-bed-2', name: 'Bedroom 2', namePt: 'Quarto 2', areaM2: 20, floor: 'First Floor' },
  { id: 'room-bed-3', name: 'Bedroom 3', namePt: 'Quarto 3', areaM2: 18, floor: 'First Floor' },
  { id: 'room-kitchen', name: 'Kitchen & Island', namePt: 'Cozinha e Ilha', areaM2: 38, floor: 'Ground Floor' },
  { id: 'room-pantry', name: 'Pantry', namePt: 'Despensa', areaM2: 8, floor: 'Ground Floor' },
  { id: 'room-living', name: 'Living Room', namePt: 'Sala de Estar', areaM2: 45, floor: 'Ground Floor' },
  { id: 'room-dining', name: 'Dining Room', namePt: 'Sala de Jantar', areaM2: 26, floor: 'Ground Floor' },
  { id: 'room-powder', name: 'Powder Room', namePt: 'Lavabo Social', areaM2: 5, floor: 'Ground Floor' },
  { id: 'room-utility', name: 'Utility & Laundry', namePt: 'Lavandaria', areaM2: 12, floor: 'Ground Floor' },
  { id: 'room-office', name: 'Home Office / Library', namePt: 'Escritório / Biblioteca', areaM2: 22, floor: 'Ground Floor' },
  { id: 'room-entry', name: 'Grand Entrance Hall', namePt: 'Hall de Entrada Principal', areaM2: 18, floor: 'Ground Floor' },
];

export const initialDefaultProperties: Property[] = [
  {
    id: DEFAULT_PROPERTY_ID,
    projectName: 'The Renovation Hub - Villa Bellatrix',
    projectAddress: 'Avenida da Liberdade 142, Lisboa / 24 Chelsea Park Gardens, London',
    clientName: 'Dr. Helena & Marcus Vance',
    clientAddress: '18 Quinta da Marinha, Cascais',
    clientPhoneNumber: '+351 912 345 678 / +44 20 7946 0912',
    currency: 'EUR',
    currencySymbol: '€',
    totalSize: 350,
    sizeUnit: 'm²',
    floorplanUrl: '/floorplans/mirante_da_guanabara.png',
    floorplanName: 'Villa_Bellatrix_Main_Floorplan_RevC.png',
    rooms: defaultRoomsVillaBellatrix,
    startDate: '2026-11-01',
    createdAt: '2026-10-01T08:00:00Z',
    isDefault: true,
    notes: 'Luxury residential villa gut-renovation and interior architecture.',
  },
  {
    id: 'prop-mirante-guanabara',
    projectName: 'Mirante da Guanabara - Apto Tipo',
    projectAddress: 'Avenida Oscar Niemeyer, 2300 - Santo Cristo, Rio de Janeiro / RJ',
    clientName: 'Construtora Cury / Família Oliveira',
    clientAddress: 'Avenida Oscar Niemeyer, 2300 - Santo Cristo, Rio de Janeiro / RJ',
    clientPhoneNumber: '+55 21 3850-2000',
    currency: 'BRL',
    currencySymbol: 'R$',
    totalSize: 58,
    sizeUnit: 'm²',
    floorplanUrl: '/floorplans/mirante_da_guanabara.png',
    floorplanName: 'Mirante_da_Guanabara_Planta_Tipo.pdf',
    rooms: [
      { id: 'rio-dorm-1', name: 'Master Bedroom (Dorm. 01)', namePt: 'Dormitório 01 (Suíte)', areaM2: 12, floor: 'Pavimento Tipo' },
      { id: 'rio-dorm-2', name: 'Bedroom 2 (Dorm. 02)', namePt: 'Dormitório 02', areaM2: 10, floor: 'Pavimento Tipo' },
      { id: 'rio-banho-1', name: 'Bathroom 1 (Banho 1)', namePt: 'Banheiro 01', areaM2: 4, floor: 'Pavimento Tipo' },
      { id: 'rio-banho-2', name: 'Bathroom 2 (Banho 2)', namePt: 'Banheiro 02', areaM2: 4, floor: 'Pavimento Tipo' },
      { id: 'rio-sala', name: 'Living & Dining Room', namePt: 'Sala de Estar / Jantar', areaM2: 15, floor: 'Pavimento Tipo' },
      { id: 'rio-cozinha', name: 'Kitchen', namePt: 'Cozinha', areaM2: 8, floor: 'Pavimento Tipo' },
      { id: 'rio-as', name: 'Service Area / Laundry (A.S.)', namePt: 'Área de Serviço (A.S.)', areaM2: 3, floor: 'Pavimento Tipo' },
      { id: 'rio-varanda', name: 'Balcony (Varanda)', namePt: 'Varanda', areaM2: 5, floor: 'Pavimento Tipo' },
    ],
    startDate: '2026-11-15',
    createdAt: '2026-11-01T09:00:00Z',
    isDefault: false,
    notes: 'Apartamento Tipo (2º ao 22º Pavimento) - Coluna 09. Forro de gesso e alvenaria estrutural.',
  },
  {
    id: 'prop-ciata-residencial',
    projectName: 'Ciata Residencial',
    projectAddress: 'Avenida Cidade de Lima, 340 - Santo Cristo, Rio de Janeiro - RJ',
    clientName: 'Construtora Cury S.A.',
    clientAddress: 'Avenida Cidade de Lima, 340 - Santo Cristo, Rio de Janeiro - RJ',
    clientPhoneNumber: '+55 21 3850-2000',
    currency: 'BRL',
    currencySymbol: 'R$',
    totalSize: 38,
    sizeUnit: 'm²',
    floorplanUrl: '/floorplans/ciata_residencial.png',
    floorplanName: 'Ciata_Residencial_Planta_Tipo.pdf',
    rooms: [
      { id: 'ciata-quarto', name: 'Master Bedroom (Quarto)', namePt: 'Quarto', areaM2: 9.8, floor: 'Pavimento Tipo' },
      { id: 'ciata-banho', name: 'Bathroom (Banho)', namePt: 'Banheiro', areaM2: 3.5, floor: 'Pavimento Tipo' },
      { id: 'ciata-sala', name: 'Living & Dining Room (Sala)', namePt: 'Sala de Estar / Jantar', areaM2: 12.5, floor: 'Pavimento Tipo' },
      { id: 'ciata-cozinha', name: 'Kitchen (Cozinha)', namePt: 'Cozinha', areaM2: 7.5, floor: 'Pavimento Tipo' },
      { id: 'ciata-as', name: 'Service Area / Laundry (A.S.)', namePt: 'Área de Serviço (A.S.)', areaM2: 2.5, floor: 'Pavimento Tipo' },
      { id: 'ciata-varanda', name: 'Balcony (Varanda)', namePt: 'Varanda', areaM2: 2.2, floor: 'Pavimento Tipo' },
    ],
    startDate: '2026-12-01',
    createdAt: '2026-11-10T10:00:00Z',
    isDefault: false,
    notes: 'Apartamento Tipo (2º ao 24º Pavimento) - Colunas 01 e 03. Forro de gesso e alvenaria estrutural.',
  },
  {
    id: 'prop-porto-duplex',
    projectName: 'Ribeira Heritage Duplex',
    projectAddress: 'Rua das Flores 88, 4050-262 Porto',
    clientName: 'Sofia & Tiago Alvalade',
    clientAddress: 'Foz do Douro, Porto',
    clientPhoneNumber: '+351 934 882 110',
    currency: 'EUR',
    currencySymbol: '€',
    totalSize: 185,
    sizeUnit: 'm²',
    floorplanUrl: '/floorplans/mirante_da_guanabara.png',
    floorplanName: 'Ribeira_Duplex_Architectural_Layout.png',
    rooms: [
      { id: 'porto-r1', name: 'Open Living & Kitchen', namePt: 'Sala e Cozinha em Open Space', areaM2: 55, floor: 'Piso 1' },
      { id: 'porto-r2', name: 'Master Suite', namePt: 'Suíte Principal', areaM2: 28, floor: 'Piso 2' },
      { id: 'porto-r3', name: 'Guest Bedroom', namePt: 'Quarto de Hóspedes', areaM2: 18, floor: 'Piso 2' },
      { id: 'porto-r4', name: 'Bathroom', namePt: 'Banheiro Social', areaM2: 7, floor: 'Piso 1' },
      { id: 'porto-r5', name: 'Terrace & Viewpoint', namePt: 'Terraço Panorâmico', areaM2: 25, floor: 'Piso 2' },
    ],
    startDate: '2026-12-01',
    createdAt: '2026-10-20T10:30:00Z',
    isDefault: false,
    notes: 'Historic 19th-century duplex conservation and modern interior fittings.',
  },
];

export const defaultAdminSettings: AdminSettings = {
  adminCode: '2026',
  companyName: 'CSHabitat Luxury Living Architecture',
  defaultCurrency: 'EUR',
  defaultCurrencySymbol: '€',
  defaultVatRate: 23,
  updatedAt: new Date().toISOString(),
};

// Seed data
export const initialSeedData = seedDataRaw as {
  project: unknown;
  categories: Category[];
  tasks: Task[];
};

const villaTemplateTasks: Task[] = initialSeedData.tasks.map((t) => ({
  ...t,
  propertyId: t.propertyId || DEFAULT_PROPERTY_ID,
}));

const rioDefaultSeedTasks: Task[] = initialDefaultProperties
  .filter((p) => p.id === MIRANTE_PROPERTY_ID || p.id === CIATA_PROPERTY_ID)
  .flatMap((p) => buildRioNewBuildTasksForProperty(p));

const preparedSeedTasks: Task[] = [...villaTemplateTasks, ...rioDefaultSeedTasks];

// =========================================================================
// 1. PROPERTIES (Multi-Property Architecture)
// =========================================================================

export async function fetchProperties(): Promise<Property[]> {
  if (shouldUseServerApi()) {
    return apiRequest<Property[]>('/api/properties');
  }

  const defaultsLoaded = localStorage.getItem(LOCAL_STORAGE_KEY_DEFAULTS_LOADED) === 'true';
  const defaultPropIds = new Set(initialDefaultProperties.map((p) => p.id));
  const stored = localStorage.getItem(LOCAL_STORAGE_KEY_PROPERTIES);

  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        if (!defaultsLoaded) {
          const customOnly = parsed.filter((p: Property) => !defaultPropIds.has(p.id));
          if (customOnly.length !== parsed.length) {
            localStorage.setItem(LOCAL_STORAGE_KEY_PROPERTIES, JSON.stringify(customOnly));
          }
          return customOnly;
        }
        return parsed;
      }
    } catch {
      // ignore
    }
  }

  if (defaultsLoaded) {
    localStorage.setItem(LOCAL_STORAGE_KEY_PROPERTIES, JSON.stringify(initialDefaultProperties));
    return initialDefaultProperties;
  }

  return [];
}

export async function saveProperty(property: Property): Promise<void> {
  if (shouldUseServerApi()) {
    await apiRequest<Property>(`/api/properties/${encodeURIComponent(property.id)}`, {
      method: 'PUT',
      body: JSON.stringify(property),
    });
    return;
  }

  const properties = await fetchProperties();
  const index = properties.findIndex((p) => p.id === property.id);
  if (index >= 0) {
    properties[index] = property;
  } else {
    properties.push(property);
  }
  localStorage.setItem(LOCAL_STORAGE_KEY_PROPERTIES, JSON.stringify(properties));
}

export async function deleteProperty(propertyId: string): Promise<void> {
  if (shouldUseServerApi()) {
    await apiRequest(`/api/properties/${encodeURIComponent(propertyId)}`, {
      method: 'DELETE',
    });
    return;
  }

  const properties = await fetchProperties();
  const updatedProps = properties.filter((p) => p.id !== propertyId);
  localStorage.setItem(LOCAL_STORAGE_KEY_PROPERTIES, JSON.stringify(updatedProps));

  const allTasks = await fetchAllTasks();
  const remainingTasks = allTasks.filter((t) => t.propertyId !== propertyId);
  localStorage.setItem(LOCAL_STORAGE_KEY_TASKS, JSON.stringify(remainingTasks));
}

export async function createNewProperty(
  data: Omit<Property, 'id' | 'createdAt'>,
  cloneStandardTemplate = true
): Promise<Property> {
  if (shouldUseServerApi()) {
    return apiRequest<Property>('/api/properties', {
      method: 'POST',
      body: JSON.stringify({ property: data, cloneStandardTemplate }),
    });
  }

  const newId = `prop-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const newProperty: Property = {
    ...data,
    id: newId,
    createdAt: new Date().toISOString(),
    isDefault: false,
  };

  await saveProperty(newProperty);

  if (cloneStandardTemplate) {
    const allTasks = await fetchAllTasks();
    const clonedTasks: Task[] = isRioNewBuildProperty(newProperty)
      ? buildRioNewBuildTasksForProperty(newProperty)
      : villaTemplateTasks.map((templateTask, i) => ({
          ...templateTask,
          id: `task-${newId}-${i + 1}`,
          propertyId: newId,
          actualCost: 0,
          attachments: [],
          status: 'Not Started',
        }));

    const combined = [...allTasks, ...clonedTasks];
    localStorage.setItem(LOCAL_STORAGE_KEY_TASKS, JSON.stringify(combined));
  }

  return newProperty;
}

// =========================================================================
// 2. ADMIN & GENERAL SETTINGS (Passkey Protected)
// =========================================================================

export async function fetchAdminSettings(): Promise<AdminSettings> {
  if (shouldUseServerApi()) {
    const settings = await apiRequest<AdminSettings>('/api/settings');
    if (settings.adminCode) {
      await saveNewPin(settings.adminCode).catch(() => {});
    }
    return { ...defaultAdminSettings, ...settings };
  }

  const stored = localStorage.getItem(LOCAL_STORAGE_KEY_ADMIN_SETTINGS);
  if (stored) {
    try {
      const parsed = { ...defaultAdminSettings, ...JSON.parse(stored) };
      if (parsed.adminCode) {
        await saveNewPin(parsed.adminCode).catch(() => {});
      }
      return parsed;
    } catch {
      // ignore
    }
  }

  localStorage.setItem(LOCAL_STORAGE_KEY_ADMIN_SETTINGS, JSON.stringify(defaultAdminSettings));
  return defaultAdminSettings;
}

export async function saveAdminSettings(settings: AdminSettings): Promise<void> {
  const updated = { ...settings, updatedAt: new Date().toISOString() };

  if (settings.adminCode) {
    await saveNewPin(settings.adminCode);
  }

  if (shouldUseServerApi()) {
    await apiRequest<AdminSettings>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(updated),
    });
    return;
  }

  localStorage.setItem(LOCAL_STORAGE_KEY_ADMIN_SETTINGS, JSON.stringify(updated));
}

export async function verifyAdminCode(inputCode: string): Promise<boolean> {
  const res = await verifyAdminPin(inputCode);
  return res.success;
}

export { verifyAdminPin, checkPinRateLimit, resetPinRateLimit };
export type { RateLimitStatus };

// =========================================================================
// 3. CATEGORIES & TASKS
// =========================================================================

export async function fetchCategories(): Promise<Category[]> {
  if (shouldUseServerApi()) {
    return apiRequest<Category[]>('/api/categories');
  }

  const stored = localStorage.getItem(LOCAL_STORAGE_KEY_CATEGORIES);
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      // ignore
    }
  }

  localStorage.setItem(LOCAL_STORAGE_KEY_CATEGORIES, JSON.stringify(initialSeedData.categories));
  return initialSeedData.categories;
}

export async function fetchAllTasks(): Promise<Task[]> {
  if (shouldUseServerApi()) {
    return apiRequest<Task[]>('/api/tasks');
  }

  const defaultsLoaded = localStorage.getItem(LOCAL_STORAGE_KEY_DEFAULTS_LOADED) === 'true';
  const defaultPropIds = new Set(initialDefaultProperties.map((p) => p.id));
  const stored = localStorage.getItem(LOCAL_STORAGE_KEY_TASKS);

  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        if (!defaultsLoaded) {
          const customTasks = parsed.filter(
            (t: Task) => !defaultPropIds.has(t.propertyId || DEFAULT_PROPERTY_ID)
          );
          if (customTasks.length !== parsed.length) {
            localStorage.setItem(LOCAL_STORAGE_KEY_TASKS, JSON.stringify(customTasks));
          }
          return customTasks;
        }
        return parsed.map((t) => ({
          ...t,
          propertyId: t.propertyId || DEFAULT_PROPERTY_ID,
        }));
      }
    } catch {
      // ignore
    }
  }

  if (defaultsLoaded) {
    localStorage.setItem(LOCAL_STORAGE_KEY_TASKS, JSON.stringify(preparedSeedTasks));
    return preparedSeedTasks;
  }

  return [];
}

export async function fetchTasks(propertyId?: string): Promise<Task[]> {
  if (shouldUseServerApi()) {
    const query = propertyId ? `?propertyId=${encodeURIComponent(propertyId)}` : '';
    return apiRequest<Task[]>(`/api/tasks${query}`);
  }

  const allTasks = await fetchAllTasks();
  if (!propertyId) return allTasks;
  return allTasks.filter((t) => (t.propertyId || DEFAULT_PROPERTY_ID) === propertyId);
}

export async function saveTask(task: Task): Promise<void> {
  const taskToSave: Task = {
    ...task,
    propertyId: task.propertyId || DEFAULT_PROPERTY_ID,
  };

  if (shouldUseServerApi()) {
    await apiRequest<Task>(`/api/tasks/${encodeURIComponent(taskToSave.id)}`, {
      method: 'PUT',
      body: JSON.stringify(taskToSave),
    });
    return;
  }

  const allTasks = await fetchAllTasks();
  const index = allTasks.findIndex((t) => t.id === taskToSave.id);
  if (index >= 0) {
    allTasks[index] = taskToSave;
  } else {
    allTasks.push(taskToSave);
  }
  localStorage.setItem(LOCAL_STORAGE_KEY_TASKS, JSON.stringify(allTasks));
}

export async function removeTask(taskId: string): Promise<void> {
  if (shouldUseServerApi()) {
    await apiRequest(`/api/tasks/${encodeURIComponent(taskId)}`, {
      method: 'DELETE',
    });
    return;
  }

  const allTasks = await fetchAllTasks();
  const updated = allTasks.filter((t) => t.id !== taskId);
  localStorage.setItem(LOCAL_STORAGE_KEY_TASKS, JSON.stringify(updated));
}

export async function uploadTaskAttachment(
  taskId: string,
  file: File,
  type: AttachmentType,
  onProgress?: (progress: number) => void
): Promise<Attachment> {
  if (shouldUseServerApi()) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', type);
    return apiUpload<Attachment>(
      `/api/uploads/task-attachment/${encodeURIComponent(taskId)}`,
      formData,
      onProgress
    );
  }

  const attachmentId = `att-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const uploadedAt = new Date().toISOString();
  const sizeFormatted = formatFileSize(file.size);

  if (onProgress) {
    for (const p of [25, 50, 75, 100]) {
      onProgress(p);
      await new Promise((r) => setTimeout(r, 20));
    }
  }
  const fileUrl = await readFileAsDataURL(file);

  const newAttachment: Attachment = {
    id: attachmentId,
    name: file.name,
    type,
    url: fileUrl,
    size: sizeFormatted,
    uploadedAt,
  };

  const allTasks = await fetchAllTasks();
  const task = allTasks.find((t) => t.id === taskId);
  if (task) {
    const updatedAttachments = [...(task.attachments || []), newAttachment];
    const updatedTask = { ...task, attachments: updatedAttachments };
    await saveTask(updatedTask);
  }

  return newAttachment;
}

export async function removeTaskAttachment(taskId: string, attachmentId: string): Promise<void> {
  if (shouldUseServerApi()) {
    await apiRequest(
      `/api/uploads/task-attachment/${encodeURIComponent(taskId)}/${encodeURIComponent(attachmentId)}`,
      { method: 'DELETE' }
    );
    return;
  }

  const allTasks = await fetchAllTasks();
  const task = allTasks.find((t) => t.id === taskId);
  if (task) {
    const updatedAttachments = (task.attachments || []).filter((a) => a.id !== attachmentId);
    const updatedTask = { ...task, attachments: updatedAttachments };
    await saveTask(updatedTask);
  }
}

export async function addTaskExternalUrl(taskId: string, url: string): Promise<string[]> {
  if (shouldUseServerApi()) {
    const res = await apiRequest<{ externalUrls: string[] }>(
      `/api/tasks/${encodeURIComponent(taskId)}/external-urls`,
      {
        method: 'POST',
        body: JSON.stringify({ url }),
      }
    );
    return res.externalUrls;
  }

  const allTasks = await fetchAllTasks();
  const task = allTasks.find((t) => t.id === taskId);
  if (!task) return [];

  const trimmed = url.trim();
  if (!trimmed) return task.externalUrls || [];

  const updatedUrls = [...(task.externalUrls || [])];
  if (!updatedUrls.includes(trimmed)) {
    updatedUrls.push(trimmed);
  }

  const updatedTask = { ...task, externalUrls: updatedUrls };
  await saveTask(updatedTask);
  return updatedUrls;
}

export async function removeTaskExternalUrl(taskId: string, urlToRemove: string): Promise<string[]> {
  if (shouldUseServerApi()) {
    const res = await apiRequest<{ externalUrls: string[] }>(
      `/api/tasks/${encodeURIComponent(taskId)}/external-urls`,
      {
        method: 'DELETE',
        body: JSON.stringify({ url: urlToRemove }),
      }
    );
    return res.externalUrls;
  }

  const allTasks = await fetchAllTasks();
  const task = allTasks.find((t) => t.id === taskId);
  if (!task) return [];

  const updatedUrls = (task.externalUrls || []).filter((u) => u !== urlToRemove);
  const updatedTask = { ...task, externalUrls: updatedUrls };
  await saveTask(updatedTask);
  return updatedUrls;
}

// =========================================================================
// 4. PROJECT PLANS & FLOORPLANS
// =========================================================================

export async function uploadFloorplanFile(
  propertyId: string,
  file: File
): Promise<{ url: string; name: string }> {
  if (shouldUseServerApi()) {
    const formData = new FormData();
    formData.append('file', file);
    return apiUpload<{ url: string; name: string }>(
      `/api/uploads/floorplan/${encodeURIComponent(propertyId)}`,
      formData
    );
  }

  const fileUrl = await readFileAsDataURL(file);

  const properties = await fetchProperties();
  const prop = properties.find((p) => p.id === propertyId);
  if (prop) {
    prop.floorplanUrl = fileUrl;
    prop.floorplanName = file.name;
    await saveProperty(prop);
  }

  return { url: fileUrl, name: file.name };
}

export async function fetchProjectPlan(propertyId: string): Promise<ProjectPlan | null> {
  if (shouldUseServerApi()) {
    return apiRequest<ProjectPlan | null>(`/api/plans/${encodeURIComponent(propertyId)}`);
  }

  const stored = localStorage.getItem(`${LOCAL_STORAGE_KEY_PLANS}_${propertyId}`);
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      // ignore
    }
  }
  return null;
}

export async function saveProjectPlan(plan: ProjectPlan): Promise<void> {
  if (shouldUseServerApi()) {
    await apiRequest(`/api/plans/${encodeURIComponent(plan.propertyId)}`, {
      method: 'PUT',
      body: JSON.stringify(plan),
    });
    return;
  }
  localStorage.setItem(`${LOCAL_STORAGE_KEY_PLANS}_${plan.propertyId}`, JSON.stringify(plan));
}

export async function loadDefaultEntries(): Promise<{
  properties: Property[];
  categories: Category[];
  tasks: Task[];
}> {
  const defaultRioPlans: ProjectPlan[] = initialDefaultProperties
    .filter((p) => p.id === MIRANTE_PROPERTY_ID || p.id === CIATA_PROPERTY_ID)
    .map((p) =>
      generateRioNewBuildProjectPlan(
        p,
        preparedSeedTasks.filter((t) => t.propertyId === p.id)
      )
    );

  if (shouldUseServerApi()) {
    return apiRequest<{
      properties: Property[];
      categories: Category[];
      tasks: Task[];
    }>('/api/seed/defaults', {
      method: 'POST',
      body: JSON.stringify({
        properties: initialDefaultProperties,
        tasks: preparedSeedTasks,
        plans: defaultRioPlans,
      }),
    });
  }

  localStorage.setItem(LOCAL_STORAGE_KEY_DEFAULTS_LOADED, 'true');

  const existingStoredProps = localStorage.getItem(LOCAL_STORAGE_KEY_PROPERTIES);
  let propsToSave: Property[] = [...initialDefaultProperties];
  if (existingStoredProps) {
    try {
      const parsed = JSON.parse(existingStoredProps);
      if (Array.isArray(parsed)) {
        const customProps = parsed.filter(
          (p: Property) => !initialDefaultProperties.some((dp) => dp.id === p.id)
        );
        propsToSave = [...customProps, ...initialDefaultProperties];
      }
    } catch {
      // ignore
    }
  }

  const existingStoredTasks = localStorage.getItem(LOCAL_STORAGE_KEY_TASKS);
  let tasksToSave: Task[] = [...preparedSeedTasks];
  if (existingStoredTasks) {
    try {
      const parsed = JSON.parse(existingStoredTasks);
      if (Array.isArray(parsed)) {
        const customTasks = parsed.filter(
          (t: Task) => !preparedSeedTasks.some((st) => st.id === t.id)
        );
        tasksToSave = [...customTasks, ...preparedSeedTasks];
      }
    } catch {
      // ignore
    }
  }

  localStorage.setItem(LOCAL_STORAGE_KEY_CATEGORIES, JSON.stringify(initialSeedData.categories));
  localStorage.setItem(LOCAL_STORAGE_KEY_PROPERTIES, JSON.stringify(propsToSave));
  localStorage.setItem(LOCAL_STORAGE_KEY_TASKS, JSON.stringify(tasksToSave));
  for (const plan of defaultRioPlans) {
    localStorage.setItem(`${LOCAL_STORAGE_KEY_PLANS}_${plan.propertyId}`, JSON.stringify(plan));
  }

  return {
    properties: propsToSave,
    categories: initialSeedData.categories,
    tasks: tasksToSave,
  };
}

export async function clearAllEntries(): Promise<void> {
  if (shouldUseServerApi()) {
    await apiRequest('/api/seed/clear', { method: 'POST' });
    localStorage.removeItem('cshabitat_active_property_id');
    return;
  }

  localStorage.setItem(LOCAL_STORAGE_KEY_DEFAULTS_LOADED, 'false');
  localStorage.setItem(LOCAL_STORAGE_KEY_PROPERTIES, JSON.stringify([]));
  localStorage.setItem(LOCAL_STORAGE_KEY_TASKS, JSON.stringify([]));
  localStorage.removeItem('cshabitat_active_property_id');
}

export async function resetToSeedData(): Promise<{
  properties: Property[];
  categories: Category[];
  tasks: Task[];
}> {
  return loadDefaultEntries();
}

function readFileAsDataURL(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => {
      resolve(URL.createObjectURL(file));
    };
    reader.readAsDataURL(file);
  });
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}
