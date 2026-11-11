import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  updateDoc,
  setDoc,
  deleteDoc,
  Firestore,
  writeBatch
} from 'firebase/firestore';
import {
  getStorage,
  ref,
  uploadBytesResumable,
  getDownloadURL,
  FirebaseStorage
} from 'firebase/storage';
import { Category, Task, Attachment, AttachmentType, Property, AdminSettings, Room, ProjectPlan } from '../types';
import seedDataRaw from '../seed/renovationData.json';

// Config from environment or fallback
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'demo-api-key',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'cshabitat-reno.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'cshabitat-reno',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'cshabitat-reno.appspot.com',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '1234567890',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:1234567890:web:abcdef123456',
};

// Check if valid Firebase credentials are provided
export const isConfiguredWithRealFirebase = Boolean(
  import.meta.env.VITE_FIREBASE_API_KEY &&
  import.meta.env.VITE_FIREBASE_PROJECT_ID &&
  !import.meta.env.VITE_FIREBASE_API_KEY.includes('demo')
);

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;

try {
  if (isConfiguredWithRealFirebase) {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    db = getFirestore(app);
    storage = getStorage(app);
    console.info('[Firebase] Connected to live Firebase instance');
  } else {
    console.info('[Firebase] Running in Local / Cloud-Ready Mock Mode with persistent browser storage');
  }
} catch (err) {
  console.warn('[Firebase] Initialization falling back to local store:', err);
}

// Local storage key constants
const LOCAL_STORAGE_KEY_CATEGORIES = 'cshabitat_categories_v1';
const LOCAL_STORAGE_KEY_TASKS = 'cshabitat_tasks_v2';
const LOCAL_STORAGE_KEY_PROPERTIES = 'cshabitat_properties_v2';
const LOCAL_STORAGE_KEY_ADMIN_SETTINGS = 'cshabitat_admin_settings_v1';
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
      { id: 'porto-r5', name: 'Terrace & Viewpoint', namePt: 'Terraço Panorâmico', areaM2: 25, floor: 'Piso 2' }
    ],
    startDate: '2026-12-01',
    createdAt: '2026-10-20T10:30:00Z',
    isDefault: false,
    notes: 'Historic 19th-century duplex conservation and modern interior fittings.',
  },
];

export const defaultAdminSettings: AdminSettings = {
  adminCode: '2026', // Default master access code (configurable in Admin Mode)
  companyName: 'CSHabitat Luxury Living Architecture',
  defaultCurrency: 'EUR',
  defaultCurrencySymbol: '€',
  defaultVatRate: 23,
  updatedAt: new Date().toISOString(),
};

// Seed data
export const initialSeedData = seedDataRaw as {
  project: any;
  categories: Category[];
  tasks: Task[];
};

// Ensure seed tasks have default property ID
const preparedSeedTasks: Task[] = initialSeedData.tasks.map((t) => ({
  ...t,
  propertyId: t.propertyId || DEFAULT_PROPERTY_ID,
}));

// =========================================================================
// 1. PROPERTIES (Multi-Property Architecture)
// =========================================================================

export async function fetchProperties(): Promise<Property[]> {
  if (isConfiguredWithRealFirebase && db) {
    try {
      const snap = await getDocs(collection(db, 'properties'));
      if (!snap.empty) {
        return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Property));
      }
    } catch (e) {
      console.warn('[Firebase] Firestore read properties failed, using local store:', e);
    }
  }

  const defaultsLoaded = localStorage.getItem(LOCAL_STORAGE_KEY_DEFAULTS_LOADED) === 'true';
  const defaultPropIds = new Set(initialDefaultProperties.map((p) => p.id));
  const stored = localStorage.getItem(LOCAL_STORAGE_KEY_PROPERTIES);

  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        if (!defaultsLoaded) {
          // If default entries should not be loaded, filter them out and keep only custom user properties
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

  // When starting the app, default entries should NOT be loaded
  if (defaultsLoaded) {
    localStorage.setItem(LOCAL_STORAGE_KEY_PROPERTIES, JSON.stringify(initialDefaultProperties));
    return initialDefaultProperties;
  }

  return [];
}

