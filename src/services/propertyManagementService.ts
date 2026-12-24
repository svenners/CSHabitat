import {
  Tenant,
  RepairTicket,
  RentPayment,
  LandlordActivity,
  PropertyManagementSummary,
} from '../types/propertyManagement';
import { Property } from '../types';
import { apiRequest, shouldUseServerApi } from './apiClient';

const STORAGE_KEY_TENANTS = 'cshabitat_tenants';
const STORAGE_KEY_REPAIRS = 'cshabitat_repair_tickets';
const STORAGE_KEY_RENT = 'cshabitat_rent_payments';
const STORAGE_KEY_ACTIVITIES = 'cshabitat_landlord_activities';

export const initialSampleTenants: Tenant[] = [
  {
    id: 'tenant-1',
    propertyId: 'prop-1',
    roomName: 'Apartamento Completo',
    name: 'Ana Sofia Ribeiro',
    email: 'ana.ribeiro@exemplo.pt',
    phone: '+351 912 345 678',
    nif: '234567890',
    status: 'active',
    leaseStart: '2026-01-01',
    leaseEnd: '2027-12-31',
    monthlyRent: 1850,
    depositAmount: 3700,
    depositReturned: false,
    guarantorName: 'Manuel Ribeiro',
    guarantorPhone: '+351 919 876 543',
    emergencyContactName: 'Catarina Ribeiro',
    emergencyContactPhone: '+351 925 112 233',
    notes: 'Contrato de 2 anos com fiador. Animais de estimação não permitidos.',
    createdAt: '2026-01-01T10:00:00Z',
  },
  {
    id: 'tenant-2',
    propertyId: 'prop-1',
    roomName: 'Estúdio / Anexo',
    name: 'Liam James Smith',
    email: 'liam.smith@techuk.co.uk',
    phone: '+44 7700 900123',
    nif: '301298475',
    status: 'active',
    leaseStart: '2026-03-01',
    leaseEnd: '2027-02-28',
    monthlyRent: 950,
    depositAmount: 1900,
    depositReturned: false,
    emergencyContactName: 'Emma Smith',
    emergencyContactPhone: '+44 7700 900456',
    notes: 'Trabalhador remoto (nómada digital). Renda inclui internet fibra.',
    createdAt: '2026-03-01T14:30:00Z',
  },
  {
    id: 'tenant-3',
    propertyId: 'prop-2',
    roomName: 'Piso 1 - Suíte Principal',
    name: 'Dr. Tiago Fonseca',
    email: 't.fonseca@hospital.pt',
    phone: '+351 933 445 566',
    nif: '198765432',
    status: 'notice',
    leaseStart: '2025-06-01',
    leaseEnd: '2026-12-31',
    monthlyRent: 1400,
    depositAmount: 2800,
    depositReturned: false,
    notes: 'Aviso prévio de saída entregue para 31 de Dezembro de 2026.',
    createdAt: '2025-05-15T09:00:00Z',
  },
];

export const initialSampleRepairTickets: RepairTicket[] = [
  {
    id: 'repair-1',
    propertyId: 'prop-1',
    tenantId: 'tenant-1',
    roomName: 'Instalações Sanitárias / WC',
    title: 'Fuga de água no autoclismo encastrado',
    description: 'Válvula de descarga não veda totalmente após utilização, com perda contínua de água.',
    category: 'plumbing',
    priority: 'high',
    status: 'in_progress',
    supplierName: 'Canalizações & Águas do Tejo',
    estimatedCost: 120,
    reportedDate: '2026-11-08',
    isLandlordResponsibility: true,
    notes: 'Técnico agendado para substituir junta de vedação e boiador.',
    createdAt: '2026-11-08T08:15:00Z',
  },
  {
    id: 'repair-2',
    propertyId: 'prop-1',
    tenantId: 'tenant-2',
    roomName: 'Cozinha',
    title: 'Exaustor de encastrar com ruído excessivo',
    description: 'Motor do exaustor vibra no nível 3 de velocidade. Possível rolamento desgastado.',
    category: 'appliance',
    priority: 'medium',
    status: 'reported',
    supplierName: 'ElectroAssist Lisboa',
    estimatedCost: 85,
    reportedDate: '2026-11-10',
    isLandlordResponsibility: true,
    notes: 'A aguardar visita técnica de diagnóstico.',
    createdAt: '2026-11-10T11:45:00Z',
  },
  {
    id: 'repair-3',
    propertyId: 'prop-2',
    tenantId: 'tenant-3',
    roomName: 'Quarto 2',
    title: 'Reparação de fechadura eletrónica smart-lock',
    description: 'Substituição das baterias e reconfiguração do teclado de código PIN.',
    category: 'locksmith',
    priority: 'low',
    status: 'completed',
    supplierName: 'SmartHome Soluções',
    estimatedCost: 60,
    actualCost: 55,
    reportedDate: '2026-11-02',
    resolvedDate: '2026-11-04',
    isLandlordResponsibility: true,
    notes: 'Concluído com sucesso. Novo código atribuído ao inquilino.',
    createdAt: '2026-11-02T16:00:00Z',
  },
];

