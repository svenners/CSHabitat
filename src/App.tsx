import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Header } from './components/Header';
import { DashboardView } from './components/DashboardView';
import { ScheduleView } from './components/ScheduleView';
import { AttachmentsDrawer } from './components/AttachmentsDrawer';
import { TaskModal } from './components/TaskModal';
import {
  Category,
  Task,
  Property,
  AdminSettings,
  FinancialDocument,
  Tenant,
  RepairTicket,
  RentPayment,
  LandlordActivity,
} from './types';
import {
  fetchCategories,
  fetchTasks,
  saveTask,
  removeTask,
  resetToSeedData,
  loadDefaultEntries,
  clearAllEntries,
  initialSeedData,
  fetchProperties,
  initialDefaultProperties,
  DEFAULT_PROPERTY_ID,
  fetchAdminSettings,
  defaultAdminSettings,
} from './services/firebase';
import {
  fetchFinancialDocuments,
  saveFinancialDocument,
  deleteFinancialDocument,
} from './services/invoiceService';
import {
  fetchTenants,
  saveTenant,
  deleteTenant,
  fetchRepairTickets,
  saveRepairTicket,
  deleteRepairTicket,
  fetchRentPayments,
  saveRentPayment,
  deleteRentPayment,
  fetchLandlordActivities,
  saveLandlordActivity,
  deleteLandlordActivity,
} from './services/propertyManagementService';
import { calculateHubMetrics } from './services/calculationService';
import { generateDefaultProjectPlan, shiftPlanStartDate } from './services/projectPlanService';
import {
  syncTaskRelativeDates,
  cascadeTaskDateChange,
  recomputeTasksForProjectStartDate,
} from './services/scheduleService';
import { saveProperty, fetchProjectPlan, saveProjectPlan } from './services/firebase';
import { hydrateSuppliersFromServer } from './services/supplierService';
import { apiRequest, shouldUseServerApi } from './services/apiClient';
import { AuthPage } from './components/AuthPage';
import { Building2, Plus, RotateCcw } from 'lucide-react';

// Lazy loaded components for code splitting & bundle performance
const AdminModal = React.lazy(() =>
  import('./components/AdminModal').then((m) => ({ default: m.AdminModal }))
);
const ProjectPlanView = React.lazy(() =>
  import('./components/ProjectPlanView').then((m) => ({ default: m.ProjectPlanView }))
);
const InvoicesView = React.lazy(() =>
  import('./components/InvoicesView').then((m) => ({ default: m.InvoicesView }))
);
const PropertyManagementView = React.lazy(() =>
  import('./components/PropertyManagementView').then((m) => ({ default: m.PropertyManagementView }))
);

