import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  CalendarDays,
  Calendar,
  RotateCcw,
  Building2,
  Globe,
  ChevronDown,
  Sun,
  Moon,
  Sliders,
  Receipt,
  KeyRound,
  LogOut,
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
  userName?: string;
  onLogout?: () => void;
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
  userName,
  onLogout,
}) => {
  const { t, i18n } = useTranslation();

  const toggleLanguage = () => {
    const nextLang = i18n.language.startsWith('pt') ? 'en' : 'pt';
    i18n.changeLanguage(nextLang);
  };

  const isPt = i18n.language.startsWith('pt');

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between min-h-16 py-1.5 gap-3">
          {/* Logo & Property Dropdown Selector */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white shadow-md shadow-blue-500/20 shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="flex flex-col justify-center">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900 tracking-tight text-base sm:text-lg leading-tight whitespace-nowrap">
                  CSHabitat
                </span>
                <span className="hidden xl:inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200 whitespace-nowrap shrink-0">
                  {t('renovationHub')}
                </span>
              </div>

              {/* Multi-Property Switcher Dropdown */}
              {properties.length > 0 ? (
                <div className="relative inline-flex items-center mt-0.5 max-w-[150px] sm:max-w-[200px] xl:max-w-[240px]">
                  <select
                    value={activePropertyId}
                    onChange={(e) => onSelectProperty(e.target.value)}
                    className="appearance-none w-full text-xs font-semibold text-slate-700 bg-transparent hover:text-blue-700 cursor-pointer focus:outline-none truncate pr-5 py-0.5 leading-tight"
                    title="Switch Property"
                  >
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.projectName}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute right-0.5 top-1/2 -translate-y-1/2 shrink-0" />
                </div>
              ) : (
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-2xs sm:text-xs text-slate-400 italic whitespace-nowrap">
                    {isPt ? 'Sem propriedades' : 'No properties'}
                  </span>
                  <button
                    onClick={onOpenAdmin}
                    className="text-2xs sm:text-xs font-semibold text-blue-600 hover:text-blue-500 hover:underline whitespace-nowrap"
                  >
                    + {isPt ? 'Adicionar' : 'Add'}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Navigation Tabs (Two-line compact titles) */}
          <nav className="flex items-stretch gap-0.5 p-1 bg-slate-100 rounded-xl border border-slate-200/80 shrink-0">
            <button
              onClick={() => onViewChange('dashboard')}
              className={`flex items-center gap-2 px-2.5 lg:px-3 py-1.5 rounded-lg text-xs font-semibold leading-tight transition-all ${
                currentView === 'dashboard'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title={t('dashboard')}
            >
              <LayoutDashboard className="w-4 h-4 shrink-0" />
              <span className="hidden md:flex flex-col text-left leading-[1.15]">
                <span>{t('dashboard')}</span>
              </span>
            </button>
            <button
              onClick={() => onViewChange('schedules')}
              className={`flex items-center gap-2 px-2.5 lg:px-3 py-1.5 rounded-lg text-xs font-semibold leading-tight transition-all ${
                currentView === 'schedules'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title={t('schedules')}
            >
              <CalendarDays className="w-4 h-4 shrink-0" />
              <span className="hidden md:flex flex-col text-left leading-[1.15]">
                <span>{isPt ? 'Mapas de' : 'Trade'}</span>
                <span>{isPt ? 'Trabalhos' : 'Schedules'}</span>
              </span>
            </button>
            <button
              onClick={() => onViewChange('plan')}
              className={`flex items-center gap-2 px-2.5 lg:px-3 py-1.5 rounded-lg text-xs font-semibold leading-tight transition-all ${
                currentView === 'plan'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title={isPt ? 'Cronograma' : 'Project Plan'}
            >
              <Calendar className="w-4 h-4 shrink-0" />
              <span className="hidden md:flex flex-col text-left leading-[1.15]">
                <span>{isPt ? 'Plano de' : 'Project'}</span>
                <span>{isPt ? 'Projeto' : 'Plan'}</span>
              </span>
            </button>
            <button
              onClick={() => onViewChange('invoices')}
              className={`flex items-center gap-2 px-2.5 lg:px-3 py-1.5 rounded-lg text-xs font-semibold leading-tight transition-all ${
                currentView === 'invoices'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title={isPt ? 'Recibos & Faturas' : 'Invoices & Receipts'}
            >
              <Receipt className="w-4 h-4 shrink-0" />
              <span className="hidden md:flex flex-col text-left leading-[1.15]">
                <span>{isPt ? 'Recibos &' : 'Invoices &'}</span>
                <span>{isPt ? 'Faturas' : 'Receipts'}</span>
              </span>
            </button>
            <button
              onClick={() => onViewChange('rentals')}
              className={`flex items-center gap-2 px-2.5 lg:px-3 py-1.5 rounded-lg text-xs font-semibold leading-tight transition-all ${
                currentView === 'rentals'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title={isPt ? 'Gestão de Imóveis' : 'Property Management'}
            >
              <KeyRound className="w-4 h-4 shrink-0" />
              <span className="hidden md:flex flex-col text-left leading-[1.15]">
                <span>{isPt ? 'Gestão de' : 'Property'}</span>
                <span>{isPt ? 'Imóveis' : 'Management'}</span>
              </span>
            </button>
          </nav>

          {/* Right actions: Settings, Dark Mode, Language Switcher, Reset */}
          <div className="flex items-center gap-1.5 shrink-0">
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

            {/* Sign Out */}
            {onLogout && (
              <button
                onClick={onLogout}
                className="p-2 rounded-xl text-slate-500 hover:text-red-600 hover:bg-red-50 border border-slate-200 transition-colors"
                title={
                  userName
                    ? isPt
                      ? `Terminar sessão (${userName})`
                      : `Sign out (${userName})`
                    : isPt
                    ? 'Terminar sessão'
                    : 'Sign out'
                }
                aria-label="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