export const initialSampleRentPayments: RentPayment[] = [
  {
    id: 'rent-1',
    propertyId: 'prop-1',
    tenantId: 'tenant-1',
    tenantName: 'Ana Sofia Ribeiro',
    period: '2026-11',
    dueDate: '2026-11-08',
    amount: 1850,
    status: 'paid',
    paidDate: '2026-11-05',
    paidAmount: 1850,
    receiptNumber: 'REC-2026-11-001',
    paymentMethod: 'bank_transfer',
    notes: 'Transferência bancária confirmada.',
    createdAt: '2026-11-01T00:00:00Z',
  },
  {
    id: 'rent-2',
    propertyId: 'prop-1',
    tenantId: 'tenant-2',
    tenantName: 'Liam James Smith',
    period: '2026-11',
    dueDate: '2026-11-08',
    amount: 950,
    status: 'paid',
    paidDate: '2026-11-07',
    paidAmount: 950,
    receiptNumber: 'REC-2026-11-002',
    paymentMethod: 'mbway',
    notes: 'Recebido via MB WAY.',
    createdAt: '2026-11-01T00:00:00Z',
  },
  {
    id: 'rent-3',
    propertyId: 'prop-2',
    tenantId: 'tenant-3',
    tenantName: 'Dr. Tiago Fonseca',
    period: '2026-11',
    dueDate: '2026-11-08',
    amount: 1400,
    status: 'pending',
    notes: 'Lembrete automático enviado por email.',
    createdAt: '2026-11-01T00:00:00Z',
  },
];

export const initialSampleLandlordActivities: LandlordActivity[] = [
  {
    id: 'act-1',
    propertyId: 'prop-1',
    title: 'Annual HVAC & Boiler Safety Inspection',
    titlePt: 'Vistoria Anual de Caldeira e Climatização',
    type: 'inspection',
    dueDate: '2026-11-25',
    completed: false,
    notes: 'Inspeção de gás obrigatória e limpeza dos filtros do sistema AVAC.',
    createdAt: '2026-11-01T08:00:00Z',
  },
  {
    id: 'act-2',
    propertyId: 'prop-1',
    title: 'Multi-risk Insurance Renewal',
    titlePt: 'Renovação do Seguro Multirriscos Habitação',
    type: 'insurance_due',
    dueDate: '2026-12-15',
    completed: false,
    notes: 'Apólice Fidelidade Habitação nº 8839210-A.',
    createdAt: '2026-11-01T08:00:00Z',
  },
  {
    id: 'act-3',
    propertyId: 'prop-2',
    title: 'Prepare Move-out Inspection for Suite',
    titlePt: 'Preparar Vistoria de Saída da Suíte',
    type: 'inspection',
    dueDate: '2026-12-28',
    completed: false,
    notes: 'Checklist com comparação de fotografias de entrada e conferência de inventário.',
    createdAt: '2026-11-05T09:00:00Z',
  },
  {
    id: 'act-4',
    propertyId: 'prop-1',
    title: 'Municipal Property Tax (IMI) 3rd Installment',
    titlePt: 'Pagamento da 3ª Prestação do IMI',
    type: 'tax_due',
    dueDate: '2026-11-30',
    completed: true,
    notes: 'Pago através do Portal das Finanças com referência bancária.',
    createdAt: '2026-11-01T08:00:00Z',
  },
];

// Helper: safe local storage load
function getFromStorage<T>(key: string, defaultData: T[]): T[] {
  if (typeof window === 'undefined') return defaultData;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(defaultData));
      return defaultData;
    }
    return JSON.parse(raw);
  } catch (err) {
    console.error(`Error reading ${key} from storage:`, err);
    return defaultData;
  }
}

