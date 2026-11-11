import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Header } from './components/Header';
import { DashboardView } from './components/DashboardView';
import { ScheduleView } from './components/ScheduleView';
import { AttachmentsDrawer } from './components/AttachmentsDrawer';
import { TaskModal } from './components/TaskModal';
import { AdminModal } from './components/AdminModal';
import { ProjectPlanView } from './components/ProjectPlanView';
import { Category, Task, Property, AdminSettings } from './types';
import {
  fetchCategories,
  fetchTasks,
  saveTask,
  removeTask,
  resetToSeedData,
  initialSeedData,
  fetchProperties,
  initialDefaultProperties,
  DEFAULT_PROPERTY_ID,
  fetchAdminSettings,
  defaultAdminSettings,
} from './services/firebase';
import { calculateHubMetrics } from './services/calculationService';

export function App() {
  const { t } = useTranslation();

  const [currentView, setCurrentView] = useState<'dashboard' | 'schedules' | 'plan'>('dashboard');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('build');
  const [selectedFocusCategory, setSelectedFocusCategory] = useState<string>('build');

  // Multi-Property State
  const [properties, setProperties] = useState<Property[]>(initialDefaultProperties);
  const [activePropertyId, setActivePropertyId] = useState<string>(() => {
    return localStorage.getItem('cshabitat_active_property_id') || DEFAULT_PROPERTY_ID;
  });

  // Admin Mode & Settings State
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [adminSettings, setAdminSettings] = useState<AdminSettings>(defaultAdminSettings);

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

  // Load properties, admin settings, and categories on mount
  useEffect(() => {
    async function initApp() {
      setIsLoading(true);
      try {
        const [loadedProps, loadedSettings, loadedCats] = await Promise.all([
          fetchProperties(),
          fetchAdminSettings(),
          fetchCategories(),
        ]);

        setProperties(loadedProps);
        setAdminSettings(loadedSettings);
        setCategories(loadedCats);

        // Ensure active property exists
        const exists = loadedProps.some((p) => p.id === activePropertyId);
        const resolvedId = exists ? activePropertyId : (loadedProps[0]?.id || DEFAULT_PROPERTY_ID);
        setActivePropertyId(resolvedId);

        // Load tasks scoped to active property
        const loadedTasks = await fetchTasks(resolvedId);
        setTasks(loadedTasks);
      } catch (err) {
        console.error('Failed to load initial data:', err);
      } finally {
        setIsLoading(false);
      }
    }
    initApp();
  }, []);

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

  // Active property object
  const activeProperty = useMemo(() => {
    return properties.find((p) => p.id === activePropertyId) || properties[0] || initialDefaultProperties[0];
  }, [properties, activePropertyId]);

  // Reactive calculation service scoped to active property's tasks
  const hubMetrics = useMemo(() => {
    return calculateHubMetrics(categories, tasks, selectedFocusCategory);
  }, [categories, tasks, selectedFocusCategory]);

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
    const taskWithProp = { ...taskData, propertyId: activePropertyId };
    await saveTask(taskWithProp);
    setTasks((prev) => {
      const idx = prev.findIndex((t) => t.id === taskWithProp.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = taskWithProp;
        return copy;
      }
      return [taskWithProp, ...prev];
    });
    setNotification(t('save'));
    setTimeout(() => setNotification(null), 3000);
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

  // Reset to seed data
  const handleResetSeed = async () => {
    if (!window.confirm(t('resetSeed') + '?')) return;
    setIsResetting(true);
    try {
      const data = await resetToSeedData();
      setProperties(data.properties);
      setCategories(data.categories);
      setActivePropertyId(DEFAULT_PROPERTY_ID);
      const activeTasks = data.tasks.filter((t) => (t.propertyId || DEFAULT_PROPERTY_ID) === DEFAULT_PROPERTY_ID);
      setTasks(activeTasks);
      setNotification(t('seedResetSuccess'));
      setTimeout(() => setNotification(null), 4000);
    } catch (err) {
      console.error('Reset error:', err);
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Header
        currentView={currentView}
        onViewChange={setCurrentView}
        onResetSeed={handleResetSeed}
        isResetting={isResetting}
        properties={properties}
        activePropertyId={activePropertyId}
        onSelectProperty={handleSelectProperty}
        isAdminUnlocked={isAdminUnlocked}
        onOpenAdmin={() => setIsAdminModalOpen(true)}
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
            <p className="text-xs sm:text-sm font-medium text-slate-500">
              Initializing renovation metrics and trade schedules...
            </p>
          </div>
        ) : currentView === 'dashboard' ? (
          <DashboardView
            project={activeProperty}
            categories={categories}
            tasks={tasks}
            metrics={hubMetrics}
            onNavigateToCategory={handleNavigateToCategory}
            selectedFocusCategory={selectedFocusCategory}
            onFocusCategoryChange={setSelectedFocusCategory}
            onNavigateToPlan={() => setCurrentView('plan')}
          />
        ) : currentView === 'plan' ? (
          <ProjectPlanView
            property={activeProperty}
            tasks={tasks}
            onOpenAttachments={handleOpenAttachments}
          />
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
            project={activeProperty}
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
        rooms={activeProperty.rooms || []}
        initialMode={taskModalMode}
        currencySymbol={activeProperty.currencySymbol}
        onOpenAttachments={handleOpenAttachments}
      />

      {/* Admin Mode Modal (Passkey, Multi-Properties & Settings) */}
      <AdminModal
        isOpen={isAdminModalOpen}
        onClose={() => setIsAdminModalOpen(false)}
        isAdminUnlocked={isAdminUnlocked}
        onSetAdminUnlocked={setIsAdminUnlocked}
        properties={properties}
        activePropertyId={activePropertyId}
        onSelectProperty={handleSelectProperty}
        onPropertiesUpdated={setProperties}
        categories={categories}
        adminSettings={adminSettings}
        onAdminSettingsUpdated={setAdminSettings}
      />
    </div>
  );
}

export default App;
