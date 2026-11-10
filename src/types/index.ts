export type AttachmentType = 'quote' | 'receipt';

export interface Attachment {
  id: string;
  name: string;
  type: AttachmentType;
  url: string;
  size?: string;
  uploadedAt: string;
}

export type TaskStatus = 'Not Started' | 'In Progress' | 'Ordered' | 'Delivered' | 'Completed';

export interface BilingualText {
  en: string;
  pt: string;
}

export interface Task {
  id: string;
  propertyId?: string; // Property / Project ID to which this task belongs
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
  createdAt?: string;
  isDefault?: boolean;
  notes?: string;
}

export type ProjectDetails = Property;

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
