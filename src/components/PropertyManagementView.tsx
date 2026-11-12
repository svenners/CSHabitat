import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Users,
  Wrench,
  KeyRound,
  Calendar,
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Plus,
  Search,
  Filter,
  Phone,
  Mail,
  FileText,
  CreditCard,
  Trash2,
  Edit3,
  X,
  Home,
  ShieldCheck,
  Check,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';
import { Property } from '../types';
import {
  Tenant,
  RepairTicket,
  RentPayment,
  LandlordActivity,
  RepairPriority,
  RepairStatus,
  RepairCategory,
  TenantStatus,
  RentPaymentStatus,
  PaymentMethod,
  LandlordActivityType,
} from '../types/propertyManagement';
import { formatCurrency } from '../services/calculationService';

interface PropertyManagementViewProps {
  property: Property;
  tenants: Tenant[];
  repairs: RepairTicket[];
  payments: RentPayment[];
  activities: LandlordActivity[];
  onSaveTenant: (tenant: Tenant) => Promise<void>;
  onDeleteTenant: (tenantId: string) => Promise<void>;
  onSaveRepair: (repair: RepairTicket) => Promise<void>;
  onDeleteRepair: (repairId: string) => Promise<void>;
  onSavePayment: (payment: RentPayment) => Promise<void>;
  onDeletePayment: (paymentId: string) => Promise<void>;
  onSaveActivity: (activity: LandlordActivity) => Promise<void>;
  onDeleteActivity: (activityId: string) => Promise<void>;
  onNavigateToInvoices?: () => void;
}

