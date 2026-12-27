import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ShieldCheck,
  ShieldAlert,
  Lock,
  Unlock,
  Building,
  Plus,
  Trash2,
  Edit3,
  Check,
  X,
  Key,
  Sliders,
  DollarSign,
  Layers,
  MapPin,
  User,
  Phone,
  AlertTriangle,
  FileText,
  Sparkles,
  CheckCircle2,
  UploadCloud,
  Database,
  RotateCcw,
} from 'lucide-react';
import { Property, AdminSettings, Category, Room } from '../types';
import { isPdfDocument } from './FloorplanViewer';
import { processFloorplanUpload } from '../services/floorplanAiParser';
import {
  verifyAdminCode,
  saveAdminSettings,
  createNewProperty,
  saveProperty,
  deleteProperty,
  fetchAllTasks,
} from '../services/firebase';
import { verifyAdminPin, DEFAULT_PIN } from '../services/securityService';
import { parseProjectBackup } from '../services/exportService';

interface AdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  isAdminUnlocked: boolean;
  onSetAdminUnlocked: (unlocked: boolean) => void;
  properties: Property[];
  activePropertyId: string;
  onSelectProperty: (propertyId: string) => void;
  onPropertiesUpdated: (updatedProperties: Property[]) => void;
  categories: Category[];
  adminSettings: AdminSettings;
  onAdminSettingsUpdated: (settings: AdminSettings) => void;
  onLoadDefaultEntries?: () => Promise<void>;
  onClearAllEntries?: () => Promise<void>;
}