export function App() {
  const { t, i18n } = useTranslation();
  const isPt = i18n.language.startsWith('pt');

  const [currentView, setCurrentView] = useState<'dashboard' | 'schedules' | 'plan' | 'invoices' | 'rentals'>('dashboard');
  const [financialDocuments, setFinancialDocuments] = useState<FinancialDocument[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [repairs, setRepairs] = useState<RepairTicket[]>([]);
  const [payments, setPayments] = useState<RentPayment[]>([]);
  const [activities, setActivities] = useState<LandlordActivity[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('build');
  const [selectedFocusCategory, setSelectedFocusCategory] = useState<string>('build');

  // Dark Mode State
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('cshabitat_theme');
    if (saved) return saved === 'dark';
    return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('cshabitat_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('cshabitat_theme', 'light');
    }
  }, [isDarkMode]);

  // Multi-Property State (Default entries are NOT loaded on startup)
  const [properties, setProperties] = useState<Property[]>([]);
  const [activePropertyId, setActivePropertyId] = useState<string>(() => {
    return localStorage.getItem('cshabitat_active_property_id') || '';
  });

  // Admin Mode & Settings State
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [adminSettings, setAdminSettings] = useState<AdminSettings>(defaultAdminSettings);

  // Inactivity auto-lock timer for Admin Mode (15 minutes)
  useEffect(() => {
    if (!isAdminUnlocked) return;

    let timeoutId: any;
    const resetTimer = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        setIsAdminUnlocked(false);
        setNotification(
          isPt
            ? 'Modo de Administração bloqueado por inatividade.'
            : 'Admin Mode locked due to inactivity.'
        );
        setTimeout(() => setNotification(null), 4000);
      }, 15 * 60 * 1000); // 15 mins
    };

    resetTimer();
    const events = ['mousemove', 'keydown', 'touchstart', 'click'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer));

    return () => {
      clearTimeout(timeoutId);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [isAdminUnlocked, isPt]);

  const [categories, setCategories] = useState<Category[]>(initialSeedData.categories);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isResetting, setIsResetting] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  // Drawer & Modal State
  const [drawerTask, setDrawerTask] = useState<Task | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const [modalTask, setModalTask] = useState<Task | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [taskModalMode, setTaskModalMode] = useState<'display' | 'edit'>('display');

  // Auth State (supports Caddy forward_auth SSO and local session auth)
  interface AuthStatus {
    needsSetup: boolean;
    authenticated: boolean;
    user: { id: number; email: string; name: string; role: string } | null;
    proxyAuth?: boolean;
  }
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(() =>
    shouldUseServerApi()
      ? null
      : { needsSetup: false, authenticated: true, user: { id: 0, email: 'local', name: 'Local', role: 'admin' } }
  );

  const checkAuth = async () => {
    if (!shouldUseServerApi()) return;
    try {
      const s = await apiRequest<AuthStatus>('/api/auth/status');
      setAuthStatus(s);
    } catch {
      setAuthStatus({ needsSetup: false, authenticated: false, user: null });
    }
  };

  useEffect(() => {
    checkAuth();
    const params = new URLSearchParams(window.location.search);
    const driveState = params.get('drive');
    if (driveState) {
      if (driveState === 'connected') {
        setNotification(
          isPt
            ? 'Google Drive ligado com sucesso!'
            : 'Google Drive connected successfully!'
        );
      } else if (driveState === 'cancelled') {
        setNotification(
          isPt ? 'Ligação ao Google Drive cancelada.' : 'Google Drive connection cancelled.'
        );
      } else if (driveState === 'error') {
        setNotification(
          isPt
            ? 'Erro ao ligar o Google Drive. Tente novamente.'
            : 'Google Drive connection failed. Please try again.'
        );
      }
      setTimeout(() => setNotification(null), 5000);
      params.delete('drive');
      const nextUrl = params.toString()
        ? `${window.location.pathname}?${params.toString()}`
        : window.location.pathname;
      window.history.replaceState({}, '', nextUrl);
    }
  }, []);

  const handleLogout = async () => {
    const res = await apiRequest<{ success?: boolean; redirectTo?: string }>('/api/auth/logout', {
      method: 'POST',
    }).catch(() => null);
    if (res?.redirectTo) {
      window.location.href = res.redirectTo;
      return;
    }
    checkAuth();
  };

  // Load properties, admin settings, and categories once authenticated
  useEffect(() => {
    if (!authStatus?.authenticated) return;
    async function initApp() {
      setIsLoading(true);
      try {
        await hydrateSuppliersFromServer();
        const [
          loadedProps,
          loadedSettings,
          loadedCats,
          loadedDocs,
          loadedTenants,
          loadedRepairs,
          loadedPayments,
          loadedActivities,
        ] = await Promise.all([
          fetchProperties(),
          fetchAdminSettings(),
          fetchCategories(),
          fetchFinancialDocuments(),
          fetchTenants(),
          fetchRepairTickets(),
          fetchRentPayments(),
          fetchLandlordActivities(),
        ]);

        setProperties(loadedProps);
        setAdminSettings(loadedSettings);
        setCategories(loadedCats);
        setFinancialDocuments(loadedDocs);
        setTenants(loadedTenants);
        setRepairs(loadedRepairs);
        setPayments(loadedPayments);
        setActivities(loadedActivities);

        // If properties exist, ensure active property is set and load its tasks
        if (loadedProps.length > 0) {
          const exists = loadedProps.some((p) => p.id === activePropertyId);
          const resolvedId = exists ? activePropertyId : loadedProps[0].id;
          setActivePropertyId(resolvedId);
          localStorage.setItem('cshabitat_active_property_id', resolvedId);

          const loadedTasks = await fetchTasks(resolvedId);
          setTasks(loadedTasks);
        } else {
          setActivePropertyId('');
          setTasks([]);
        }
      } catch (err) {
        console.error('Failed to load initial data:', err);
      } finally {
        setIsLoading(false);
      }
    }
    initApp();
  }, [authStatus?.authenticated]);

  // When active property changes, load its tasks and persist choice
  const handleSelectProperty = async (propertyId: string) => {
    setActivePropertyId(propertyId);
    localStorage.setItem('cshabitat_active_property_id', propertyId);
    try {
      const propertyTasks = await fetchTasks(propertyId);
      setTasks(propertyTasks);
      const prop = properties.find((p) => p.id === propertyId);
      if (prop) {
        setNotification(`Switched to: ${prop.projectName}`);
        setTimeout(() => setNotification(null), 3000);
      }
    } catch (err) {
      console.error('Error loading tasks for property:', err);
    }
  };

  // Active property object (null if no properties exist)
  const activeProperty = useMemo(() => {
    if (properties.length === 0) return null;
    return properties.find((p) => p.id === activePropertyId) || properties[0] || null;
  }, [properties, activePropertyId]);

  // Reactive calculation service scoped to active property's tasks
  const hubMetrics = useMemo(() => {
    return calculateHubMetrics(categories, tasks, selectedFocusCategory);
  }, [categories, tasks, selectedFocusCategory]);

  // Project Plan phases for linking between Project Management, Project Plan, and Trade Schedules
  const activeProjectPhases = useMemo(() => {
    if (!activeProperty) return [];
    return generateDefaultProjectPlan(activeProperty, tasks).phases;
  }, [activeProperty, tasks]);

  // Navigate directly to a trade schedule
  const handleNavigateToCategory = (categoryId: string) => {
    setSelectedCategoryId(categoryId);
    setCurrentView('schedules');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Open attachments drawer
  const handleOpenAttachments = (task: Task) => {
    setDrawerTask(task);
    setIsDrawerOpen(true);
  };

  // Handle task updated from attachments drawer or inline
  const handleTaskUpdated = async (updatedTask: Task) => {
    const taskWithProp = { ...updatedTask, propertyId: activePropertyId };
    setTasks((prev) => prev.map((t) => (t.id === taskWithProp.id ? taskWithProp : t)));
    if (drawerTask?.id === taskWithProp.id) {
      setDrawerTask(taskWithProp);
    }
    await saveTask(taskWithProp);
  };

  // Add / Edit Task Modal handlers
  const handleOpenAddTask = () => {
    setModalTask(null);
    setTaskModalMode('edit');
    setIsModalOpen(true);
  };

  const handleOpenEditTask = (task: Task, mode: 'display' | 'edit' = 'display') => {
    setModalTask(task);
    setTaskModalMode(mode);
    setIsModalOpen(true);
  };

  const handleSaveTask = async (taskData: Task) => {
    const projectStart = activeProperty?.startDate;
    const syncedTask = syncTaskRelativeDates(
      {
        ...taskData,
        propertyId: activePropertyId,
        predecessorIds: Array.from(new Set((taskData.predecessorIds || []).filter((id) => id !== taskData.id))),
        successorIds: Array.from(new Set((taskData.successorIds || []).filter((id) => id !== taskData.id))),
      },
      projectStart,
      { preferRelative: false }
    );

    const predSet = new Set(syncedTask.predecessorIds);
    const succSet = new Set(syncedTask.successorIds);
    const siblingUpdates: Task[] = [];

    const tasksWithLinks = (() => {
      const exists = tasks.some((t) => t.id === syncedTask.id);
      const baseList = exists
        ? tasks.map((t) => (t.id === syncedTask.id ? syncedTask : t))
        : [syncedTask, ...tasks];

      return baseList.map((other) => {
        if (other.id === syncedTask.id) return other;

        const prevSuccs = other.successorIds || [];
        const prevPreds = other.predecessorIds || [];
        const shouldHaveSucc = predSet.has(other.id);
        const shouldHavePred = succSet.has(other.id);

        const hasSucc = prevSuccs.includes(syncedTask.id);
        const hasPred = prevPreds.includes(syncedTask.id);

        if (shouldHaveSucc === hasSucc && shouldHavePred === hasPred) {
          return other;
        }

        const nextSuccs = shouldHaveSucc
          ? Array.from(new Set([...prevSuccs, syncedTask.id]))
          : prevSuccs.filter((id) => id !== syncedTask.id);
        const nextPreds = shouldHavePred
          ? Array.from(new Set([...prevPreds, syncedTask.id]))
          : prevPreds.filter((id) => id !== syncedTask.id);

        const updatedOther: Task = {
          ...other,
          successorIds: nextSuccs.length > 0 ? nextSuccs : undefined,
          predecessorIds: nextPreds.length > 0 ? nextPreds : undefined,
        };
        siblingUpdates.push(updatedOther);
        return updatedOther;
      });
    })();

    // Cascade date changes to all downstream dependent tasks
    const { tasks: nextTasks, cascadedTasks } = cascadeTaskDateChange(
      tasks,
      tasksWithLinks,
      syncedTask.id,
      projectStart
    );

    setTasks(nextTasks);

    // Deduplicate all tasks to persist (edited task + link siblings + cascaded downstream tasks)
    const toPersistMap = new Map<string, Task>();
    toPersistMap.set(syncedTask.id, syncedTask);
    for (const s of siblingUpdates) toPersistMap.set(s.id, s);
    for (const c of cascadedTasks) toPersistMap.set(c.id, c);

    await Promise.all(Array.from(toPersistMap.values()).map((tItem) => saveTask(tItem)));
    setNotification(
      cascadedTasks.length > 0
        ? isPt
          ? `Guardado (+${cascadedTasks.length} tarefas subsequentes ajustadas)`
          : `Saved (+${cascadedTasks.length} downstream tasks adjusted)`
        : t('save')
    );
    setTimeout(() => setNotification(null), 3500);
  };

  // Update project start date and recompute all relative task dates
  const handleProjectStartDateChange = async (newStartDate: string) => {
    if (!activeProperty || !newStartDate || activeProperty.startDate === newStartDate) return;
    const prevStartDate = activeProperty.startDate;
    const updatedProp: Property = { ...activeProperty, startDate: newStartDate };

    setProperties((prev) => prev.map((p) => (p.id === updatedProp.id ? updatedProp : p)));
    await saveProperty(updatedProp);

    const { tasks: nextTasks, updatedTasks } = recomputeTasksForProjectStartDate(
      tasks,
      newStartDate,
      prevStartDate
    );
    setTasks(nextTasks);
    if (updatedTasks.length > 0) {
      await Promise.all(updatedTasks.map((tItem) => saveTask(tItem)));
    }
    setNotification(
      isPt
        ? `Início atualizado (${updatedTasks.length} tarefas recalculadas)`
        : `Project start updated (${updatedTasks.length} tasks recalculated)`
    );
    setTimeout(() => setNotification(null), 3500);
  };

  // Detect property startDate changes made in AdminModal and recompute task & plan dates
  const handlePropertiesUpdated = async (updatedProperties: Property[]) => {
    const prevActive = properties.find((p) => p.id === activePropertyId);
    const nextActive = updatedProperties.find((p) => p.id === activePropertyId);
    setProperties(updatedProperties);

    if (
      prevActive &&
      nextActive &&
      nextActive.startDate &&
      prevActive.startDate !== nextActive.startDate
    ) {
      const { tasks: nextTasks, updatedTasks } = recomputeTasksForProjectStartDate(
        tasks,
        nextActive.startDate,
        prevActive.startDate
      );
      setTasks(nextTasks);
      if (updatedTasks.length > 0) {
        await Promise.all(updatedTasks.map((tItem) => saveTask(tItem)));
      }
      const savedPlan = await fetchProjectPlan(nextActive.id).catch(() => null);
      if (savedPlan) {
        const shiftedPlan = shiftPlanStartDate(savedPlan, nextActive.startDate);
        await saveProjectPlan(shiftedPlan).catch(() => {});
      }
    }
  };

  // Delete task
  const handleDeleteTask = async (taskId: string) => {
    if (!window.confirm(t('deleteTask') + '?')) return;
    await removeTask(taskId);
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    if (drawerTask?.id === taskId) {
      setIsDrawerOpen(false);
      setDrawerTask(null);
    }
  };

  // Bulk update tasks
  const handleBulkUpdateTasks = async (updatedList: Task[]) => {
    const updateMap = new Map(updatedList.map((t) => [t.id, t]));
    setTasks((prev) => prev.map((t) => updateMap.get(t.id) || t));
    await Promise.all(updatedList.map((t) => saveTask(t)));
    setNotification(`${updatedList.length} ${isPt ? 'tarefas atualizadas' : 'tasks updated'}`);
    setTimeout(() => setNotification(null), 3000);
  };

  // Bulk delete tasks
  const handleBulkDeleteTasks = async (taskIds: string[]) => {
    const confirmMsg = isPt
      ? `Tem a certeza que deseja eliminar ${taskIds.length} tarefas selecionadas?`
      : `Are you sure you want to delete ${taskIds.length} selected tasks?`;
    if (!window.confirm(confirmMsg)) return;
    setTasks((prev) => prev.filter((t) => !taskIds.includes(t.id)));
    await Promise.all(taskIds.map((id) => removeTask(id)));
    setNotification(`${taskIds.length} ${isPt ? 'tarefas eliminadas' : 'tasks deleted'}`);
    setTimeout(() => setNotification(null), 3000);
  };

  // Load default sample entries (option in settings / empty state)
  const handleLoadDefaultEntries = async () => {
    setIsResetting(true);
    try {
      const data = await loadDefaultEntries();
      setProperties(data.properties);
      setCategories(data.categories);
      const defId = data.properties[0]?.id || DEFAULT_PROPERTY_ID;
      setActivePropertyId(defId);
      localStorage.setItem('cshabitat_active_property_id', defId);
      const activeTasks = await fetchTasks(defId);
      setTasks(activeTasks);
      setNotification(
        isPt
          ? '✓ Entradas padrão de demonstração carregadas com sucesso!'
          : '✓ Default demo properties and tasks loaded successfully!'
      );
      setTimeout(() => setNotification(null), 4000);
    } catch (err) {
      console.error('Reset error:', err);
    } finally {
      setIsResetting(false);
    }
  };

  // Clear all properties and tasks
  const handleClearAllEntries = async () => {
    const confirmMsg = isPt
      ? 'Tem a certeza que deseja limpar todas as entradas e começar do zero?'
      : 'Are you sure you want to clear all properties and tasks to start fresh?';
    if (!window.confirm(confirmMsg)) return;

    setIsResetting(true);
    try {
      await clearAllEntries();
      setProperties([]);
      setTasks([]);
      setActivePropertyId('');
      setNotification(
        isPt
          ? 'Todas as propriedades e tarefas foram limpas.'
          : 'All properties and tasks cleared.'
      );
      setTimeout(() => setNotification(null), 3000);
    } catch (err) {
      console.error('Failed to clear entries:', err);
    } finally {
      setIsResetting(false);
    }
  };

  // Save or update financial document (invoice or receipt)
  const handleSaveFinancialDocument = async (doc: FinancialDocument) => {
    try {
      await saveFinancialDocument(doc);
      setFinancialDocuments((prev) => {
        const idx = prev.findIndex((d) => d.id === doc.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = doc;
          return next;
        }
        return [doc, ...prev];
      });
      setNotification(isPt ? 'Documento guardado com sucesso.' : 'Document saved successfully.');
      setTimeout(() => setNotification(null), 3000);
    } catch (err) {
      console.error('Failed to save financial document:', err);
    }
  };

  // Delete financial document
  const handleDeleteFinancialDocument = async (docId: string) => {
    try {
      await deleteFinancialDocument(docId);
      setFinancialDocuments((prev) => prev.filter((d) => d.id !== docId));
      setNotification(isPt ? 'Documento removido com sucesso.' : 'Document deleted successfully.');
      setTimeout(() => setNotification(null), 3000);
    } catch (err) {
      console.error('Failed to delete financial document:', err);
    }
  };

  // Property Management Handlers
  const handleSaveTenant = async (tenant: Tenant) => {
    try {
      const saved = await saveTenant(tenant);
      setTenants((prev) => {
        const idx = prev.findIndex((t) => t.id === saved.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = saved;
          return next;
        }
        return [saved, ...prev];
      });
      setNotification(isPt ? 'Inquilino guardado com sucesso!' : 'Tenant saved successfully!');
      setTimeout(() => setNotification(null), 3000);
    } catch (err) {
      console.error('Failed to save tenant:', err);
    }
  };

  const handleDeleteTenant = async (tenantId: string) => {
    try {
      await deleteTenant(tenantId);
      setTenants((prev) => prev.filter((t) => t.id !== tenantId));
      setNotification(isPt ? 'Inquilino removido.' : 'Tenant removed.');
      setTimeout(() => setNotification(null), 3000);
    } catch (err) {
      console.error('Failed to delete tenant:', err);
    }
  };

  const handleSaveRepair = async (repair: RepairTicket) => {
    try {
      const saved = await saveRepairTicket(repair);
      setRepairs((prev) => {
        const idx = prev.findIndex((r) => r.id === saved.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = saved;
          return next;
        }
        return [saved, ...prev];
      });
      setNotification(isPt ? 'Reparação registada com sucesso!' : 'Repair ticket saved successfully!');
      setTimeout(() => setNotification(null), 3000);
    } catch (err) {
      console.error('Failed to save repair ticket:', err);
    }
  };

  const handleDeleteRepair = async (repairId: string) => {
    try {
      await deleteRepairTicket(repairId);
      setRepairs((prev) => prev.filter((r) => r.id !== repairId));
      setNotification(isPt ? 'Pedido de reparação removido.' : 'Repair ticket removed.');
      setTimeout(() => setNotification(null), 3000);
    } catch (err) {
      console.error('Failed to delete repair ticket:', err);
    }
  };

  const handleSavePayment = async (payment: RentPayment) => {
    try {
      const saved = await saveRentPayment(payment);
      setPayments((prev) => {
        const idx = prev.findIndex((p) => p.id === saved.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = saved;
          return next;
        }
        return [saved, ...prev];
      });
      setNotification(isPt ? 'Pagamento de renda registado com sucesso!' : 'Rent payment logged successfully!');
      setTimeout(() => setNotification(null), 3000);
    } catch (err) {
      console.error('Failed to save rent payment:', err);
    }
  };

  const handleDeletePayment = async (paymentId: string) => {
    try {
      await deleteRentPayment(paymentId);
      setPayments((prev) => prev.filter((p) => p.id !== paymentId));
      setNotification(isPt ? 'Registo de pagamento removido.' : 'Rent payment removed.');
      setTimeout(() => setNotification(null), 3000);
    } catch (err) {
      console.error('Failed to delete rent payment:', err);
    }
  };

  const handleSaveActivity = async (activity: LandlordActivity) => {
    try {
      const saved = await saveLandlordActivity(activity);
      setActivities((prev) => {
        const idx = prev.findIndex((a) => a.id === saved.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = saved;
          return next;
        }
        return [saved, ...prev];
      });
      setNotification(isPt ? 'Agenda atualizada!' : 'Activity updated!');
      setTimeout(() => setNotification(null), 3000);
    } catch (err) {
      console.error('Failed to save landlord activity:', err);
    }
  };

  const handleDeleteActivity = async (activityId: string) => {
    try {
      await deleteLandlordActivity(activityId);
      setActivities((prev) => prev.filter((a) => a.id !== activityId));
      setNotification(isPt ? 'Atividade removida.' : 'Activity removed.');
      setTimeout(() => setNotification(null), 3000);
    } catch (err) {
      console.error('Failed to delete landlord activity:', err);
    }
  };

  if (!authStatus) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900 text-sm text-slate-500 dark:text-slate-400">
        Loading CSHabitat...
      </div>
    );
  }

  if (!authStatus.authenticated || !authStatus.user) {
    return <AuthPage needsSetup={authStatus.needsSetup} onAuthenticated={checkAuth} />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 transition-colors">
      <Header
        currentView={currentView}
        onViewChange={setCurrentView}
        onResetSeed={handleLoadDefaultEntries}
        isResetting={isResetting}
        properties={properties}
        activePropertyId={activePropertyId}
        onSelectProperty={handleSelectProperty}
        isAdminUnlocked={isAdminUnlocked}
        onOpenAdmin={() => setIsAdminModalOpen(true)}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode((prev) => !prev)}
        userName={authStatus.user.name}
        onLogout={shouldUseServerApi() ? handleLogout : undefined}
      />

      {/* Notification Toast */}
      {notification && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs sm:text-sm font-medium border border-slate-700 animate-in fade-in slide-in-from-bottom-2">
          {notification}
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-32 space-y-3">
            <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
            <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
              Initializing renovation metrics and trade schedules...
            </p>
          </div>
        ) : !activeProperty ? (
          /* Empty State when no properties are loaded on app startup */
          <div className="max-w-2xl mx-auto py-16 sm:py-24 px-4 text-center">
            <div className="w-16 h-16 rounded-3xl bg-blue-50 dark:bg-slate-800 border border-blue-200 dark:border-slate-700 text-blue-600 dark:text-blue-400 mx-auto flex items-center justify-center shadow-xs mb-5">
              <Building2 className="w-8 h-8" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {isPt ? 'Bem-vindo ao CSHabitat' : 'Welcome to CSHabitat'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2 max-w-md mx-auto">
              {isPt
                ? 'Nenhuma propriedade de renovação está carregada. Comece criando a sua primeira obra ou carregue os projetos padrão de demonstração através das definições.'
                : 'No renovation properties are currently loaded. Create your first property from scratch or load the default demo projects anytime via Settings.'}
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-8">
              <button
                onClick={() => {
                  setIsAdminUnlocked(true);
                  setIsAdminModalOpen(true);
                }}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-md transition-all flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>{isPt ? 'Criar Nova Propriedade' : 'Create New Property'}</span>
              </button>

              <button
                onClick={handleLoadDefaultEntries}
                disabled={isResetting}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-bold border border-slate-200 dark:border-slate-700 shadow-xs transition-all flex items-center justify-center gap-2"
              >
                <RotateCcw className={`w-4 h-4 text-blue-600 ${isResetting ? 'animate-spin' : ''}`} />
                <span>{isPt ? 'Carregar Entradas Padrão' : 'Load Default Entries'}</span>
              </button>
            </div>
          </div>
        ) : currentView === 'dashboard' ? (
          <DashboardView
            project={activeProperty}
            categories={categories}
            tasks={tasks}
            metrics={hubMetrics}
            activities={activities}
            onNavigateToCategory={handleNavigateToCategory}
            selectedFocusCategory={selectedFocusCategory}
            onFocusCategoryChange={setSelectedFocusCategory}
            onNavigateToPlan={() => setCurrentView('plan')}
            onNavigateToInvoices={() => setCurrentView('invoices')}
            onNavigateToRentals={() => setCurrentView('rentals')}
            onAddTask={handleOpenAddTask}
            onOpenTask={(task) => handleOpenEditTask(task, 'display')}
          />
        ) : currentView === 'plan' ? (
          <Suspense
            fallback={
              <div className="flex justify-center py-20">
                <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
              </div>
            }
          >
            <ProjectPlanView
              property={activeProperty}
              tasks={tasks}
              categories={categories}
              onOpenAttachments={handleOpenAttachments}
              onNavigateToCategory={handleNavigateToCategory}
              onOpenTask={(task) => handleOpenEditTask(task, 'display')}
              onProjectStartDateChange={handleProjectStartDateChange}
              onTasksScheduleUpdated={handleBulkUpdateTasks}
            />
          </Suspense>
        ) : currentView === 'invoices' ? (
          <Suspense
            fallback={
              <div className="flex justify-center py-20">
                <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
              </div>
            }
          >
            <InvoicesView
              documents={financialDocuments}
              properties={properties}
              activeProperty={activeProperty}
              tasks={tasks}
              categories={categories}
              onSaveDocument={handleSaveFinancialDocument}
              onDeleteDocument={handleDeleteFinancialDocument}
              onOpenTaskDetails={(task) => {
                setModalTask(task);
                setTaskModalMode('display');
                setIsModalOpen(true);
              }}
            />
          </Suspense>
        ) : currentView === 'rentals' ? (
          <Suspense
            fallback={
              <div className="flex justify-center py-20">
                <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
              </div>
            }
          >
            <PropertyManagementView
              property={activeProperty}
              tenants={tenants}
              repairs={repairs}
              payments={payments}
              activities={activities}
              onSaveTenant={handleSaveTenant}
              onDeleteTenant={handleDeleteTenant}
              onSaveRepair={handleSaveRepair}
              onDeleteRepair={handleDeleteRepair}
              onSavePayment={handleSavePayment}
              onDeletePayment={handleDeletePayment}
              onSaveActivity={handleSaveActivity}
              onDeleteActivity={handleDeleteActivity}
              onNavigateToInvoices={() => setCurrentView('invoices')}
            />
          </Suspense>
        ) : (
          <ScheduleView
            categories={categories}
            tasks={tasks}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={setSelectedCategoryId}
            onOpenAttachments={handleOpenAttachments}
            onAddTask={handleOpenAddTask}
            onEditTask={handleOpenEditTask}
            onDeleteTask={handleDeleteTask}
            onBulkUpdateTasks={handleBulkUpdateTasks}
            onBulkDeleteTasks={handleBulkDeleteTasks}
            project={activeProperty}
            phases={activeProjectPhases}
            onNavigateToPlan={() => setCurrentView('plan')}
          />
        )}
      </main>

      {/* Attachments & Links Drawer */}
      <AttachmentsDrawer
        task={drawerTask}
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onTaskUpdated={handleTaskUpdated}
      />

      {/* Task Modal (Display / Edit) */}
      <TaskModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveTask}
        taskToEdit={modalTask}
        categories={categories}
        initialCategoryId={selectedCategoryId}
        rooms={activeProperty ? (activeProperty.rooms || []) : []}
        phases={activeProjectPhases}
        projectStartDate={activeProperty?.startDate}
        initialMode={taskModalMode}
        currencySymbol={activeProperty ? activeProperty.currencySymbol : '€'}
        onOpenAttachments={handleOpenAttachments}
        onOpenInvoices={() => setCurrentView('invoices')}
        onNavigateToPlan={() => setCurrentView('plan')}
        onNavigateToCategory={handleNavigateToCategory}
        onSelectTask={(task) => handleOpenEditTask(task, 'display')}
        tasks={tasks}
      />

      {/* Admin Mode Modal (Passkey, Multi-Properties & Settings) */}
      <Suspense fallback={null}>
        {isAdminModalOpen && (
          <AdminModal
            isOpen={isAdminModalOpen}
            onClose={() => setIsAdminModalOpen(false)}
            isAdminUnlocked={isAdminUnlocked}
            onSetAdminUnlocked={setIsAdminUnlocked}
            properties={properties}
            activePropertyId={activePropertyId}
            onSelectProperty={handleSelectProperty}
            onPropertiesUpdated={handlePropertiesUpdated}
            categories={categories}
            adminSettings={adminSettings}
            onAdminSettingsUpdated={setAdminSettings}
            onLoadDefaultEntries={handleLoadDefaultEntries}
            onClearAllEntries={handleClearAllEntries}
          />
        )}
      </Suspense>
    </div>
  );
}

export default App;