// Helper: safe local storage save
function saveToStorage<T>(key: string, data: T[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (err) {
    console.error(`Error writing ${key} to storage:`, err);
  }
}

// Tenants API
export async function fetchTenants(propertyId?: string): Promise<Tenant[]> {
  if (shouldUseServerApi()) {
    const query = propertyId ? `?propertyId=${encodeURIComponent(propertyId)}` : '';
    return apiRequest<Tenant[]>(`/api/tenants${query}`);
  }
  const tenants = getFromStorage<Tenant>(STORAGE_KEY_TENANTS, initialSampleTenants);
  if (propertyId) {
    return tenants.filter((t) => t.propertyId === propertyId);
  }
  return tenants;
}

export async function saveTenant(tenant: Tenant): Promise<Tenant> {
  if (shouldUseServerApi()) {
    return apiRequest<Tenant>(`/api/tenants/${encodeURIComponent(tenant.id)}`, {
      method: 'PUT',
      body: JSON.stringify(tenant),
    });
  }
  const tenants = getFromStorage<Tenant>(STORAGE_KEY_TENANTS, initialSampleTenants);
  const index = tenants.findIndex((t) => t.id === tenant.id);
  if (index >= 0) {
    tenants[index] = tenant;
  } else {
    tenants.unshift(tenant);
  }
  saveToStorage(STORAGE_KEY_TENANTS, tenants);
  return tenant;
}

export async function deleteTenant(tenantId: string): Promise<void> {
  if (shouldUseServerApi()) {
    await apiRequest(`/api/tenants/${encodeURIComponent(tenantId)}`, { method: 'DELETE' });
    return;
  }
  const tenants = getFromStorage<Tenant>(STORAGE_KEY_TENANTS, initialSampleTenants);
  const filtered = tenants.filter((t) => t.id !== tenantId);
  saveToStorage(STORAGE_KEY_TENANTS, filtered);
}

// Repair Tickets API
export async function fetchRepairTickets(propertyId?: string): Promise<RepairTicket[]> {
  if (shouldUseServerApi()) {
    const query = propertyId ? `?propertyId=${encodeURIComponent(propertyId)}` : '';
    return apiRequest<RepairTicket[]>(`/api/repairs${query}`);
  }
  const repairs = getFromStorage<RepairTicket>(STORAGE_KEY_REPAIRS, initialSampleRepairTickets);
  if (propertyId) {
    return repairs.filter((r) => r.propertyId === propertyId);
  }
  return repairs;
}

export async function saveRepairTicket(ticket: RepairTicket): Promise<RepairTicket> {
  if (shouldUseServerApi()) {
    return apiRequest<RepairTicket>(`/api/repairs/${encodeURIComponent(ticket.id)}`, {
      method: 'PUT',
      body: JSON.stringify(ticket),
    });
  }
  const repairs = getFromStorage<RepairTicket>(STORAGE_KEY_REPAIRS, initialSampleRepairTickets);
  const index = repairs.findIndex((r) => r.id === ticket.id);
  if (index >= 0) {
    repairs[index] = ticket;
  } else {
    repairs.unshift(ticket);
  }
  saveToStorage(STORAGE_KEY_REPAIRS, repairs);
  return ticket;
}

export async function deleteRepairTicket(ticketId: string): Promise<void> {
  if (shouldUseServerApi()) {
    await apiRequest(`/api/repairs/${encodeURIComponent(ticketId)}`, { method: 'DELETE' });
    return;
  }
  const repairs = getFromStorage<RepairTicket>(STORAGE_KEY_REPAIRS, initialSampleRepairTickets);
  const filtered = repairs.filter((r) => r.id !== ticketId);
  saveToStorage(STORAGE_KEY_REPAIRS, filtered);
}

// Rent Payments API
export async function fetchRentPayments(propertyId?: string): Promise<RentPayment[]> {
  if (shouldUseServerApi()) {
    const query = propertyId ? `?propertyId=${encodeURIComponent(propertyId)}` : '';
    return apiRequest<RentPayment[]>(`/api/rent-payments${query}`);
  }
  const payments = getFromStorage<RentPayment>(STORAGE_KEY_RENT, initialSampleRentPayments);
  if (propertyId) {
    return payments.filter((p) => p.propertyId === propertyId);
  }
  return payments;
}

export async function saveRentPayment(payment: RentPayment): Promise<RentPayment> {
  if (shouldUseServerApi()) {
    return apiRequest<RentPayment>(`/api/rent-payments/${encodeURIComponent(payment.id)}`, {
      method: 'PUT',
      body: JSON.stringify(payment),
    });
  }
  const payments = getFromStorage<RentPayment>(STORAGE_KEY_RENT, initialSampleRentPayments);
  const index = payments.findIndex((p) => p.id === payment.id);
  if (index >= 0) {
    payments[index] = payment;
  } else {
    payments.unshift(payment);
  }
  saveToStorage(STORAGE_KEY_RENT, payments);
  return payment;
}

export async function deleteRentPayment(paymentId: string): Promise<void> {
  if (shouldUseServerApi()) {
    await apiRequest(`/api/rent-payments/${encodeURIComponent(paymentId)}`, { method: 'DELETE' });
    return;
  }
  const payments = getFromStorage<RentPayment>(STORAGE_KEY_RENT, initialSampleRentPayments);
  const filtered = payments.filter((p) => p.id !== paymentId);
  saveToStorage(STORAGE_KEY_RENT, filtered);
}

// Landlord Activities API
export async function fetchLandlordActivities(propertyId?: string): Promise<LandlordActivity[]> {
  if (shouldUseServerApi()) {
    const query = propertyId ? `?propertyId=${encodeURIComponent(propertyId)}` : '';
    return apiRequest<LandlordActivity[]>(`/api/landlord-activities${query}`);
  }
  const activities = getFromStorage<LandlordActivity>(
    STORAGE_KEY_ACTIVITIES,
    initialSampleLandlordActivities
  );
  if (propertyId) {
    return activities.filter((a) => a.propertyId === propertyId);
  }
  return activities;
}

export async function saveLandlordActivity(activity: LandlordActivity): Promise<LandlordActivity> {
  if (shouldUseServerApi()) {
    return apiRequest<LandlordActivity>(
      `/api/landlord-activities/${encodeURIComponent(activity.id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(activity),
      }
    );
  }
  const activities = getFromStorage<LandlordActivity>(
    STORAGE_KEY_ACTIVITIES,
    initialSampleLandlordActivities
  );
  const index = activities.findIndex((a) => a.id === activity.id);
  if (index >= 0) {
    activities[index] = activity;
  } else {
    activities.unshift(activity);
  }
  saveToStorage(STORAGE_KEY_ACTIVITIES, activities);
  return activity;
}

export async function deleteLandlordActivity(activityId: string): Promise<void> {
  if (shouldUseServerApi()) {
    await apiRequest(`/api/landlord-activities/${encodeURIComponent(activityId)}`, {
      method: 'DELETE',
    });
    return;
  }
  const activities = getFromStorage<LandlordActivity>(
    STORAGE_KEY_ACTIVITIES,
    initialSampleLandlordActivities
  );
  const filtered = activities.filter((a) => a.id !== activityId);
  saveToStorage(STORAGE_KEY_ACTIVITIES, filtered);
}

// Summary Metrics Calculation
export function calculatePropertyManagementSummary(
  tenants: Tenant[],
  payments: RentPayment[],
  repairs: RepairTicket[],
  activities: LandlordActivity[]
): PropertyManagementSummary {
  const activeTenants = tenants.filter((t) => t.status === 'active' || t.status === 'notice');
  const totalUnits = Math.max(tenants.length, 1);
  const occupiedUnits = activeTenants.length;
  const occupancyRate = (occupiedUnits / totalUnits) * 100;

  const totalMonthlyRentRoll = activeTenants.reduce((sum, t) => sum + (t.monthlyRent || 0), 0);

  // Payments calculations
  const collectedRentThisMonth = payments
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + (p.paidAmount || p.amount || 0), 0);

  const pendingRentThisMonth = payments
    .filter((p) => p.status === 'pending')
    .reduce((sum, p) => sum + (p.amount || 0), 0);

  const overdueRentThisMonth = payments
    .filter((p) => p.status === 'overdue')
    .reduce((sum, p) => sum + (p.amount || 0), 0);

  // Repairs calculations
  const openRepairsCount = repairs.filter(
    (r) => r.status === 'reported' || r.status === 'assigned' || r.status === 'in_progress'
  ).length;

  const emergencyRepairsCount = repairs.filter(
    (r) =>
      (r.status === 'reported' || r.status === 'assigned' || r.status === 'in_progress') &&
      r.priority === 'emergency'
  ).length;

  // Activities calculations
  const upcomingActivitiesCount = activities.filter((a) => !a.completed).length;

  return {
    totalUnits,
    occupiedUnits,
    occupancyRate,
    totalMonthlyRentRoll,
    collectedRentThisMonth,
    pendingRentThisMonth,
    overdueRentThisMonth,
    openRepairsCount,
    emergencyRepairsCount,
    upcomingActivitiesCount,
  };
}
