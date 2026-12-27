export type AttachmentType = 'quote' | 'receipt';

export interface Attachment {
  id: string;
  name: string;
  type: AttachmentType;
  url: string;
  size?: string;
  uploadedAt: string;
}

export type FinancialDocumentType = 'invoice' | 'receipt' | 'quote';
export type FinancialDocumentStatus = 'paid' | 'pending' | 'overdue' | 'cancelled';

export interface FinancialDocument {
  id: string;
  propertyId: string;
  taskId?: string;
  type: FinancialDocumentType;
  documentNumber: string;
  supplier: string;
  amount: number;
  currency?: string;
  currencySymbol?: string;
  issueDate: string;
  dueDate?: string;
  status: FinancialDocumentStatus;
  notes?: string;
  fileUrl?: string;
  fileName?: string;
  fileSize?: string;
  createdAt: string;
}

export type TaskStatus = 'Not Started' | 'In Progress' | 'Ordered' | 'Delivered' | 'Completed';

export interface BilingualText {
  en: string;
  pt: string;
}

export interface Room {
  id: string;
  name: string;
  namePt: string;
  areaM2?: number;
  floor?: string;
}

export interface Task {
  id: string;
  propertyId?: string; // Property ID
  roomId?: string; // Assigned Room ID
  phaseId?: string; // Assigned Project Plan Phase ID
  categoryId: string;
  section: string;
  sectionPt?: string;
  taskName: BilingualText;
  scope: BilingualText;
  contractorName: string;
  estimatedBudget: number;
  actualCost: number;
  quantity?: number;
  unitPrice?: number;
  status?: TaskStatus;
  productCode?: string;
  productBrand?: string;
  finish?: string;
  drawingRef?: string;
  leadTime?: string;
  itemStatus?: string;
  externalUrls: string[];
  attachments: Attachment[];
  startDate?: string;
  targetDate?: string;
  startOffsetDays?: number; // Calendar days relative to property.startDate (0 = project start)
  durationDays?: number; // Task duration in calendar days (>= 1)
  priority?: 'low' | 'medium' | 'high' | 'critical';
  isCritical?: boolean;
  predecessorIds?: string[];
  successorIds?: string[];
}

export type CategoryGroup = 'General' | 'FF&E and Furniture' | 'Finishes';

export interface Category {
  id: string;
  name: string;
  namePt: string;
  group: CategoryGroup;
  icon: string;
  order: number;
  proposedBudget: number;
  actualCost: number;
}

export interface Property {
  id: string;
  projectName: string;
  projectAddress: string;
  clientName: string;
  clientAddress: string;
  clientPhoneNumber: string;
  currency: string;
  currencySymbol: string;
  totalSize?: number; // Total property area in m2 or sq ft
  sizeUnit?: 'm²' | 'sq ft';
  floorplanUrl?: string; // Uploaded floorplan image or PDF url
  floorplanName?: string;
  rooms?: Room[]; // Defined rooms for this property
  startDate?: string; // Estimated project start date
  createdAt?: string;
  isDefault?: boolean;
  notes?: string;
}

export type ProjectDetails = Property;

export interface ProjectPlanPhase {
  id: string;
  phaseNumber: number;
  name: string;
  namePt: string;
  description: string;
  descriptionPt: string;
  trades: string[];
  tradesPt: string[];
  startWeek: number;
  endWeek: number;
  durationWeeks: number;
  startDate: string;
  endDate: string;
  status: 'pending' | 'in_progress' | 'completed';
  milestone: string;
  milestonePt: string;
  dependencies: string[];
  taskIds: string[];
}

export interface ProjectPlan {
  id: string;
  propertyId: string;
  title: string;
  totalEstimatedWeeks: number;
  startDate: string;
  targetCompletionDate: string;
  totalSquareMeters: number;
  roomCount: number;
  phases: ProjectPlanPhase[];
}

export interface AdminSettings {
  adminCode: string; // The secret PIN / passkey to unlock Admin Mode
  companyName: string;
  defaultCurrency: string;
  defaultCurrencySymbol: string;
  defaultVatRate?: number;
  updatedAt?: string;
}

export interface CategorySummaryItem {
  id: string;
  name: string;
  namePt: string;
  budget: number;
  cost: number;
  usedPercent: number;
  remaining: number;
}

export interface AreaSummaryItem {
  name: string;
  namePt: string;
  cost: number;
}

export interface GroupSummaryItem {
  name: string;
  namePt: string;
  cost: number;
}

export interface RoomCostItem {
  room: string;
  roomPt: string;
  cost: number;
}

export interface HubSummaryMetrics {
  totalProposedBudget: number;
  totalActualCost: number;
  costDifference: number; // Proposed Budget - Actual Cost
  isUnderBudget: boolean;
  percentUsed: number; // (Total Actual / Total Budget) * 100
  biggestCostArea: {
    id: string;
    name: string;
    namePt: string;
    cost: number;
  };
  focusAreaCost: number;
  categorySummaries: CategorySummaryItem[];
  areaSummaries: AreaSummaryItem[];
  groupSummaries: GroupSummaryItem[];
  roomBreakdowns: {
    ffe: RoomCostItem[];
    furniture: RoomCostItem[];
    finishes: RoomCostItem[];
    build: RoomCostItem[];
  };
}

export interface SupplierBankDetails {
  bankCode?: string; // e.g. '341' (Itaú), '237' (Bradesco), '001' (BB), '260' (Nubank)
  bankName?: string;
  agency?: string; // Agência (e.g. '0001' or '1234-5')
  accountNumber?: string; // Conta com dígito (e.g. '12345-6')
  accountType?: 'corrente' | 'poupanca' | 'pagamento';
  pixKeyType?: 'cnpj' | 'cpf' | 'email' | 'phone' | 'random';
  pixKey?: string;
  accountHolderName?: string;
  accountHolderCpfCnpj?: string;
}

export interface SupplierProfile {
  id: string;
  name: string; // Nome Fantasia / Display Name
  razaoSocial?: string; // Razão Social (Legal Name)
  documentType?: 'CNPJ' | 'CPF';
  cpfCnpj?: string;
  inscricaoEstadual?: string; // IE (or 'Isento')
  inscricaoMunicipal?: string; // IM (for NFS-e)
  tradeCategory?: string; // Specialty / Trade
  contactName?: string;
  phone?: string; // Phone / WhatsApp
  email?: string;
  cep?: string;
  address?: string;
  city?: string;
  state?: string; // UF (RJ, SP, MG, etc.)
  bankDetails?: SupplierBankDetails;
  notes?: string;
  updatedAt?: string;
}

export * from './propertyManagement';
