export type TenantStatus = 'active' | 'notice' | 'past' | 'applicant';

export interface Tenant {
  id: string;
  propertyId: string;
  roomName?: string;
  name: string;
  email: string;
  phone: string;
  nif: string;
  status: TenantStatus;
  leaseStart: string;
  leaseEnd: string;
  monthlyRent: number;
  depositAmount: number;
  depositReturned?: boolean;
  guarantorName?: string;
  guarantorPhone?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  notes?: string;
  createdAt: string;
}

export type RepairCategory =
  | 'plumbing'
  | 'electrical'
  | 'hvac'
  | 'appliance'
  | 'structural'
  | 'locksmith'
  | 'other';

export type RepairPriority = 'emergency' | 'high' | 'medium' | 'low';

export type RepairStatus = 'reported' | 'assigned' | 'in_progress' | 'completed' | 'cancelled';

export interface RepairTicket {
  id: string;
  propertyId: string;
  tenantId?: string;
  roomName?: string;
  title: string;
  description: string;
  category: RepairCategory;
  priority: RepairPriority;
  status: RepairStatus;
  supplierId?: string;
  supplierName?: string;
  estimatedCost?: number;
  actualCost?: number;
  reportedDate: string;
  resolvedDate?: string;
  isLandlordResponsibility: boolean;
  notes?: string;
  createdAt: string;
}

export type RentPaymentStatus = 'paid' | 'pending' | 'overdue' | 'partial';
export type PaymentMethod = 'bank_transfer' | 'mbway' | 'cash' | 'direct_debit' | 'card';

export interface RentPayment {
  id: string;
  propertyId: string;
  tenantId: string;
  tenantName: string;
  period: string; // e.g. '2026-11'
  dueDate: string;
  amount: number;
  status: RentPaymentStatus;
  paidDate?: string;
  paidAmount?: number;
  receiptNumber?: string;
  paymentMethod?: PaymentMethod;
  notes?: string;
  createdAt: string;
}

export type LandlordActivityType =
  | 'inspection'
  | 'contract_renewal'
  | 'tax_due'
  | 'maintenance'
  | 'insurance_due'
  | 'other';

export interface LandlordActivity {
  id: string;
  propertyId: string;
  title: string;
  titlePt: string;
  type: LandlordActivityType;
  dueDate: string;
  completed: boolean;
  notes?: string;
  createdAt: string;
}

export interface PropertyManagementSummary {
  totalUnits: number;
  occupiedUnits: number;
  occupancyRate: number;
  totalMonthlyRentRoll: number;
  collectedRentThisMonth: number;
  pendingRentThisMonth: number;
  overdueRentThisMonth: number;
  openRepairsCount: number;
  emergencyRepairsCount: number;
  upcomingActivitiesCount: number;
}