export const AdminModal: React.FC<AdminModalProps> = ({
  isOpen,
  onClose,
  isAdminUnlocked,
  onSetAdminUnlocked,
  properties,
  activePropertyId,
  onSelectProperty,
  onPropertiesUpdated,
  categories,
  adminSettings,
  onAdminSettingsUpdated,
  onLoadDefaultEntries,
  onClearAllEntries,
}) => {
  const { t, i18n } = useTranslation();
  const isPt = i18n.language.startsWith('pt');

  const [inputCode, setInputCode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'properties' | 'general' | 'categories'>('properties');

  // New Property Form State
  const [showAddProperty, setShowAddProperty] = useState(false);
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [newPropName, setNewPropName] = useState('');
  const [newPropAddress, setNewPropAddress] = useState('');
  const [newPropClient, setNewPropClient] = useState('');
  const [newPropClientAddr, setNewPropClientAddr] = useState('');
  const [newPropClientPhone, setNewPropClientPhone] = useState('');
  const [newPropCurrency, setNewPropCurrency] = useState('EUR');
  const [newPropCurrencySymbol, setNewPropCurrencySymbol] = useState('€');
  const [newPropTotalSize, setNewPropTotalSize] = useState('300');
  const [newPropSizeUnit, setNewPropSizeUnit] = useState<'m²' | 'sq ft'>('m²');
  const [newPropStartDate, setNewPropStartDate] = useState('2026-11-01');
  const [newPropFloorplanUrl, setNewPropFloorplanUrl] = useState('');
  const [newPropFloorplanName, setNewPropFloorplanName] = useState('');
  const [newPropRooms, setNewPropRooms] = useState<Room[]>([]);
  const [newPropNotes, setNewPropNotes] = useState('');
  const [newRoomName, setNewRoomName] = useState('');
  const [cloneTemplate, setCloneTemplate] = useState(true);
  const [isScanningFloorplan, setIsScanningFloorplan] = useState(false);
  const [floorplanAiSummary, setFloorplanAiSummary] = useState<string | null>(null);

  // Admin Settings Form State
  const [newAdminCode, setNewAdminCode] = useState(adminSettings.adminCode);
  const [companyName, setCompanyName] = useState(adminSettings.companyName);
  const [settingsSuccess, setSettingsSuccess] = useState<string | null>(null);
  const [isLoadingDefaults, setIsLoadingDefaults] = useState(false);

  const handleLoadDefaults = async () => {
    if (!onLoadDefaultEntries) return;
    setIsLoadingDefaults(true);
    try {
      await onLoadDefaultEntries();
      setSettingsSuccess(
        isPt
          ? 'Entradas padrão carregadas com sucesso!'
          : 'Default entries loaded successfully!'
      );
      setTimeout(() => setSettingsSuccess(null), 4000);
    } finally {
      setIsLoadingDefaults(false);
    }
  };

  const handleClearEntries = async () => {
    if (!onClearAllEntries) return;
    await onClearAllEntries();
    setSettingsSuccess(
      isPt
        ? 'Todas as entradas foram limpas.'
        : 'All entries cleared successfully.'
    );
    setTimeout(() => setSettingsSuccess(null), 4000);
  };

  // Escape key listener to close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Verify PIN submission with rate limiting and lockout protection
  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    const { success, rateLimit } = await verifyAdminPin(inputCode);
    if (success) {
      onSetAdminUnlocked(true);
      setInputCode('');
    } else {
      if (!rateLimit.allowed) {
        setAuthError(
          isPt
            ? `Bloqueio de segurança temporário! Aguarde ${rateLimit.lockoutSecondsRemaining}s devido a tentativas incorretas.`
            : `Too many failed attempts! Security lockout active for ${rateLimit.lockoutSecondsRemaining}s.`
        );
      } else {
        setAuthError(
          isPt
            ? `Código incorreto. Restam ${rateLimit.remainingAttempts} tentativas antes do bloqueio.`
            : `Incorrect access code. ${rateLimit.remainingAttempts} attempt(s) remaining before temporary lockout.`
        );
      }
    }
  };

  // Import Project JSON Backup Handler
  const handleImportBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const { property, tasks } = parseProjectBackup(text);
      await saveProperty(property);
      const allTasks = await fetchAllTasks();
      const existingFiltered = allTasks.filter((t) => t.propertyId !== property.id);
      const combined = [...existingFiltered, ...tasks];
      localStorage.setItem('cshabitat_tasks_v2', JSON.stringify(combined));

      const updatedProps = [...properties.filter((p) => p.id !== property.id), property];
      onPropertiesUpdated(updatedProps);
      onSelectProperty(property.id);
      alert(
        isPt
          ? `Projeto "${property.projectName}" e suas tarefas foram importados com sucesso!`
          : `Project "${property.projectName}" and its tasks imported successfully!`
      );
    } catch (err: any) {
      alert(`Import error: ${err.message}`);
    }
    e.target.value = '';
  };

  // Lock Admin Mode
  const handleLock = () => {
    onSetAdminUnlocked(false);
    setInputCode('');
    setShowAddProperty(false);
    setEditingProperty(null);
  };

  // Add / Edit Property Submission
  const handleSavePropertySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPropName.trim()) return;

    if (editingProperty) {
      // Editing existing property
      const updated: Property = {
        ...editingProperty,
        projectName: newPropName.trim(),
        projectAddress: newPropAddress.trim() || 'Address Pending',
        clientName: newPropClient.trim() || 'Client',
        clientAddress: newPropClientAddr.trim() || 'Client Address',
        clientPhoneNumber: newPropClientPhone.trim() || 'Phone Pending',
        currency: newPropCurrency,
        currencySymbol: newPropCurrencySymbol,
        totalSize: parseFloat(newPropTotalSize) || 280,
        sizeUnit: newPropSizeUnit,
        startDate: newPropStartDate || '2026-11-01',
        floorplanUrl: newPropFloorplanUrl || undefined,
        floorplanName: newPropFloorplanName || undefined,
        rooms: newPropRooms,
        notes: newPropNotes.trim() || undefined,
      };
      await saveProperty(updated);
      const nextProps = properties.map((p) => (p.id === updated.id ? updated : p));
      onPropertiesUpdated(nextProps);
      setEditingProperty(null);
    } else {
      // Creating new property
      const created = await createNewProperty(
        {
          projectName: newPropName.trim(),
          projectAddress: newPropAddress.trim() || 'Address Pending',
          clientName: newPropClient.trim() || 'Client',
          clientAddress: newPropClientAddr.trim() || 'Client Address',
          clientPhoneNumber: newPropClientPhone.trim() || 'Phone Pending',
          currency: newPropCurrency,
          currencySymbol: newPropCurrencySymbol,
          totalSize: parseFloat(newPropTotalSize) || 280,
          sizeUnit: newPropSizeUnit,
          startDate: newPropStartDate || '2026-11-01',
          floorplanUrl: newPropFloorplanUrl || undefined,
          floorplanName: newPropFloorplanName || undefined,
          rooms: newPropRooms,
          notes: newPropNotes.trim() || undefined,
        },
        cloneTemplate
      );
      onPropertiesUpdated([...properties, created]);
      onSelectProperty(created.id);
      setShowAddProperty(false);
    }

    // Reset inputs
    setNewPropName('');
    setNewPropAddress('');
    setNewPropClient('');
    setNewPropClientAddr('');
    setNewPropClientPhone('');
    setNewPropFloorplanUrl('');
    setNewPropFloorplanName('');
    setNewPropRooms([]);
    setNewPropNotes('');
    setFloorplanAiSummary(null);
  };

  // Start editing a property
  const handleStartEdit = (prop: Property) => {
    setEditingProperty(prop);
    setNewPropName(prop.projectName);
    setNewPropAddress(prop.projectAddress);
    setNewPropClient(prop.clientName);
    setNewPropClientAddr(prop.clientAddress);
    setNewPropClientPhone(prop.clientPhoneNumber);
    setNewPropCurrency(prop.currency);
    setNewPropCurrencySymbol(prop.currencySymbol);
    setNewPropTotalSize((prop.totalSize || 300).toString());
    setNewPropSizeUnit(prop.sizeUnit || 'm²');
    setNewPropStartDate(prop.startDate || '2026-11-01');
    setNewPropFloorplanUrl(prop.floorplanUrl || '');
    setNewPropFloorplanName(prop.floorplanName || '');
    setNewPropRooms(prop.rooms || []);
    setNewPropNotes(prop.notes || '');
    setFloorplanAiSummary(null);
    setShowAddProperty(true);
  };

  // Delete property
  const handleDeleteProperty = async (propId: string) => {
    const confirmMsg = isPt
      ? 'Tem a certeza que deseja eliminar este projeto e todas as suas tarefas?'
      : 'Are you sure you want to delete this property and all its tasks?';
    if (!window.confirm(confirmMsg)) return;

    try {
      await deleteProperty(propId);
      const remaining = properties.filter((p) => p.id !== propId);
      onPropertiesUpdated(remaining);
      if (activePropertyId === propId) {
        onSelectProperty(remaining.length > 0 ? remaining[0].id : '');
      }
    } catch (err: any) {
      alert(err.message);
    }
  };

  // Save General Admin Settings
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated: AdminSettings = {
      ...adminSettings,
      adminCode: newAdminCode.trim() || adminSettings.adminCode,
      companyName: companyName.trim() || adminSettings.companyName,
    };
    await saveAdminSettings(updated);
    onAdminSettingsUpdated(updated);
    setSettingsSuccess(isPt ? 'Definições guardadas com sucesso!' : 'Admin settings saved successfully!');
    setTimeout(() => setSettingsSuccess(null), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity" onClick={onClose} />

      <div className="flex min-h-screen items-center justify-center p-4 text-center sm:p-0">
        <div className="relative transform overflow-hidden rounded-3xl bg-white text-slate-900 text-left shadow-2xl transition-all sm:my-8 sm:w-full sm:max-w-3xl border border-slate-200">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-900 text-white">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-600/30 border border-blue-400/40 flex items-center justify-center text-blue-400">
                {isAdminUnlocked ? <Unlock className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base sm:text-lg font-bold tracking-tight">
                    {isAdminUnlocked
                      ? (isPt ? 'Painel de Controlo de Administração' : 'Master Admin Dashboard')
                      : (isPt ? 'Acesso Restrito de Administração' : 'Admin Mode Security Access')}
                  </h3>
                  {isAdminUnlocked && (
                    <span className="px-2 py-0.5 rounded-full text-2xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                      ACTIVE
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400">
                  {isAdminUnlocked
                    ? (isPt ? 'Gestão de Múltiplas Propriedades, Definições e Perfis' : 'Multi-Property Management, Profiles & System Settings')
                    : (isPt ? 'Insira o código de acesso para gerir propriedades e definições' : 'Enter passkey code to unlock properties and settings')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isAdminUnlocked && (
                <button
                  onClick={handleLock}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 flex items-center gap-1.5 transition-colors"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Lock</span>
                </button>
              )}
              <button
                onClick={onClose}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Modal Body */}
          <div className="p-6">
            {!isAdminUnlocked ? (
              /* PIN Code Entry Screen */
              <div className="max-w-md mx-auto py-8 text-center space-y-6">
                <div className="w-16 h-16 rounded-3xl bg-blue-50 border border-blue-200 text-blue-600 mx-auto flex items-center justify-center shadow-xs">
                  <Key className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-xl font-bold text-slate-900 tracking-tight">
                    {isPt ? 'Código de Segurança' : 'Enter Access PIN'}
                  </h4>
                  <p className="text-xs text-slate-500">
                    {(!adminSettings.adminCode || adminSettings.adminCode === DEFAULT_PIN)
                      ? (isPt
                        ? 'Introduza o código de administrador (predefinição: 2026)'
                        : 'Enter master administrator code (default: 2026)')
                      : (isPt
                        ? 'Introduza o seu código de administrador personalizado'
                        : 'Enter your custom master administrator passkey')}
                  </p>
                </div>

                <form onSubmit={handleVerifyPin} className="space-y-4">
                  <div className="relative">
                    <input
                      type="password"
                      autoFocus
                      maxLength={12}
                      value={inputCode}
                      onChange={(e) => setInputCode(e.target.value)}
                      placeholder="••••"
                      className="w-full text-center text-2xl font-mono tracking-widest py-3 rounded-2xl border-2 border-slate-200 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-100 transition-all bg-slate-50 hover:bg-white text-slate-900"
                    />
                  </div>

                  {authError && (
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center justify-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{authError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-md transition-all flex items-center justify-center gap-2"
                  >
                    <Unlock className="w-4 h-4" />
                    <span>{isPt ? 'Desbloquear Administração' : 'Unlock Admin Mode'}</span>
                  </button>

                  {(!adminSettings.adminCode || adminSettings.adminCode === DEFAULT_PIN) && (
                    <p className="text-2xs text-slate-400">
                      Default passkey: <span className="font-mono font-bold text-slate-600">{DEFAULT_PIN}</span> (can be customized once logged in).
                    </p>
                  )}
                </form>
              </div>
            ) : (
              /* Authenticated Admin Management Interface */
              <div className="space-y-6">
                {/* Admin Tabs */}
                <div className="flex border-b border-slate-200 gap-2">
                  <button
                    onClick={() => {
                      setActiveTab('properties');
                      setShowAddProperty(false);
                      setEditingProperty(null);
                    }}
                    className={`pb-3 px-3 text-xs sm:text-sm font-semibold flex items-center gap-2 border-b-2 transition-all ${
                      activeTab === 'properties'
                        ? 'border-blue-600 text-blue-600'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Building className="w-4 h-4" />
                    <span>{isPt ? 'Propriedades / Obras' : 'Renovation Properties'} ({properties.length})</span>
                  </button>
                  <button
                    onClick={() => setActiveTab('general')}
                    className={`pb-3 px-3 text-xs sm:text-sm font-semibold flex items-center gap-2 border-b-2 transition-all ${
                      activeTab === 'general'
                        ? 'border-blue-600 text-blue-600'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Sliders className="w-4 h-4" />
                    <span>{isPt ? 'Definições Gerais e PIN' : 'Settings & Passkey'}</span>
                  </button>
                </div>

                {/* TAB 1: PROPERTIES MANAGEMENT */}
                {activeTab === 'properties' && (
                  <div className="space-y-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900">
                          {isPt ? 'Propriedades em Carteira' : 'Active Renovation Projects'}
                        </h4>
                        <p className="text-xs text-slate-500">
                          {isPt
                            ? 'Crie, selecione ou edite os perfis das propriedades a renovar.'
                            : 'Manage properties, client contact cards, and standard trade schedules.'}
                        </p>
                      </div>

                      {!showAddProperty && (
                        <div className="flex items-center gap-2">
                          <label
                            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-semibold shadow-xs flex items-center gap-1.5 transition-all cursor-pointer border border-slate-200"
                            title={isPt ? 'Importar arquivo de backup .json' : 'Import .json project backup file'}
                          >
                            <UploadCloud className="w-4 h-4 text-blue-600" />
                            <span>{isPt ? 'Importar (JSON)' : 'Import (JSON)'}</span>
                            <input
                              type="file"
                              accept=".json"
                              onChange={handleImportBackupFile}
                              className="hidden"
                            />
                          </label>

                          <button
                            onClick={() => {
                              setEditingProperty(null);
                              setNewPropName('');
                              setNewPropAddress('');
                              setNewPropClient('');
                              setNewPropClientAddr('');
                              setNewPropClientPhone('');
                              setShowAddProperty(true);
                            }}
                            className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-xs flex items-center gap-1.5 transition-all"
                          >
                            <Plus className="w-4 h-4" />
                            <span>{isPt ? 'Nova Propriedade' : 'Add Property'}</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Add / Edit Property Form */}
                    {showAddProperty && (
                      <form
                        onSubmit={handleSavePropertySubmit}
                        className="p-5 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-4 animate-in fade-in"
                      >
                        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                          <h5 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                            {editingProperty
                              ? (isPt ? 'Editar Propriedade' : 'Edit Property Details')
                              : (isPt ? 'Registar Nova Propriedade' : 'Create New Renovation Property')}
                          </h5>
                          <button
                            type="button"
                            onClick={() => {
                              setShowAddProperty(false);
                              setEditingProperty(null);
                            }}
                            className="text-slate-400 hover:text-slate-600"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div>
                            <label className="block font-semibold text-slate-700 mb-1">
                              {isPt ? 'Nome do Projeto / Obra *' : 'Project / Property Name *'}
                            </label>
                            <input
                              type="text"
                              value={newPropName}
                              onChange={(e) => setNewPropName(e.target.value)}
                              placeholder="ex: Quinta do Lago Villa"
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900"
                              required
                            />
                          </div>

                          <div>
                            <label className="block font-semibold text-slate-700 mb-1">
                              {isPt ? 'Morada da Propriedade' : 'Property Address'}
                            </label>
                            <input
                              type="text"
                              value={newPropAddress}
                              onChange={(e) => setNewPropAddress(e.target.value)}
                              placeholder="ex: Rua do Mar 12, Cascais"
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                          <div>
                            <label className="block font-semibold text-slate-700 mb-1">
                              {isPt ? 'Nome do Cliente' : 'Client Name'}
                            </label>
                            <input
                              type="text"
                              value={newPropClient}
                              onChange={(e) => setNewPropClient(e.target.value)}
                              placeholder="ex: Eng. Tiago Mendes"
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900"
                            />
                          </div>

                          <div>
                            <label className="block font-semibold text-slate-700 mb-1">
                              {isPt ? 'Morada do Cliente' : 'Client Address'}
                            </label>
                            <input
                              type="text"
                              value={newPropClientAddr}
                              onChange={(e) => setNewPropClientAddr(e.target.value)}
                              placeholder="ex: Lisboa"
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900"
                            />
                          </div>

                          <div>
                            <label className="block font-semibold text-slate-700 mb-1">
                              {isPt ? 'Telefone do Cliente' : 'Client Phone'}
                            </label>
                            <input
                              type="text"
                              value={newPropClientPhone}
                              onChange={(e) => setNewPropClientPhone(e.target.value)}
                              placeholder="ex: +351 912 000 000"
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                          <div>
                            <label className="block font-semibold text-slate-700 mb-1">
                              {isPt ? 'Moeda' : 'Currency'}
                            </label>
                            <select
                              value={newPropCurrency}
                              onChange={(e) => {
                                setNewPropCurrency(e.target.value);
                                if (e.target.value === 'EUR') setNewPropCurrencySymbol('€');
                                else if (e.target.value === 'BRL') setNewPropCurrencySymbol('R$');
                                else if (e.target.value === 'GBP') setNewPropCurrencySymbol('£');
                                else if (e.target.value === 'USD') setNewPropCurrencySymbol('$');
                              }}
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900"
                            >
                              <option value="EUR">EUR (€)</option>
                              <option value="BRL">BRL (R$)</option>
                              <option value="GBP">GBP (£)</option>
                              <option value="USD">USD ($)</option>
                            </select>
                          </div>

                          <div>
                            <label className="block font-semibold text-slate-700 mb-1">
                              {isPt ? 'Área Total do Imóvel' : 'Total Property Area'}
                            </label>
                            <div className="flex gap-2">
                              <input
                                type="number"
                                value={newPropTotalSize}
                                onChange={(e) => setNewPropTotalSize(e.target.value)}
                                placeholder="350"
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900"
                              />
                              <select
                                value={newPropSizeUnit}
                                onChange={(e) => setNewPropSizeUnit(e.target.value as 'm²' | 'sq ft')}
                                className="rounded-xl border border-slate-300 px-2 py-2 text-xs bg-white text-slate-900"
                              >
                                <option value="m²">m²</option>
                                <option value="sq ft">sq ft</option>
                              </select>
                            </div>
                          </div>

                          <div>
                            <label className="block font-semibold text-slate-700 mb-1">
                              {isPt ? 'Data de Início da Obra' : 'Project Start Date'}
                            </label>
                            <input
                              type="date"
                              value={newPropStartDate}
                              onChange={(e) => setNewPropStartDate(e.target.value)}
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900"
                            />
                          </div>
                        </div>

                        {/* Floorplan Blueprint Upload */}
                        <div className="p-3.5 bg-white rounded-xl border border-slate-200/90 space-y-2">
                          <div className="flex items-center justify-between">
                            <label className="block text-xs font-bold text-slate-800">
                              {isPt ? 'Planta da Propriedade (Floorplan Blueprint)' : 'Property Floorplan / Blueprint'}
                            </label>
                            {newPropFloorplanUrl && (
                              <button
                                type="button"
                                onClick={() => {
                                  setNewPropFloorplanUrl('');
                                  setNewPropFloorplanName('');
                                }}
                                className="text-2xs text-rose-600 hover:underline"
                              >
                                {isPt ? 'Remover Planta' : 'Remove Floorplan'}
                              </button>
                            )}
                          </div>

                          {newPropFloorplanUrl ? (
                            <div className="space-y-2">
                              <div className="relative rounded-xl overflow-hidden border border-slate-200 h-28 bg-slate-900/5 group flex items-center justify-center">
                                {isPdfDocument(newPropFloorplanUrl, newPropFloorplanName) ? (
                                  <div className="flex flex-col items-center justify-center text-slate-600 gap-1.5 p-3">
                                    <FileText className="w-8 h-8 text-blue-600" />
                                    <span className="text-2xs font-bold text-slate-700">
                                      {isPt ? 'Documento PDF Anexado' : 'PDF Blueprint Attached'}
                                    </span>
                                  </div>
                                ) : (
                                  <img
                                    src={newPropFloorplanUrl}
                                    alt="Property Floorplan"
                                    className="w-full h-full object-cover"
                                  />
                                )}
                                <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/70 text-white text-2xs backdrop-blur-xs font-mono truncate max-w-xs">
                                  {newPropFloorplanName || 'Floorplan_Uploaded'}
                                </div>
                              </div>

                              {/* Re-process floorplan button */}
                              <div className="flex items-center justify-between text-2xs text-slate-500 pt-1">
                                <span>{isPt ? 'Planta associada ao projeto' : 'Blueprint linked to property'}</span>
                                {isScanningFloorplan && (
                                  <span className="text-blue-600 font-semibold flex items-center gap-1">
                                    <Sparkles className="w-3 h-3 animate-spin" />
                                    <span>{isPt ? 'A processar...' : 'Processing...'}</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="border border-dashed border-slate-300 rounded-xl p-3 text-center hover:bg-slate-50 transition-colors">
                              <input
                                type="file"
                                accept=".png,.jpg,.jpeg,.webp,.pdf"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    setNewPropFloorplanName(file.name);
                                    const reader = new FileReader();
                                    reader.onload = () => {
                                      setNewPropFloorplanUrl(reader.result as string);
                                    };
                                    reader.readAsDataURL(file);

                                    // Process Floorplan & Auto-Populate Property Details
                                    setIsScanningFloorplan(true);
                                    setFloorplanAiSummary(null);

                                    processFloorplanUpload(file, file.name)
                                      .then((extracted) => {
                                        if (extracted.projectName) {
                                          setNewPropName(extracted.projectName);
                                        }
                                        if (extracted.projectAddress) {
                                          setNewPropAddress(extracted.projectAddress);
                                        }
                                        if (extracted.clientName) {
                                          setNewPropClient(extracted.clientName);
                                        }
                                        if (extracted.currency) {
                                          setNewPropCurrency(extracted.currency);
                                          setNewPropCurrencySymbol(extracted.currencySymbol || '€');
                                        }
                                        if (extracted.totalSize && extracted.totalSize > 0) {
                                          setNewPropTotalSize(extracted.totalSize.toString());
                                        }
                                        if (extracted.rooms && extracted.rooms.length > 0) {
                                          setNewPropRooms(extracted.rooms);
                                        }
                                        if (extracted.detectedNotes && extracted.detectedNotes.length > 0) {
                                          setNewPropNotes((prev) => {
                                            const added = extracted.detectedNotes.join('. ');
                                            return prev ? `${prev} | ${added}` : added;
                                          });
                                        }

                                        setFloorplanAiSummary(
                                          isPt
                                            ? `✓ Planta processada: ${extracted.projectName || file.name} (${extracted.rooms.length} divisões identificadas, ${extracted.totalSize} ${extracted.sizeUnit}, Moeda: ${extracted.currency})`
                                            : `✓ Blueprint processed: ${extracted.projectName || file.name} (${extracted.rooms.length} rooms mapped, ${extracted.totalSize} ${extracted.sizeUnit}, Currency: ${extracted.currency})`
                                        );
                                      })
                                      .catch((err) => {
                                        console.warn('Floorplan processing error:', err);
                                      })
                                      .finally(() => {
                                        setIsScanningFloorplan(false);
                                      });
                                  }
                                }}
                                className="text-xs text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                              />
                              <p className="text-2xs text-slate-400 mt-1">
                                {isPt
                                  ? 'Carregue planta arquitetónica (PDF ou imagem). O sistema extrairá automaticamente divisões, área, morada e especificações.'
                                  : 'Upload architectural floorplan (PDF or image). The system will automatically extract rooms, area, address, and specs.'}
                              </p>
                            </div>
                          )}

                          {/* Scanner Loading State */}
                          {isScanningFloorplan && (
                            <div className="flex items-center gap-2 px-3 py-2 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-700 animate-pulse">
                              <Sparkles className="w-4 h-4 text-blue-600 animate-spin" />
                              <span>
                                {isPt
                                  ? 'A processar planta arquitetónica e extrair divisões e especificações...'
                                  : 'Processing architectural floorplan and extracting rooms, area, and specs...'}
                              </span>
                            </div>
                          )}

                          {/* Scanner Success Banner */}
                          {floorplanAiSummary && (
                            <div className="flex items-center justify-between gap-2 px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800">
                              <div className="flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                <span className="font-medium">{floorplanAiSummary}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => setFloorplanAiSummary(null)}
                                className="text-2xs text-emerald-600 hover:text-emerald-800"
                              >
                                ✕
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Architectural Notes & Specs */}
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            {isPt ? 'Notas Técnicas & Especificações da Planta' : 'Architectural Notes & Blueprint Specs'}
                          </label>
                          <textarea
                            value={newPropNotes}
                            onChange={(e) => setNewPropNotes(e.target.value)}
                            placeholder={
                              isPt
                                ? 'Notas extraídas da planta, alvenaria estrutural, forro de gesso, climatização...'
                                : 'Notes extracted from floorplan, structural system, ceiling, HVAC...'
                            }
                            rows={2}
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 placeholder:text-slate-400 font-medium"
                          />
                        </div>

                        {/* Room Management */}
                        <div className="p-3.5 bg-white rounded-xl border border-slate-200/90 space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                              <h6 className="text-xs font-bold text-slate-800">
                                {isPt ? 'Divisões da Propriedade' : 'Configured Property Rooms'} ({newPropRooms.length})
                              </h6>
                              <p className="text-2xs text-slate-500">
                                {isPt
                                  ? 'Defina as divisões para atribuição de tarefas e cálculo do cronograma.'
                                  : 'Rooms will be available to assign tasks and compute trade durations.'}
                              </p>
                            </div>

                            {/* Preset Buttons */}
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setNewPropRooms([
                                    { id: `r-${Date.now()}-1`, name: 'Master Bedroom', namePt: 'Quarto Principal', floor: '1st' },
                                    { id: `r-${Date.now()}-2`, name: 'Master En-Suite', namePt: 'Suíte Principal', floor: '1st' },
                                    { id: `r-${Date.now()}-3`, name: 'Bedroom 2', namePt: 'Quarto 2', floor: '1st' },
                                    { id: `r-${Date.now()}-4`, name: 'Kitchen & Island', namePt: 'Cozinha e Ilha', floor: 'Ground' },
                                    { id: `r-${Date.now()}-5`, name: 'Living Room', namePt: 'Sala de Estar', floor: 'Ground' },
                                    { id: `r-${Date.now()}-6`, name: 'Dining Room', namePt: 'Sala de Jantar', floor: 'Ground' },
                                    { id: `r-${Date.now()}-7`, name: 'Powder Room', namePt: 'Lavabo Social', floor: 'Ground' },
                                    { id: `r-${Date.now()}-8`, name: 'Home Office', namePt: 'Escritório', floor: 'Ground' },
                                    { id: `r-${Date.now()}-9`, name: 'Utility & Laundry', namePt: 'Lavandaria', floor: 'Ground' },
                                  ]);
                                }}
                                className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-2xs font-semibold"
                              >
                                {isPt ? 'Predefinir Villa (9)' : 'Preset Villa (9)'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setNewPropRooms([
                                    { id: `r-${Date.now()}-1`, name: 'Living & Dining', namePt: 'Sala de Estar e Jantar', floor: 'Piso 1' },
                                    { id: `r-${Date.now()}-2`, name: 'Kitchen', namePt: 'Cozinha', floor: 'Piso 1' },
                                    { id: `r-${Date.now()}-3`, name: 'Master Suite', namePt: 'Suíte Principal', floor: 'Piso 1' },
                                    { id: `r-${Date.now()}-4`, name: 'Guest Bedroom', namePt: 'Quarto', floor: 'Piso 1' },
                                    { id: `r-${Date.now()}-5`, name: 'Bathroom', namePt: 'Banheiro Social', floor: 'Piso 1' },
                                  ]);
                                }}
                                className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-2xs font-semibold"
                              >
                                {isPt ? 'Predefinir Apartamento (5)' : 'Preset Apt (5)'}
                              </button>
                            </div>
                          </div>

                          {/* Add Single Room Bar */}
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={newRoomName}
                              onChange={(e) => setNewRoomName(e.target.value)}
                              placeholder={isPt ? "ex: Adega de Vinho, Terraço..." : "e.g. Wine Cellar, Terrace, Gym..."}
                              className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs bg-white text-slate-900 placeholder:text-slate-400 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!newRoomName.trim()) return;
                                const rName = newRoomName.trim();
                                setNewPropRooms((prev) => [
                                  ...prev,
                                  {
                                    id: `r-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
                                    name: rName,
                                    namePt: rName,
                                  },
                                ]);
                                setNewRoomName('');
                              }}
                              className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                            >
                              {isPt ? '+ Divisão' : '+ Add Room'}
                            </button>
                          </div>

                          {/* Room Chips */}
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {newPropRooms.map((room) => (
                              <span
                                key={room.id}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200"
                              >
                                <span>{isPt ? room.namePt : room.name}</span>
                                <button
                                  type="button"
                                  onClick={() => setNewPropRooms((prev) => prev.filter((r) => r.id !== room.id))}
                                  className="text-slate-400 hover:text-rose-600 text-sm font-bold leading-none"
                                >
                                  ×
                                </button>
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div>
                            <span className="text-2xs text-slate-400">Settings</span>
                          </div>
                          {!editingProperty && (
                            <div className="flex items-center pt-1">
                              <label className="flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
                                <input
                                  type="checkbox"
                                  checked={cloneTemplate}
                                  onChange={(e) => setCloneTemplate(e.target.checked)}
                                  className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                                />
                                <span>
                                  {isPt
                                    ? 'Clonar modelo padrão de 146 tarefas e trades'
                                    : 'Clone standard 146-task schedule template'}
                                </span>
                              </label>
                            </div>
                          )}
                        </div>

                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                          <button
                            type="button"
                            onClick={() => {
                              setShowAddProperty(false);
                              setEditingProperty(null);
                            }}
                            className="px-3.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            {t('cancel')}
                          </button>
                          <button
                            type="submit"
                            className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{editingProperty ? t('save') : (isPt ? 'Criar Propriedade' : 'Create Property')}</span>
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Properties List Cards */}
                    <div className="space-y-3">
                      {properties.length === 0 && !showAddProperty && (
                        <div className="p-8 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 space-y-3">
                          <Building className="w-10 h-10 text-slate-400 mx-auto" />
                          <div className="space-y-1">
                            <h5 className="text-sm font-bold text-slate-900 dark:text-white">
                              {isPt ? 'Nenhuma propriedade registada' : 'No properties registered yet'}
                            </h5>
                            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                              {isPt
                                ? 'Comece por criar uma nova obra ou carregue os projetos padrão de demonstração.'
                                : 'Start by adding a new renovation property from scratch or load the default sample projects.'}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProperty(null);
                                setShowAddProperty(true);
                              }}
                              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs flex items-center gap-1.5"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>{isPt ? 'Criar Nova Propriedade' : 'Add New Property'}</span>
                            </button>
                            {onLoadDefaultEntries && (
                              <button
                                type="button"
                                onClick={handleLoadDefaults}
                                disabled={isLoadingDefaults}
                                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-xs flex items-center gap-1.5"
                              >
                                <Database className="w-3.5 h-3.5 text-blue-600" />
                                <span>{isPt ? 'Carregar Entradas Padrão' : 'Load Default Entries'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {properties.map((prop) => {
                        const isActive = prop.id === activePropertyId;

                        return (
                          <div
                            key={prop.id}
                            className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                              isActive
                                ? 'border-blue-500 bg-blue-50/30 ring-1 ring-blue-500/20'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <h5 className="text-sm font-bold text-slate-900 truncate">
                                  {prop.projectName}
                                </h5>
                                {isActive && (
                                  <span className="px-2 py-0.5 rounded text-2xs font-bold bg-blue-600 text-white">
                                    ACTIVE
                                  </span>
                                )}
                                {prop.isDefault && (
                                  <span className="px-2 py-0.5 rounded text-2xs font-semibold bg-slate-100 text-slate-600">
                                    DEFAULT
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-500 flex items-center gap-1.5 truncate">
                                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span>{prop.projectAddress}</span>
                              </p>
                              <p className="text-2xs text-slate-400 flex items-center gap-3">
                                <span>Client: <strong className="text-slate-600">{prop.clientName}</strong></span>
                                <span>•</span>
                                <span>Currency: <strong className="text-slate-600">{prop.currency} ({prop.currencySymbol})</strong></span>
                              </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {!isActive && (
                                <button
                                  onClick={() => onSelectProperty(prop.id)}
                                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-blue-600 hover:text-white text-slate-700 text-xs font-semibold transition-all"
                                >
                                  {isPt ? 'Mudar para Esta' : 'Switch To'}
                                </button>
                              )}

                              <button
                                onClick={() => handleStartEdit(prop)}
                                className="p-2 rounded-xl text-slate-400 hover:text-blue-600 hover:bg-slate-100 transition-colors"
                                title="Edit Property"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>

                              <button
                                onClick={() => handleDeleteProperty(prop.id)}
                                className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                title={isPt ? 'Eliminar Propriedade' : 'Delete Property'}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* TAB 2: GENERAL SETTINGS & PASSKEY */}
                {activeTab === 'general' && (
                  <form onSubmit={handleSaveSettings} className="space-y-5 max-w-xl">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">
                        {isPt ? 'Configuração do Perfil e Segurança' : 'System Profile & Passkey Configuration'}
                      </h4>
                      <p className="text-xs text-slate-500">
                        {isPt
                          ? 'Altere o nome da empresa e o código PIN mestre de acesso administrativo.'
                          : 'Modify company profile name and change the master admin access PIN.'}
                      </p>
                    </div>

                    {settingsSuccess && (
                      <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex items-center gap-2">
                        <Check className="w-4 h-4" />
                        <span>{settingsSuccess}</span>
                      </div>
                    )}

                    <div className="space-y-4 text-xs">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          {isPt ? 'Nome da Empresa / Gabinete' : 'Company / Studio Name'}
                        </label>
                        <input
                          type="text"
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-white text-slate-900"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          {isPt ? 'Moeda Padrão para Novos Projetos' : 'Default Currency for New Projects'}
                        </label>
                        <select
                          value={adminSettings.defaultCurrency}
                          onChange={(e) => {
                            const curr = e.target.value;
                            let sym = '€';
                            if (curr === 'BRL') sym = 'R$';
                            else if (curr === 'GBP') sym = '£';
                            else if (curr === 'USD') sym = '$';
                            onAdminSettingsUpdated({
                              ...adminSettings,
                              defaultCurrency: curr,
                              defaultCurrencySymbol: sym,
                            });
                          }}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none bg-white text-slate-900"
                        >
                          <option value="EUR">EUR (€)</option>
                          <option value="BRL">BRL (R$)</option>
                          <option value="GBP">GBP (£)</option>
                          <option value="USD">USD ($)</option>
                        </select>
                      </div>

                      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                        <label className="block font-bold text-slate-900">
                          {isPt ? 'Código PIN de Administrador (Passkey)' : 'Master Admin Access PIN (Passkey)'}
                        </label>
                        <p className="text-2xs text-slate-500">
                          {isPt
                            ? 'Este código bloqueia e protege as definições e criação de novas obras.'
                            : 'This code protects property creation, deletion, and system preferences.'}
                        </p>
                        <input
                          type="text"
                          value={newAdminCode}
                          onChange={(e) => setNewAdminCode(e.target.value)}
                          className="w-48 font-mono text-sm font-bold tracking-widest rounded-xl border border-slate-300 px-3 py-2 bg-white text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                      </div>
                    </div>

                    <div className="pt-3">
                      <button
                        type="submit"
                        className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-xs flex items-center gap-1.5 transition-all"
                      >
                        <Check className="w-4 h-4" />
                        <span>{isPt ? 'Guardar Definições' : 'Save System Settings'}</span>
                      </button>
                    </div>

                    {/* SECTION: DEFAULT SAMPLE ENTRIES & RESET */}
                    <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-700 space-y-3">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          <Database className="w-4 h-4 text-blue-600" />
                          <span>{isPt ? 'Entradas Predefinidas e Demonstração' : 'Default Entries & Sample Data'}</span>
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {isPt
                            ? 'Carregue as 4 obras padrão de demonstração (Villa Bellatrix, Mirante da Guanabara, Ciata Residencial e Ribeira Duplex) e as 146 tarefas completas de especialidades.'
                            : 'Load standard demo renovation properties (Villa Bellatrix, Mirante da Guanabara, Ciata Residencial, Ribeira Duplex) and all 146 trade schedule tasks.'}
                        </p>
                      </div>

                      <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
                        <div className="flex flex-wrap items-center gap-3">
                          {onLoadDefaultEntries && (
                            <button
                              type="button"
                              onClick={handleLoadDefaults}
                              disabled={isLoadingDefaults}
                              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-all"
                            >
                              <RotateCcw className={`w-3.5 h-3.5 ${isLoadingDefaults ? 'animate-spin' : ''}`} />
                              <span>{isPt ? 'Carregar Entradas Padrão' : 'Load Default Entries'}</span>
                            </button>
                          )}

                          {onClearAllEntries && properties.length > 0 && (
                            <button
                              type="button"
                              onClick={handleClearEntries}
                              className="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-slate-200 dark:border-slate-700 text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-all"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{isPt ? 'Limpar Todas as Entradas' : 'Clear All Entries'}</span>
                            </button>
                          )}
                        </div>
                        <p className="text-2xs text-slate-400">
                          {isPt
                            ? 'Ao iniciar a aplicação, as entradas padrão não são carregadas automaticamente. Use esta opção a qualquer momento para carregar os dados de exemplo.'
                            : 'When starting the app, default entries are not loaded automatically. Use this option anytime to load the sample renovation data.'}
                        </p>
                      </div>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
