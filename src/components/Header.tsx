import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  CalendarDays,
  Calendar,
  RotateCcw,
  Cloud,
  Building2,
  Globe,
  Lock,
  Unlock,
  Shield,
  ChevronDown,
  Sun,
  Moon,
  Sliders,
  Settings,
  Receipt,
  KeyRound,
} from 'lucide-react';
import { Property } from '../types';

interface HeaderProps {
  currentView: 'dashboard' | 'schedules' | 'plan' | 'invoices' | 'rentals';
  onViewChange: (view: 'dashboard' | 'schedules' | 'plan' | 'invoices' | 'rentals') => void;
  onResetSeed: () => void;
  isResetting?: boolean;
  properties: Property[];
  activePropertyId: string;
  onSelectProperty: (propertyId: string) => void;
  isAdminUnlocked: boolean;
  onOpenAdmin: () => void;
  isDarkMode?: boolean;
  onToggleDarkMode?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentView,
  onViewChange,
  onResetSeed,
  isResetting = false,
  properties,
  activePropertyId,
  onSelectProperty,
  isAdminUnlocked,
  onOpenAdmin,
  isDarkMode = false,
  onToggleDarkMode,
}) => {
  const { t, i18n } = useTranslation();

  const toggleLanguage = () => {
    const nextLang = i18n.language.startsWith('pt') ? 'en' : 'pt';
    i18n.changeLanguage(nextLang);
  };

  const isPt = i18n.language.startsWith('pt');
  const activeProperty = properties.find((p) => p.id === activePropertyId) || properties[0];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-2 sm:gap-4">
          {/* Logo & Property Dropdown Selector */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white shadow-md shadow-blue-500/20 shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900 tracking-tight text-base sm:text-lg">
                  CSHabitat
                </span>
                <span className="hidden lg:inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
                  {t('renovationHub')}
                </span>
              </div>

              {/* Multi-Property Switcher Dropdown */}
              {properties.length > 0 ? (
                <div className="relative flex items-center gap-1.5 mt-0.5">
                  <select
                    value={activePropertyId}
                    onChange={(e) => onSelectProperty(e.target.value)}
                    className="text-xs font-bold text-slate-800 dark:text-slate-200 bg-transparent hover:text-blue-700 cursor-pointer focus:outline-none truncate max-w-[160px] sm:max-w-xs"
                    title="Switch Property"
                  >
                    {properties.map((p) => (
                      <option key={p.id} value={p.id} className="dark:bg-slate-800 dark:text-slate-200">
                        {p.projectName}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3 h-3 text-slate-400 pointer-events-none -ml-1 shrink-0" />
                </div>
              ) : (
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-2xs sm:text-xs text-slate-400 dark:text-slate-500 italic">
                    {isPt ? 'Sem propriedades' : 'No properties'}
                  </span>
                  <button
                    onClick={onOpenAdmin}
                    className="text-2xs sm:text-xs font-semibold text-blue-600 hover:text-blue-500 hover:underline"
                  >
                    + {isPt ? 'Adicionar' : 'Add'}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Navigation Tabs (Dashboard vs Schedules) */}
          <nav className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/80 shrink-0">
            <button
              onClick={() => onViewChange('dashboard')}
              className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                currentView === 'dashboard'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              <span className="hidden sm:inline">{t('dashboard')}</span>
              <span className="sm:hidden">Hub</span>
            </button>
            <button
              onClick={() => onViewChange('schedules')}
              className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                currentView === 'schedules'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarDays className="w-4 h-4" />
              <span className="hidden sm:inline">{t('schedules')}</span>
              <span className="sm:hidden">Trades</span>
            </button>
            <button
              onClick={() => onViewChange('plan')}
              className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                currentView === 'plan'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Calendar className="w-4 h-4" />
              <span className="hidden sm:inline">{isPt ? 'Cronograma' : 'Project Plan'}</span>
              <span className="sm:hidden">Plan</span>
            </button>
            <button
              onClick={() => onViewChange('invoices')}
              className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                currentView === 'invoices'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Receipt className="w-4 h-4" />
              <span className="hidden sm:inline">{isPt ? 'Recibos & Faturas' : 'Invoices & Receipts'}</span>
              <span className="sm:hidden">{isPt ? 'Recibos' : 'Invoices'}</span>
            </button>
            <button
              onClick={() => onViewChange('rentals')}
              className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                currentView === 'rentals'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <KeyRound className="w-4 h-4" />
              <span className="hidden sm:inline">{isPt ? 'Gestão de Imóveis' : 'Property Management'}</span>
              <span className="sm:hidden">{isPt ? 'Gestão' : 'Rentals'}</span>
            </button>
          </nav>

          {/* Right actions: Admin Mode Button, Language Switcher, Reset */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            {/* Settings & Admin Mode Button */}
            <button
              onClick={onOpenAdmin}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                isAdminUnlocked
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300 shadow-xs hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
              title={isAdminUnlocked ? (isPt ? 'Definições do Sistema (Admin Desbloqueado)' : 'Settings & Admin Unlocked') : (isPt ? 'Definições do Sistema' : 'System Settings')}
            >
              <Sliders className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span className="hidden md:inline">{isPt ? 'Definições' : 'Settings'}</span>
            </button>

            {/* Dark Mode Toggle */}
            {onToggleDarkMode && (
              <button
                onClick={onToggleDarkMode}
                className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition-colors shadow-2xs"
                title={isDarkMode ? (isPt ? 'Modo Claro' : 'Light Mode') : (isPt ? 'Modo Escuro' : 'Dark Mode')}
                aria-label="Toggle Dark Mode"
              >
                {isDarkMode ? (
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-slate-600" />
                )}
              </button>
            )}

            {/* Language Switcher */}
            <button
              onClick={toggleLanguage}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs sm:text-sm font-medium text-slate-700 transition-colors shadow-2xs"
              title={isPt ? 'Mudar para Inglês' : 'Switch to Portuguese'}
            >
              <Globe className="w-3.5 h-3.5 text-slate-500" />
              <span className="font-semibold">{isPt ? 'PT' : 'EN'}</span>
            </button>

            {/* Reset to Seed Data */}
            <button
              onClick={onResetSeed}
              disabled={isResetting}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors"
              title={t('resetSeed')}
            >
              <RotateCcw className={`w-3.5 h-3.5 ${isResetting ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