export async function saveProperty(property: Property): Promise<void> {
  if (isConfiguredWithRealFirebase && db) {
    try {
      await setDoc(doc(db, 'properties', property.id), property, { merge: true });
    } catch (e) {
      console.warn('[Firebase] Firestore saveProperty error:', e);
    }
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
  if (propertyId === DEFAULT_PROPERTY_ID) {
    throw new Error('Cannot delete the primary default property.');
  }

  if (isConfiguredWithRealFirebase && db) {
    try {
      await deleteDoc(doc(db, 'properties', propertyId));
    } catch (e) {
      console.warn('[Firebase] Firestore deleteProperty error:', e);
    }
  }

  // Remove property and its associated tasks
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
  const newId = `prop-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const newProperty: Property = {
    ...data,
    id: newId,
    createdAt: new Date().toISOString(),
    isDefault: false,
  };

  await saveProperty(newProperty);

  if (cloneStandardTemplate) {
    // Clone standard 146 task schedule for the new property
    const allTasks = await fetchAllTasks();
    const clonedTasks: Task[] = preparedSeedTasks.map((templateTask, i) => ({
      ...templateTask,
      id: `task-${newId}-${i + 1}`,
      propertyId: newId,
      actualCost: 0, // Fresh actuals for new property
      attachments: [], // Fresh attachments
      status: 'Not Started',
    }));

    const combined = [...allTasks, ...clonedTasks];
    localStorage.setItem(LOCAL_STORAGE_KEY_TASKS, JSON.stringify(combined));

    if (isConfiguredWithRealFirebase && db) {
      try {
        const batch = writeBatch(db);
        for (const t of clonedTasks) {
          batch.set(doc(db, 'tasks', t.id), t);
        }
        await batch.commit();
      } catch (err) {
        console.warn('[Firebase] Failed to write cloned tasks to Firestore:', err);
      }
    }
  }

  return newProperty;
}

// =========================================================================
// 2. ADMIN & GENERAL SETTINGS (Passkey Protected)
// =========================================================================

export async function fetchAdminSettings(): Promise<AdminSettings> {
  if (isConfiguredWithRealFirebase && db) {
    try {
      const snap = await getDocs(collection(db, 'settings'));
      const adminDoc = snap.docs.find((d) => d.id === 'general');
      if (adminDoc) {
        return { ...defaultAdminSettings, ...adminDoc.data() } as AdminSettings;
      }
    } catch (e) {
      console.warn('[Firebase] Firestore read admin settings failed:', e);
    }
  }

  const stored = localStorage.getItem(LOCAL_STORAGE_KEY_ADMIN_SETTINGS);
  if (stored) {
    try {
      return { ...defaultAdminSettings, ...JSON.parse(stored) };
    } catch {
      // ignore
    }
  }

  localStorage.setItem(LOCAL_STORAGE_KEY_ADMIN_SETTINGS, JSON.stringify(defaultAdminSettings));
  return defaultAdminSettings;
}

import { verifyAdminPin, saveNewPin, resetPinRateLimit, RateLimitStatus, checkPinRateLimit } from './securityService';

export async function saveAdminSettings(settings: AdminSettings): Promise<void> {
  const updated = { ...settings, updatedAt: new Date().toISOString() };

  // Also hash and persist to security storage if code changed
  if (settings.adminCode) {
    await saveNewPin(settings.adminCode);
  }

  if (isConfiguredWithRealFirebase && db) {
    try {
      await setDoc(doc(db, 'settings', 'general'), updated, { merge: true });
    } catch (e) {
      console.warn('[Firebase] Firestore saveAdminSettings error:', e);
    }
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
  if (isConfiguredWithRealFirebase && db) {
    try {
      const snap = await getDocs(collection(db, 'categories'));
      if (!snap.empty) {
        return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Category));
      }
    } catch (e) {
      console.warn('[Firebase] Firestore read categories failed, falling back to local store:', e);
    }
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

// Fetch all tasks across all properties
export async function fetchAllTasks(): Promise<Task[]> {
  if (isConfiguredWithRealFirebase && db) {
    try {
      const snap = await getDocs(collection(db, 'tasks'));
      if (!snap.empty) {
        return snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            propertyId: data.propertyId || DEFAULT_PROPERTY_ID,
            ...data,
          } as Task;
        });
      }
    } catch (e) {
      console.warn('[Firebase] Firestore read tasks failed, falling back to local store:', e);
    }
  }

  const defaultsLoaded = localStorage.getItem(LOCAL_STORAGE_KEY_DEFAULTS_LOADED) === 'true';
  const defaultPropIds = new Set(initialDefaultProperties.map((p) => p.id));
  const stored = localStorage.getItem(LOCAL_STORAGE_KEY_TASKS);

  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        if (!defaultsLoaded) {
          // If default entries should not be loaded, filter out tasks belonging to default properties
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

  // When starting the app, default entries should NOT be loaded
  if (defaultsLoaded) {
    localStorage.setItem(LOCAL_STORAGE_KEY_TASKS, JSON.stringify(preparedSeedTasks));
    return preparedSeedTasks;
  }

  return [];
}

// Fetch tasks for a specific property
export async function fetchTasks(propertyId?: string): Promise<Task[]> {
  const allTasks = await fetchAllTasks();
  if (!propertyId) return allTasks;
  return allTasks.filter((t) => (t.propertyId || DEFAULT_PROPERTY_ID) === propertyId);
}

// Save or update task
export async function saveTask(task: Task): Promise<void> {
  const taskToSave: Task = {
    ...task,
    propertyId: task.propertyId || DEFAULT_PROPERTY_ID,
  };

  if (isConfiguredWithRealFirebase && db) {
    try {
      await setDoc(doc(db, 'tasks', taskToSave.id), taskToSave, { merge: true });
    } catch (e) {
      console.warn('[Firebase] Firestore update error:', e);
    }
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

// Delete task
export async function removeTask(taskId: string): Promise<void> {
  if (isConfiguredWithRealFirebase && db) {
    try {
      await deleteDoc(doc(db, 'tasks', taskId));
    } catch (e) {
      console.warn('[Firebase] Firestore delete error:', e);
    }
  }

  const allTasks = await fetchAllTasks();
  const updated = allTasks.filter((t) => t.id !== taskId);
  localStorage.setItem(LOCAL_STORAGE_KEY_TASKS, JSON.stringify(updated));
}

// Upload file to Firebase Storage or local simulated file storage
export async function uploadTaskAttachment(
  taskId: string,
  file: File,
  type: AttachmentType,
  onProgress?: (progress: number) => void
): Promise<Attachment> {
  const attachmentId = `att-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const uploadedAt = new Date().toISOString();
  const sizeFormatted = formatFileSize(file.size);

  let fileUrl = '';

  if (isConfiguredWithRealFirebase && storage) {
    try {
      const storagePath = `tasks/${taskId}/${type}s/${attachmentId}_${file.name}`;
      const storageReference = ref(storage, storagePath);
      const uploadTask = uploadBytesResumable(storageReference, file);

      await new Promise<void>((resolve, reject) => {
        uploadTask.on(
          'state_changed',
          (snapshot) => {
            const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
            if (onProgress) onProgress(progress);
          },
          (error) => reject(error),
          () => resolve()
        );
      });

      fileUrl = await getDownloadURL(storageReference);
    } catch (err) {
      console.warn('[Firebase Storage] Upload error, falling back to local data URL:', err);
      fileUrl = await readFileAsDataURL(file);
    }
  } else {
    if (onProgress) {
      for (const p of [25, 50, 75, 100]) {
        onProgress(p);
        await new Promise((r) => setTimeout(r, 20));
      }
    }
    fileUrl = await readFileAsDataURL(file);
  }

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
  const allTasks = await fetchAllTasks();
  const task = allTasks.find((t) => t.id === taskId);
  if (task) {
    const updatedAttachments = (task.attachments || []).filter((a) => a.id !== attachmentId);
    const updatedTask = { ...task, attachments: updatedAttachments };
    await saveTask(updatedTask);
  }
}

export async function addTaskExternalUrl(taskId: string, url: string): Promise<string[]> {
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

const LOCAL_STORAGE_KEY_PLANS = 'cshabitat_project_plans_v1';

export async function uploadFloorplanFile(propertyId: string, file: File): Promise<{ url: string; name: string }> {
  let fileUrl = '';
  if (isConfiguredWithRealFirebase && storage) {
    try {
      const storagePath = `properties/${propertyId}/floorplan_${Date.now()}_${file.name}`;
      const storageReference = ref(storage, storagePath);
      const uploadTask = uploadBytesResumable(storageReference, file);

      await new Promise<void>((resolve, reject) => {
        uploadTask.on(
          'state_changed',
          null,
          (error) => reject(error),
          () => resolve()
        );
      });
      fileUrl = await getDownloadURL(storageReference);
    } catch (e) {
      console.warn('[Firebase] Storage floorplan upload failed, using local data URL:', e);
      fileUrl = await readFileAsDataURL(file);
    }
  } else {
    fileUrl = await readFileAsDataURL(file);
  }

  // Update property with new floorplan
  const properties = await fetchProperties();
  const prop = properties.find((p) => p.id === propertyId);
  if (prop) {
    prop.floorplanUrl = fileUrl;
    prop.floorplanName = file.name;
    await saveProperty(prop);
  }

  return { url: fileUrl, name: file.name };
}

export async function fetchProjectPlan(propertyId: string): Promise<any | null> {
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

export async function saveProjectPlan(plan: any): Promise<void> {
  if (isConfiguredWithRealFirebase && db) {
    try {
      await setDoc(doc(db, 'plans', plan.propertyId), plan, { merge: true });
    } catch (e) {
      console.warn('[Firebase] Firestore plan save failed:', e);
    }
  }
  localStorage.setItem(`${LOCAL_STORAGE_KEY_PLANS}_${plan.propertyId}`, JSON.stringify(plan));
}

// Load default sample entries (Villa Bellatrix, Mirante, Ciata, Porto + standard trade schedules)
export async function loadDefaultEntries(): Promise<{
  properties: Property[];
  categories: Category[];
  tasks: Task[];
}> {
  localStorage.setItem(LOCAL_STORAGE_KEY_DEFAULTS_LOADED, 'true');

  // Merge default properties with any existing user custom properties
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

  // Merge default tasks with any existing user custom tasks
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

  if (isConfiguredWithRealFirebase && db) {
    try {
      const batch = writeBatch(db);
      for (const cat of initialSeedData.categories) {
        batch.set(doc(db, 'categories', cat.id), cat);
      }
      for (const prop of initialDefaultProperties) {
        batch.set(doc(db, 'properties', prop.id), prop);
      }
      for (const task of preparedSeedTasks) {
        batch.set(doc(db, 'tasks', task.id), task);
      }
      await batch.commit();
      console.info('[Firebase] Default entries committed to Firestore');
    } catch (e) {
      console.warn('[Firebase] Firestore batch load defaults failed:', e);
    }
  }

  return {
    properties: propsToSave,
    categories: initialSeedData.categories,
    tasks: tasksToSave,
  };
}

// Clear all entries to start fresh with a clean slate
export async function clearAllEntries(): Promise<void> {
  localStorage.setItem(LOCAL_STORAGE_KEY_DEFAULTS_LOADED, 'false');
  localStorage.setItem(LOCAL_STORAGE_KEY_PROPERTIES, JSON.stringify([]));
  localStorage.setItem(LOCAL_STORAGE_KEY_TASKS, JSON.stringify([]));
  localStorage.removeItem('cshabitat_active_property_id');
}

// Reset everything to base seed data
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
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}