export const PropertyManagementView: React.FC<PropertyManagementViewProps> = ({
  property,
  tenants,
  repairs,
  payments,
  activities,
  onSaveTenant,
  onDeleteTenant,
  onSaveRepair,
  onDeleteRepair,
  onSavePayment,
  onDeletePayment,
  onSaveActivity,
  onDeleteActivity,
  onNavigateToInvoices,
}) => {
  const { i18n } = useTranslation();
  const isPt = i18n.language.startsWith('pt');

  // Active Sub-Tab
  const [activeTab, setActiveTab] = useState<'overview' | 'tenants' | 'repairs' | 'rent' | 'activities'>('overview');

  // Search & Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [tenantStatusFilter, setTenantStatusFilter] = useState<string>('all');
  const [repairPriorityFilter, setRepairPriorityFilter] = useState<string>('all');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<string>('all');

  // Modal States
  const [isTenantModalOpen, setIsTenantModalOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);

  const [isRepairModalOpen, setIsRepairModalOpen] = useState(false);
  const [editingRepair, setEditingRepair] = useState<RepairTicket | null>(null);

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<RentPayment | null>(null);

  const [isActivityModalOpen, setIsActivityModalOpen] = useState(false);

  // Tenant Form State
  const [tenantForm, setTenantForm] = useState<Partial<Tenant>>({
    name: '',
    email: '',
    phone: '',
    nif: '',
    roomName: '',
    status: 'active',
    leaseStart: new Date().toISOString().split('T')[0],
    leaseEnd: new Date(new Date().setFullYear(new Date().getFullYear() + 1)).toISOString().split('T')[0],
    monthlyRent: 1200,
    depositAmount: 2400,
    guarantorName: '',
    guarantorPhone: '',
    notes: '',
  });

  // Repair Form State
  const [repairForm, setRepairForm] = useState<Partial<RepairTicket>>({
    title: '',
    description: '',
    category: 'plumbing',
    priority: 'medium',
    status: 'reported',
    supplierName: '',
    roomName: '',
    estimatedCost: 100,
    isLandlordResponsibility: true,
    reportedDate: new Date().toISOString().split('T')[0],
  });

  // Payment Form State
  const [paymentForm, setPaymentForm] = useState<Partial<RentPayment>>({
    tenantId: '',
    period: new Date().toISOString().slice(0, 7),
    dueDate: new Date().toISOString().split('T')[0],
    amount: 1200,
    status: 'paid',
    paymentMethod: 'bank_transfer',
    notes: '',
  });

  // Activity Form State
  const [activityForm, setActivityForm] = useState<Partial<LandlordActivity>>({
    title: '',
    titlePt: '',
    type: 'inspection',
    dueDate: new Date().toISOString().split('T')[0],
    completed: false,
    notes: '',
  });

  // Computed summary for active property
  const propertyTenants = useMemo(() => tenants.filter((t) => t.propertyId === property.id), [tenants, property.id]);
  const propertyRepairs = useMemo(() => repairs.filter((r) => r.propertyId === property.id), [repairs, property.id]);
  const propertyPayments = useMemo(() => payments.filter((p) => p.propertyId === property.id), [payments, property.id]);
  const propertyActivities = useMemo(() => activities.filter((a) => a.propertyId === property.id), [activities, property.id]);

  const activeTenants = propertyTenants.filter((t) => t.status === 'active' || t.status === 'notice');
  const totalRentRoll = activeTenants.reduce((sum, t) => sum + (t.monthlyRent || 0), 0);
  const collectedRent = propertyPayments.filter((p) => p.status === 'paid').reduce((sum, p) => sum + (p.paidAmount || p.amount || 0), 0);
  const openRepairs = propertyRepairs.filter((r) => r.status !== 'completed' && r.status !== 'cancelled');
  const emergencyRepairs = openRepairs.filter((r) => r.priority === 'emergency');
  const pendingActivities = propertyActivities.filter((a) => !a.completed);

  // Filtered lists
  const filteredTenants = useMemo(() => {
    return propertyTenants.filter((t) => {
      const matchesSearch =
        t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.nif.includes(searchQuery) ||
        (t.roomName && t.roomName.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesFilter = tenantStatusFilter === 'all' || t.status === tenantStatusFilter;
      return matchesSearch && matchesFilter;
    });
  }, [propertyTenants, searchQuery, tenantStatusFilter]);

  const filteredRepairs = useMemo(() => {
    return propertyRepairs.filter((r) => {
      const matchesSearch =
        r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (r.supplierName && r.supplierName.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesFilter = repairPriorityFilter === 'all' || r.priority === repairPriorityFilter;
      return matchesSearch && matchesFilter;
    });
  }, [propertyRepairs, searchQuery, repairPriorityFilter]);

  const filteredPayments = useMemo(() => {
    return propertyPayments.filter((p) => {
      const matchesSearch =
        p.tenantName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.receiptNumber && p.receiptNumber.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesFilter = paymentStatusFilter === 'all' || p.status === paymentStatusFilter;
      return matchesSearch && matchesFilter;
    });
  }, [propertyPayments, searchQuery, paymentStatusFilter]);

  // Handlers for Tenant
  const handleOpenAddTenant = () => {
    setEditingTenant(null);
    setTenantForm({
      name: '',
      email: '',
      phone: '',
      nif: '',
      roomName: '',
      status: 'active',
      leaseStart: new Date().toISOString().split('T')[0],
      leaseEnd: new Date(new Date().setFullYear(new Date().getFullYear() + 1)).toISOString().split('T')[0],
      monthlyRent: 1200,
      depositAmount: 2400,
      guarantorName: '',
      guarantorPhone: '',
      notes: '',
    });
    setIsTenantModalOpen(true);
  };

  const handleOpenEditTenant = (tenant: Tenant) => {
    setEditingTenant(tenant);
    setTenantForm(tenant);
    setIsTenantModalOpen(true);
  };

  const handleSaveTenantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantForm.name || !tenantForm.email) return;

    const tenantToSave: Tenant = {
      id: editingTenant ? editingTenant.id : `tenant-${Date.now()}`,
      propertyId: property.id,
      name: tenantForm.name || '',
      email: tenantForm.email || '',
      phone: tenantForm.phone || '',
      nif: tenantForm.nif || '',
      roomName: tenantForm.roomName || 'Apartamento',
      status: (tenantForm.status as TenantStatus) || 'active',
      leaseStart: tenantForm.leaseStart || new Date().toISOString().split('T')[0],
      leaseEnd: tenantForm.leaseEnd || new Date().toISOString().split('T')[0],
      monthlyRent: Number(tenantForm.monthlyRent) || 0,
      depositAmount: Number(tenantForm.depositAmount) || 0,
      depositReturned: tenantForm.depositReturned || false,
      guarantorName: tenantForm.guarantorName || '',
      guarantorPhone: tenantForm.guarantorPhone || '',
      notes: tenantForm.notes || '',
      createdAt: editingTenant ? editingTenant.createdAt : new Date().toISOString(),
    };

    await onSaveTenant(tenantToSave);
    setIsTenantModalOpen(false);
  };

  // Handlers for Repair
  const handleOpenAddRepair = () => {
    setEditingRepair(null);
    setRepairForm({
      title: '',
      description: '',
      category: 'plumbing',
      priority: 'medium',
      status: 'reported',
      supplierName: '',
      roomName: '',
      estimatedCost: 100,
      isLandlordResponsibility: true,
      reportedDate: new Date().toISOString().split('T')[0],
    });
    setIsRepairModalOpen(true);
  };

  const handleSaveRepairSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repairForm.title) return;

    const repairToSave: RepairTicket = {
      id: editingRepair ? editingRepair.id : `repair-${Date.now()}`,
      propertyId: property.id,
      title: repairForm.title || '',
      description: repairForm.description || '',
      category: (repairForm.category as RepairCategory) || 'other',
      priority: (repairForm.priority as RepairPriority) || 'medium',
      status: (repairForm.status as RepairStatus) || 'reported',
      supplierName: repairForm.supplierName || '',
      roomName: repairForm.roomName || '',
      estimatedCost: Number(repairForm.estimatedCost) || 0,
      actualCost: repairForm.actualCost ? Number(repairForm.actualCost) : undefined,
      isLandlordResponsibility: repairForm.isLandlordResponsibility ?? true,
      reportedDate: repairForm.reportedDate || new Date().toISOString().split('T')[0],
      resolvedDate: repairForm.status === 'completed' ? new Date().toISOString().split('T')[0] : undefined,
      notes: repairForm.notes || '',
      createdAt: editingRepair ? editingRepair.createdAt : new Date().toISOString(),
    };

    await onSaveRepair(repairToSave);
    setIsRepairModalOpen(false);
  };

  // Advance Repair Status quick button
  const handleAdvanceRepairStatus = async (ticket: RepairTicket) => {
    let nextStatus: RepairStatus = 'in_progress';
    if (ticket.status === 'reported') nextStatus = 'assigned';
    else if (ticket.status === 'assigned') nextStatus = 'in_progress';
    else if (ticket.status === 'in_progress') nextStatus = 'completed';

    const updated: RepairTicket = {
      ...ticket,
      status: nextStatus,
      resolvedDate: nextStatus === 'completed' ? new Date().toISOString().split('T')[0] : ticket.resolvedDate,
    };
    await onSaveRepair(updated);
  };

  // Handlers for Payment
  const handleOpenAddPayment = () => {
    setEditingPayment(null);
    setPaymentForm({
      tenantId: propertyTenants[0]?.id || '',
      period: new Date().toISOString().slice(0, 7),
      dueDate: new Date().toISOString().split('T')[0],
      amount: propertyTenants[0]?.monthlyRent || 1200,
      status: 'paid',
      paidAmount: propertyTenants[0]?.monthlyRent || 1200,
      paidDate: new Date().toISOString().split('T')[0],
      paymentMethod: 'bank_transfer',
      receiptNumber: `REC-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
      notes: '',
    });
    setIsPaymentModalOpen(true);
  };

  const handleSavePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const selectedTenant = propertyTenants.find((t) => t.id === paymentForm.tenantId) || propertyTenants[0];

    const paymentToSave: RentPayment = {
      id: editingPayment ? editingPayment.id : `rent-${Date.now()}`,
      propertyId: property.id,
      tenantId: selectedTenant ? selectedTenant.id : 'unknown',
      tenantName: selectedTenant ? selectedTenant.name : 'Inquilino',
      period: paymentForm.period || new Date().toISOString().slice(0, 7),
      dueDate: paymentForm.dueDate || new Date().toISOString().split('T')[0],
      amount: Number(paymentForm.amount) || 0,
      status: (paymentForm.status as RentPaymentStatus) || 'paid',
      paidDate: paymentForm.status === 'paid' ? paymentForm.paidDate || new Date().toISOString().split('T')[0] : undefined,
      paidAmount: paymentForm.status === 'paid' ? Number(paymentForm.paidAmount || paymentForm.amount) : undefined,
      receiptNumber: paymentForm.receiptNumber || `REC-${Date.now().toString().slice(-6)}`,
      paymentMethod: paymentForm.paymentMethod as PaymentMethod,
      notes: paymentForm.notes || '',
      createdAt: editingPayment ? editingPayment.createdAt : new Date().toISOString(),
    };

    await onSavePayment(paymentToSave);
    setIsPaymentModalOpen(false);
  };

  // Toggle Landlord Activity Completion
  const handleToggleActivity = async (activity: LandlordActivity) => {
    await onSaveActivity({
      ...activity,
      completed: !activity.completed,
    });
  };

  const handleSaveActivitySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activityForm.title) return;

    const activityToSave: LandlordActivity = {
      id: `act-${Date.now()}`,
      propertyId: property.id,
      title: activityForm.title || '',
      titlePt: activityForm.titlePt || activityForm.title || '',
      type: (activityForm.type as LandlordActivityType) || 'other',
      dueDate: activityForm.dueDate || new Date().toISOString().split('T')[0],
      completed: false,
      notes: activityForm.notes || '',
      createdAt: new Date().toISOString(),
    };

    await onSaveActivity(activityToSave);
    setIsActivityModalOpen(false);
  };

  return (
    <div className="space-y-6 pb-20">
      {/* 1. Top Section Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white shadow-xl border border-slate-700/60 p-6 sm:p-8">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-80 h-80 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-semibold uppercase tracking-wider">
              <KeyRound className="w-3.5 h-3.5" />
              <span>{isPt ? 'Gestão de Arrendamento & Imóveis' : 'Property & Tenancy Operations'}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white flex items-center gap-2">
              <span>{property.projectName}</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 flex items-center gap-2">
              <Home className="w-4 h-4 text-indigo-400 shrink-0" />
              <span>{property.projectAddress}</span>
            </p>
          </div>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full lg:w-auto">
            <div className="bg-white/10 backdrop-blur-md rounded-2xl border border-white/10 p-3 sm:p-4 text-center">
              <span className="text-2xs text-slate-300 font-semibold uppercase tracking-wider block">
                {isPt ? 'Inquilinos Ativos' : 'Active Leases'}
              </span>
              <span className="text-xl sm:text-2xl font-bold text-white font-mono mt-0.5 block">
                {activeTenants.length}
              </span>
            </div>

            <div className="bg-white/10 backdrop-blur-md rounded-2xl border border-white/10 p-3 sm:p-4 text-center">
              <span className="text-2xs text-slate-300 font-semibold uppercase tracking-wider block">
                {isPt ? 'Renda Mensal' : 'Monthly Rent'}
              </span>
              <span className="text-xl sm:text-2xl font-bold text-emerald-400 font-mono mt-0.5 block">
                {formatCurrency(totalRentRoll, property.currencySymbol)}
              </span>
            </div>

            <div className="bg-white/10 backdrop-blur-md rounded-2xl border border-white/10 p-3 sm:p-4 text-center">
              <span className="text-2xs text-slate-300 font-semibold uppercase tracking-wider block">
                {isPt ? 'Reparações Abertas' : 'Open Repairs'}
              </span>
              <span className={`text-xl sm:text-2xl font-bold font-mono mt-0.5 block ${emergencyRepairs.length > 0 ? 'text-rose-400' : 'text-amber-300'}`}>
                {openRepairs.length}
              </span>
            </div>

            <div className="bg-white/10 backdrop-blur-md rounded-2xl border border-white/10 p-3 sm:p-4 text-center">
              <span className="text-2xs text-slate-300 font-semibold uppercase tracking-wider block">
                {isPt ? 'Atividades Pendentes' : 'Pending Tasks'}
              </span>
              <span className="text-xl sm:text-2xl font-bold text-blue-300 font-mono mt-0.5 block">
                {pendingActivities.length}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Sub-Tab Navigation Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'overview'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 border border-slate-200 dark:border-slate-700'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            <span>{isPt ? 'Painel Geral' : 'Overview'}</span>
          </button>

          <button
            onClick={() => setActiveTab('tenants')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'tenants'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 border border-slate-200 dark:border-slate-700'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>{isPt ? 'Inquilinos & Contratos' : 'Tenants & Leases'}</span>
            <span className="ml-1 px-1.5 py-0.5 rounded-full text-2xs bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
              {propertyTenants.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('repairs')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'repairs'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 border border-slate-200 dark:border-slate-700'
            }`}
          >
            <Wrench className="w-4 h-4" />
            <span>{isPt ? 'Reparações & Avarias' : 'Repairs & Maintenance'}</span>
            {openRepairs.length > 0 && (
              <span className="ml-1 px-1.5 py-0.5 rounded-full text-2xs bg-rose-500 text-white font-bold">
                {openRepairs.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('rent')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'rent'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 border border-slate-200 dark:border-slate-700'
            }`}
          >
            <DollarSign className="w-4 h-4" />
            <span>{isPt ? 'Rendas & Cobranças' : 'Rent Roll'}</span>
          </button>

          <button
            onClick={() => setActiveTab('activities')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'activities'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 border border-slate-200 dark:border-slate-700'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>{isPt ? 'Agenda do Senhorio' : 'Landlord Activities'}</span>
            <span className="ml-1 px-1.5 py-0.5 rounded-full text-2xs bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
              {pendingActivities.length}
            </span>
          </button>
        </div>

        {/* Global Action Button depending on current tab */}
        <div className="flex items-center gap-2 shrink-0">
          {activeTab === 'tenants' && (
            <button
              onClick={handleOpenAddTenant}
              className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-xs transition-all flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{isPt ? 'Novo Inquilino' : 'Add Tenant'}</span>
            </button>
          )}

          {activeTab === 'repairs' && (
            <button
              onClick={handleOpenAddRepair}
              className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-xs transition-all flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{isPt ? 'Registar Avaria / Reparação' : 'Report Repair'}</span>
            </button>
          )}

          {activeTab === 'rent' && (
            <button
              onClick={handleOpenAddPayment}
              className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-xs transition-all flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{isPt ? 'Registar Pagamento de Renda' : 'Log Rent Payment'}</span>
            </button>
          )}

          {activeTab === 'activities' && (
            <button
              onClick={() => setIsActivityModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-xs transition-all flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{isPt ? 'Nova Atividade' : 'Add Activity'}</span>
            </button>
          )}
        </div>
      </div>

      {/* 3. Tab Contents */}

      {/* TAB A: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Rent Health Card */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/90 dark:border-slate-700/80 p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {isPt ? 'Recebimento de Rendas' : 'Rent Collection Health'}
                </span>
                <CreditCard className="w-4 h-4 text-emerald-600" />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
                  {formatCurrency(collectedRent, property.currencySymbol)}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isPt
                    ? `De um total contratado de ${formatCurrency(totalRentRoll, property.currencySymbol)}/mês`
                    : `Out of ${formatCurrency(totalRentRoll, property.currencySymbol)}/month committed`}
                </p>
              </div>
              <div className="w-full bg-slate-100 dark:bg-slate-700 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.min(100, totalRentRoll > 0 ? (collectedRent / totalRentRoll) * 100 : 0)}%`,
                  }}
                />
              </div>
            </div>

            {/* Emergency & Maintenance Card */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/90 dark:border-slate-700/80 p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {isPt ? 'Estado de Conservação' : 'Repairs Status'}
                </span>
                <Wrench className="w-4 h-4 text-amber-500" />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-slate-900 dark:text-white font-mono flex items-center gap-2">
                  <span>{openRepairs.length}</span>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {isPt ? 'pedidos pendentes' : 'open tickets'}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {emergencyRepairs.length > 0 ? (
                    <span className="text-rose-600 dark:text-rose-400 font-semibold">
                      ⚠️ {emergencyRepairs.length} {isPt ? 'urgência crítica' : 'critical emergency'}
                    </span>
                  ) : (
                    <span>{isPt ? 'Nenhuma emergência registada' : 'No emergency tickets active'}</span>
                  )}
                </p>
              </div>
              <button
                onClick={() => setActiveTab('repairs')}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 dark:text-blue-400 flex items-center gap-1"
              >
                <span>{isPt ? 'Ver incidentes e prestadores' : 'View open repair orders'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Compliance & Calendar Card */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/90 dark:border-slate-700/80 p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {isPt ? 'Obrigações & Vistorias' : 'Compliance & Inspections'}
                </span>
                <ShieldCheck className="w-4 h-4 text-blue-600" />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
                  {pendingActivities.length}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isPt ? 'Vistorias, apólices de seguro e prazos legais' : 'Scheduled inspections, insurance & legal milestones'}
                </p>
              </div>
              <button
                onClick={() => setActiveTab('activities')}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 dark:text-blue-400 flex items-center gap-1"
              >
                <span>{isPt ? 'Consultar agenda do senhorio' : 'Open landlord calendar'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Active Tenancies Snapshot */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/90 dark:border-slate-700/80 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-600" />
                <span>{isPt ? 'Inquilinos Atualmente Residentes' : 'Current Tenants & Leases'}</span>
              </h3>
              <button
                onClick={() => setActiveTab('tenants')}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 dark:text-blue-400"
              >
                {isPt ? 'Gerir Todos →' : 'Manage All →'}
              </button>
            </div>

            {propertyTenants.length === 0 ? (
              <p className="text-xs text-slate-500 italic py-4 text-center">
                {isPt ? 'Nenhum inquilino registado para esta propriedade.' : 'No tenants registered for this property yet.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {propertyTenants.map((t) => (
                  <div
                    key={t.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40 space-y-2.5"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">{t.name}</h4>
                        <span className="text-2xs text-slate-500 dark:text-slate-400 font-medium">
                          {t.roomName || 'Apartamento'}
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-2xs font-bold uppercase tracking-wider ${
                          t.status === 'active'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : t.status === 'notice'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {t.status === 'active' ? (isPt ? 'Ativo' : 'Active') : t.status === 'notice' ? (isPt ? 'Em Aviso' : 'Notice') : (isPt ? 'Antigo' : 'Past')}
                      </span>
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">{isPt ? 'Renda:' : 'Rent:'}</span>
                        <strong className="font-mono text-slate-900 dark:text-white">
                          {formatCurrency(t.monthlyRent, property.currencySymbol)}/mês
                        </strong>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">{isPt ? 'Vigência:' : 'Term:'}</span>
                        <span>{t.leaseStart} → {t.leaseEnd}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB B: TENANTS */}
      {activeTab === 'tenants' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Search & Filter Toolbar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-slate-800 p-3 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={isPt ? 'Pesquisar por nome, email, NIF ou divisão...' : 'Search tenants by name, email, NIF...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800 dark:text-slate-100"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={tenantStatusFilter}
                onChange={(e) => setTenantStatusFilter(e.target.value)}
                className="text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-slate-700 dark:text-slate-200 focus:outline-none"
              >
                <option value="all">{isPt ? 'Todos os Estados' : 'All Statuses'}</option>
                <option value="active">{isPt ? 'Ativos' : 'Active'}</option>
                <option value="notice">{isPt ? 'Em Aviso de Saída' : 'Notice Given'}</option>
                <option value="past">{isPt ? 'Histórico / Cessados' : 'Past Leases'}</option>
              </select>
            </div>
          </div>

          {/* Tenants Table */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/90 dark:border-slate-700/80 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
                    <th className="py-3 px-4 sm:px-6">{isPt ? 'Inquilino & Contactos' : 'Tenant & Contacts'}</th>
                    <th className="py-3 px-4">{isPt ? 'Unidade / Divisão' : 'Unit / Room'}</th>
                    <th className="py-3 px-4">{isPt ? 'Período do Contrato' : 'Lease Period'}</th>
                    <th className="py-3 px-4 text-right">{isPt ? 'Renda Mensal' : 'Monthly Rent'}</th>
                    <th className="py-3 px-4 text-right">{isPt ? 'Caução' : 'Deposit'}</th>
                    <th className="py-3 px-4 text-center">{isPt ? 'Estado' : 'Status'}</th>
                    <th className="py-3 px-4 text-right">{isPt ? 'Ações' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredTenants.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-xs text-slate-400">
                        {isPt ? 'Nenhum inquilino encontrado com os critérios selecionados.' : 'No tenants found matching criteria.'}
                      </td>
                    </tr>
                  ) : (
                    filteredTenants.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-700/40 transition-colors">
                        <td className="py-3.5 px-4 sm:px-6">
                          <div>
                            <span className="font-bold text-slate-900 dark:text-white block">{t.name}</span>
                            <div className="flex items-center gap-3 text-2xs text-slate-500 dark:text-slate-400 mt-0.5">
                              <span className="flex items-center gap-1">
                                <Mail className="w-3 h-3 text-slate-400" />
                                {t.email}
                              </span>
                              <span className="flex items-center gap-1">
                                <Phone className="w-3 h-3 text-slate-400" />
                                {t.phone}
                              </span>
                              <span>NIF: {t.nif}</span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 font-medium">
                          {t.roomName || 'Apartamento'}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400 text-xs">
                          {t.leaseStart} → {t.leaseEnd}
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold font-mono text-slate-900 dark:text-white">
                          {formatCurrency(t.monthlyRent, property.currencySymbol)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-slate-600 dark:text-slate-300 text-xs">
                          {formatCurrency(t.depositAmount, property.currencySymbol)}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-2xs font-bold uppercase tracking-wider ${
                              t.status === 'active'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : t.status === 'notice'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {t.status === 'active' ? (isPt ? 'Ativo' : 'Active') : t.status === 'notice' ? (isPt ? 'Aviso Saída' : 'Notice') : (isPt ? 'Cessado' : 'Past')}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-2">
                          <button
                            onClick={() => handleOpenEditTenant(t)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-700"
                            title={isPt ? 'Editar' : 'Edit'}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onDeleteTenant(t.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-700"
                            title={isPt ? 'Eliminar' : 'Delete'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB C: REPAIRS & MAINTENANCE */}
      {activeTab === 'repairs' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredRepairs.map((r) => (
              <div
                key={r.id}
                className={`p-5 rounded-2xl border transition-all bg-white dark:bg-slate-800 shadow-xs space-y-3 ${
                  r.priority === 'emergency'
                    ? 'border-rose-300 dark:border-rose-900/60 ring-1 ring-rose-400/20'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-2xs font-bold uppercase tracking-wider ${
                        r.priority === 'emergency'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                          : r.priority === 'high'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {r.priority}
                    </span>
                    <span className="text-2xs font-semibold text-slate-400 uppercase">
                      {r.category}
                    </span>
                  </div>

                  <span
                    className={`px-2.5 py-0.5 rounded-full text-2xs font-bold ${
                      r.status === 'completed'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : r.status === 'in_progress'
                        ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                    }`}
                  >
                    {r.status === 'completed'
                      ? (isPt ? 'Concluído' : 'Completed')
                      : r.status === 'in_progress'
                      ? (isPt ? 'Em Curso' : 'In Progress')
                      : r.status === 'assigned'
                      ? (isPt ? 'Atribuído' : 'Assigned')
                      : (isPt ? 'Reportado' : 'Reported')}
                  </span>
                </div>

                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">{r.title}</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                    {r.description}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-700/60 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  {r.supplierName && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">{isPt ? 'Prestador:' : 'Contractor:'}</span>
                      <strong className="text-slate-800 dark:text-slate-200">{r.supplierName}</strong>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">{isPt ? 'Custo Estimado:' : 'Est. Cost:'}</span>
                    <span className="font-mono">{formatCurrency(r.estimatedCost || 0, property.currencySymbol)}</span>
                  </div>
                  {r.actualCost !== undefined && (
                    <div className="flex items-center justify-between font-bold text-emerald-600 dark:text-emerald-400">
                      <span>{isPt ? 'Custo Final:' : 'Actual Cost:'}</span>
                      <span className="font-mono">{formatCurrency(r.actualCost, property.currencySymbol)}</span>
                    </div>
                  )}
                </div>

                <div className="pt-2 flex items-center justify-between gap-2">
                  {r.status !== 'completed' ? (
                    <button
                      onClick={() => handleAdvanceRepairStatus(r)}
                      className="px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 text-xs font-bold hover:bg-blue-100 transition-colors flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>
                        {r.status === 'reported'
                          ? (isPt ? 'Atribuir Técnico' : 'Assign')
                          : r.status === 'assigned'
                          ? (isPt ? 'Iniciar Reparação' : 'Start')
                          : (isPt ? 'Marcar Concluído' : 'Mark Completed')}
                      </span>
                    </button>
                  ) : (
                    <span className="text-2xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {isPt ? 'Resolvido em ' + (r.resolvedDate || '') : 'Resolved ' + (r.resolvedDate || '')}
                    </span>
                  )}

                  <button
                    onClick={() => onDeleteRepair(r.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600"
                    title={isPt ? 'Remover' : 'Delete'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB D: RENT ROLL & FINANCIALS */}
      {activeTab === 'rent' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/90 dark:border-slate-700/80 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {isPt ? 'Livro de Rendas e Cobranças' : 'Monthly Rent Roll & Payment Ledger'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isPt ? 'Registo de pagamentos, emissão de recibos e controlo de pendências' : 'Track tenant rent payments, issuing receipts and overdue tracking'}
                </p>
              </div>

              {onNavigateToInvoices && (
                <button
                  onClick={onNavigateToInvoices}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 flex items-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5 text-blue-600" />
                  <span>{isPt ? 'Abrir Módulo de Faturas Globais' : 'View Invoices Tool'}</span>
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-xs font-semibold uppercase tracking-wider">
                    <th className="py-3 px-4 sm:px-6">{isPt ? 'Inquilino' : 'Tenant'}</th>
                    <th className="py-3 px-4">{isPt ? 'Mês / Período' : 'Period'}</th>
                    <th className="py-3 px-4">{isPt ? 'Data Limite' : 'Due Date'}</th>
                    <th className="py-3 px-4 text-right">{isPt ? 'Valor da Renda' : 'Rent Amount'}</th>
                    <th className="py-3 px-4 text-center">{isPt ? 'Estado' : 'Status'}</th>
                    <th className="py-3 px-4">{isPt ? 'Recibo / Pagamento' : 'Receipt / Method'}</th>
                    <th className="py-3 px-4 text-right">{isPt ? 'Ações' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredPayments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-700/40">
                      <td className="py-3.5 px-4 sm:px-6 font-bold text-slate-900 dark:text-white">
                        {p.tenantName}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 font-mono">
                        {p.period}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400 text-xs">
                        {p.dueDate}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {formatCurrency(p.amount, property.currencySymbol)}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-2xs font-bold uppercase ${
                            p.status === 'paid'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : p.status === 'overdue'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          }`}
                        >
                          {p.status === 'paid' ? (isPt ? 'Pago' : 'Paid') : p.status === 'overdue' ? (isPt ? 'Em Atraso' : 'Overdue') : (isPt ? 'Pendente' : 'Pending')}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-400">
                        {p.receiptNumber && (
                          <span className="font-mono text-blue-600 dark:text-blue-400 block font-semibold">
                            {p.receiptNumber}
                          </span>
                        )}
                        <span className="text-2xs text-slate-400">
                          {p.paymentMethod ? p.paymentMethod.replace('_', ' ').toUpperCase() : '—'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => onDeletePayment(p.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600"
                          title={isPt ? 'Remover' : 'Delete'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB E: LANDLORD ACTIVITIES */}
      {activeTab === 'activities' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/90 dark:border-slate-700/80 p-5 shadow-xs space-y-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-600" />
              <span>{isPt ? 'Checklist e Obrigações do Senhorio' : 'Landlord Agenda & Compliance Checklist'}</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isPt
                ? 'Acompanhamento de vistorias técnicas, renovações de seguros, impostos municipais (IMI) e prazos legais.'
                : 'Track scheduled property inspections, insurance policy renewals, municipal taxes, and notice periods.'}
            </p>

            <div className="space-y-2 pt-2">
              {propertyActivities.map((act) => (
                <div
                  key={act.id}
                  className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                    act.completed
                      ? 'bg-slate-50/60 dark:bg-slate-900/30 border-slate-200 dark:border-slate-800 opacity-60'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 shadow-2xs'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => handleToggleActivity(act)}
                      className={`w-5 h-5 rounded-lg border flex items-center justify-center transition-colors ${
                        act.completed
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'border-slate-300 dark:border-slate-600 hover:border-blue-500'
                      }`}
                    >
                      {act.completed && <Check className="w-3.5 h-3.5" />}
                    </button>
                    <div>
                      <h4
                        className={`text-xs sm:text-sm font-bold ${
                          act.completed ? 'line-through text-slate-500' : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {isPt ? act.titlePt || act.title : act.title}
                      </h4>
                      {act.notes && (
                        <p className="text-2xs text-slate-500 dark:text-slate-400 mt-0.5">{act.notes}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400">
                      📅 {act.dueDate}
                    </span>
                    <button
                      onClick={() => onDeleteActivity(act.id)}
                      className="p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: ADD / EDIT TENANT */}
      {isTenantModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-600" />
                <span>{editingTenant ? (isPt ? 'Editar Inquilino' : 'Edit Tenant') : (isPt ? 'Novo Inquilino' : 'New Tenant')}</span>
              </h3>
              <button onClick={() => setIsTenantModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTenantSubmit} className="space-y-3 text-xs sm:text-sm">
              <div>
                <label className="block text-2xs font-bold uppercase text-slate-500 mb-1">{isPt ? 'Nome Completo' : 'Full Name'}</label>
                <input
                  type="text"
                  required
                  value={tenantForm.name || ''}
                  onChange={(e) => setTenantForm({ ...tenantForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-2xs font-bold uppercase text-slate-500 mb-1">{isPt ? 'Email' : 'Email'}</label>
                  <input
                    type="email"
                    required
                    value={tenantForm.email || ''}
                    onChange={(e) => setTenantForm({ ...tenantForm, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-2xs font-bold uppercase text-slate-500 mb-1">{isPt ? 'Telefone' : 'Phone'}</label>
                  <input
                    type="tel"
                    value={tenantForm.phone || ''}
                    onChange={(e) => setTenantForm({ ...tenantForm, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-2xs font-bold uppercase text-slate-500 mb-1">{isPt ? 'NIF / Nº Fiscal' : 'Tax ID (NIF)'}</label>
                  <input
                    type="text"
                    value={tenantForm.nif || ''}
                    onChange={(e) => setTenantForm({ ...tenantForm, nif: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-2xs font-bold uppercase text-slate-500 mb-1">{isPt ? 'Divisão / Quarto' : 'Room / Unit'}</label>
                  <input
                    type="text"
                    placeholder="e.g. Suíte Principal ou Apartamento"
                    value={tenantForm.roomName || ''}
                    onChange={(e) => setTenantForm({ ...tenantForm, roomName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-2xs font-bold uppercase text-slate-500 mb-1">{isPt ? 'Renda Mensal (€)' : 'Monthly Rent (€)'}</label>
                  <input
                    type="number"
                    required
                    value={tenantForm.monthlyRent || 0}
                    onChange={(e) => setTenantForm({ ...tenantForm, monthlyRent: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block text-2xs font-bold uppercase text-slate-500 mb-1">{isPt ? 'Caução (€)' : 'Deposit (€)'}</label>
                  <input
                    type="number"
                    value={tenantForm.depositAmount || 0}
                    onChange={(e) => setTenantForm({ ...tenantForm, depositAmount: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-2xs font-bold uppercase text-slate-500 mb-1">{isPt ? 'Início do Contrato' : 'Lease Start'}</label>
                  <input
                    type="date"
                    value={tenantForm.leaseStart || ''}
                    onChange={(e) => setTenantForm({ ...tenantForm, leaseStart: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-2xs font-bold uppercase text-slate-500 mb-1">{isPt ? 'Fim do Contrato' : 'Lease End'}</label>
                  <input
                    type="date"
                    value={tenantForm.leaseEnd || ''}
                    onChange={(e) => setTenantForm({ ...tenantForm, leaseEnd: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setIsTenantModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  {isPt ? 'Cancelar' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs"
                >
                  {isPt ? 'Guardar Inquilino' : 'Save Tenant'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ADD / EDIT REPAIR */}
      {isRepairModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Wrench className="w-5 h-5 text-amber-500" />
                <span>{isPt ? 'Registar Reparação / Avaria' : 'Log Repair Request'}</span>
              </h3>
              <button onClick={() => setIsRepairModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRepairSubmit} className="space-y-3 text-xs sm:text-sm">
              <div>
                <label className="block text-2xs font-bold uppercase text-slate-500 mb-1">{isPt ? 'Título do Problema' : 'Issue Title'}</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Fuga de água no autoclismo"
                  value={repairForm.title || ''}
                  onChange={(e) => setRepairForm({ ...repairForm, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-2xs font-bold uppercase text-slate-500 mb-1">{isPt ? 'Descrição Detalhada' : 'Detailed Description'}</label>
                <textarea
                  rows={2}
                  value={repairForm.description || ''}
                  onChange={(e) => setRepairForm({ ...repairForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-2xs font-bold uppercase text-slate-500 mb-1">{isPt ? 'Categoria' : 'Category'}</label>
                  <select
                    value={repairForm.category || 'plumbing'}
                    onChange={(e) => setRepairForm({ ...repairForm, category: e.target.value as RepairCategory })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none"
                  >
                    <option value="plumbing">{isPt ? 'Canalização & Águas' : 'Plumbing'}</option>
                    <option value="electrical">{isPt ? 'Eletricidade' : 'Electrical'}</option>
                    <option value="hvac">{isPt ? 'Climatização / AVAC / Caldeira' : 'HVAC / Heating'}</option>
                    <option value="appliance">{isPt ? 'Eletrodomésticos' : 'Appliances'}</option>
                    <option value="structural">{isPt ? 'Estrutural / Pintura' : 'Structural'}</option>
                    <option value="locksmith">{isPt ? 'Fechaduras & Chaves' : 'Locksmith'}</option>
                    <option value="other">{isPt ? 'Outro' : 'Other'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-2xs font-bold uppercase text-slate-500 mb-1">{isPt ? 'Prioridade' : 'Priority'}</label>
                  <select
                    value={repairForm.priority || 'medium'}
                    onChange={(e) => setRepairForm({ ...repairForm, priority: e.target.value as RepairPriority })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none"
                  >
                    <option value="emergency">{isPt ? '🚨 Emergência Imediata' : 'Emergency'}</option>
                    <option value="high">{isPt ? 'Alta' : 'High'}</option>
                    <option value="medium">{isPt ? 'Média' : 'Medium'}</option>
                    <option value="low">{isPt ? 'Baixa / Rotina' : 'Low'}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-2xs font-bold uppercase text-slate-500 mb-1">{isPt ? 'Fornecedor / Técnico' : 'Supplier / Contractor'}</label>
                  <input
                    type="text"
                    placeholder="e.g. Canalizações do Tejo"
                    value={repairForm.supplierName || ''}
                    onChange={(e) => setRepairForm({ ...repairForm, supplierName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-2xs font-bold uppercase text-slate-500 mb-1">{isPt ? 'Custo Estimado (€)' : 'Est. Cost (€)'}</label>
                  <input
                    type="number"
                    value={repairForm.estimatedCost || 0}
                    onChange={(e) => setRepairForm({ ...repairForm, estimatedCost: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setIsRepairModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  {isPt ? 'Cancelar' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs"
                >
                  {isPt ? 'Criar Pedido de Reparação' : 'Create Repair Ticket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: LOG RENT PAYMENT */}
      {isPaymentModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-emerald-600" />
                <span>{isPt ? 'Registar Pagamento de Renda' : 'Log Rent Payment'}</span>
              </h3>
              <button onClick={() => setIsPaymentModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePaymentSubmit} className="space-y-3 text-xs sm:text-sm">
              <div>
                <label className="block text-2xs font-bold uppercase text-slate-500 mb-1">{isPt ? 'Inquilino' : 'Tenant'}</label>
                <select
                  value={paymentForm.tenantId || ''}
                  onChange={(e) => {
                    const sel = propertyTenants.find((t) => t.id === e.target.value);
                    setPaymentForm({
                      ...paymentForm,
                      tenantId: e.target.value,
                      amount: sel?.monthlyRent || paymentForm.amount,
                      paidAmount: sel?.monthlyRent || paymentForm.paidAmount,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none"
                >
                  {propertyTenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({formatCurrency(t.monthlyRent, property.currencySymbol)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-2xs font-bold uppercase text-slate-500 mb-1">{isPt ? 'Período (YYYY-MM)' : 'Period (YYYY-MM)'}</label>
                  <input
                    type="month"
                    value={paymentForm.period || ''}
                    onChange={(e) => setPaymentForm({ ...paymentForm, period: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-2xs font-bold uppercase text-slate-500 mb-1">{isPt ? 'Valor (€)' : 'Amount (€)'}</label>
                  <input
                    type="number"
                    value={paymentForm.amount || 0}
                    onChange={(e) => setPaymentForm({ ...paymentForm, amount: parseFloat(e.target.value) || 0, paidAmount: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-2xs font-bold uppercase text-slate-500 mb-1">{isPt ? 'Método de Pagamento' : 'Payment Method'}</label>
                  <select
                    value={paymentForm.paymentMethod || 'bank_transfer'}
                    onChange={(e) => setPaymentForm({ ...paymentForm, paymentMethod: e.target.value as PaymentMethod })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none"
                  >
                    <option value="bank_transfer">{isPt ? 'Transferência Bancária' : 'Bank Transfer'}</option>
                    <option value="mbway">MB WAY</option>
                    <option value="cash">{isPt ? 'Numerário / Dinheiro' : 'Cash'}</option>
                    <option value="direct_debit">{isPt ? 'Débito Direto' : 'Direct Debit'}</option>
                    <option value="card">{isPt ? 'Cartão' : 'Card'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-2xs font-bold uppercase text-slate-500 mb-1">{isPt ? 'Nº de Recibo' : 'Receipt Number'}</label>
                  <input
                    type="text"
                    value={paymentForm.receiptNumber || ''}
                    onChange={(e) => setPaymentForm({ ...paymentForm, receiptNumber: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setIsPaymentModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  {isPt ? 'Cancelar' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs"
                >
                  {isPt ? 'Confirmar Recebimento' : 'Confirm Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: ADD LANDLORD ACTIVITY */}
      {isActivityModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-5 h-5 text-blue-600" />
                <span>{isPt ? 'Nova Obrigação / Vistoria' : 'New Landlord Task'}</span>
              </h3>
              <button onClick={() => setIsActivityModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveActivitySubmit} className="space-y-3 text-xs sm:text-sm">
              <div>
                <label className="block text-2xs font-bold uppercase text-slate-500 mb-1">{isPt ? 'Título da Atividade' : 'Task Title'}</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Vistoria de Gás e Caldeira"
                  value={activityForm.title || ''}
                  onChange={(e) => setActivityForm({ ...activityForm, title: e.target.value, titlePt: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-2xs font-bold uppercase text-slate-500 mb-1">{isPt ? 'Tipo de Obrigação' : 'Type'}</label>
                  <select
                    value={activityForm.type || 'inspection'}
                    onChange={(e) => setActivityForm({ ...activityForm, type: e.target.value as LandlordActivityType })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none"
                  >
                    <option value="inspection">{isPt ? 'Vistoria / Inspeção' : 'Inspection'}</option>
                    <option value="insurance_due">{isPt ? 'Renovação de Seguro' : 'Insurance Renewal'}</option>
                    <option value="tax_due">{isPt ? 'Imposto / IMI' : 'Tax / IMI'}</option>
                    <option value="contract_renewal">{isPt ? 'Renovação de Contrato' : 'Lease Renewal'}</option>
                    <option value="maintenance">{isPt ? 'Manutenção Preventiva' : 'Maintenance'}</option>
                    <option value="other">{isPt ? 'Outro' : 'Other'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-2xs font-bold uppercase text-slate-500 mb-1">{isPt ? 'Data Limite' : 'Due Date'}</label>
                  <input
                    type="date"
                    value={activityForm.dueDate || ''}
                    onChange={(e) => setActivityForm({ ...activityForm, dueDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-2xs font-bold uppercase text-slate-500 mb-1">{isPt ? 'Notas / Documentos' : 'Notes / References'}</label>
                <textarea
                  rows={2}
                  value={activityForm.notes || ''}
                  onChange={(e) => setActivityForm({ ...activityForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setIsActivityModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  {isPt ? 'Cancelar' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs"
                >
                  {isPt ? 'Adicionar à Agenda' : 'Add to Calendar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
