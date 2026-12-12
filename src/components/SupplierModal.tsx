import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  X,
  Plus,
  Trash2,
  Check,
  Truck,
  AlertCircle,
  Search,
  Building2,
  Landmark,
  Phone,
  Copy,
  CheckCircle2,
  CreditCard,
} from 'lucide-react';
import {
  getSupplierProfiles,
  saveSupplierProfile,
  deleteSupplierProfile,
  BRAZILIAN_BANKS,
  BRAZILIAN_STATES,
} from '../services/supplierService';
import { Task, SupplierProfile } from '../types';

interface SupplierModalProps {
  isOpen: boolean;
  onClose: () => void;
  tasks?: Task[];
  onSelectSupplier?: (supplierName: string) => void;
  selectedSupplier?: string;
}

const createEmptyProfile = (): SupplierProfile => ({
  id: '',
  name: '',
  razaoSocial: '',
  documentType: 'CNPJ',
  cpfCnpj: '',
  inscricaoEstadual: '',
  inscricaoMunicipal: '',
  tradeCategory: '',
  contactName: '',
  phone: '',
  email: '',
  cep: '',
  address: '',
  city: '',
  state: 'RJ',
  bankDetails: {
    bankCode: '',
    bankName: '',
    agency: '',
    accountNumber: '',
    accountType: 'corrente',
    pixKeyType: 'cnpj',
    pixKey: '',
    accountHolderName: '',
    accountHolderCpfCnpj: '',
  },
  notes: '',
});

export const SupplierModal: React.FC<SupplierModalProps> = ({
  isOpen,
  onClose,
  tasks,
  onSelectSupplier,
  selectedSupplier,
}) => {
  const { i18n } = useTranslation();
  const isPt = i18n.language.startsWith('pt');

  const [profiles, setProfiles] = useState<SupplierProfile[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeProfileName, setActiveProfileName] = useState<string | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [formState, setFormState] = useState<SupplierProfile>(createEmptyProfile());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copiedPix, setCopiedPix] = useState(false);

  const loadIntoForm = (profile: SupplierProfile) => {
    setFormState({
      ...createEmptyProfile(),
      ...profile,
      bankDetails: {
        ...createEmptyProfile().bankDetails,
        ...(profile.bankDetails || {}),
      },
    });
  };

  useEffect(() => {
    if (!isOpen) return;
    const loaded = getSupplierProfiles(tasks);
    setProfiles(loaded);
    setErrorMsg(null);
    setSuccessMsg(null);
    setSearchQuery('');

    const target =
      (selectedSupplier &&
        loaded.find((p) => p.name.toLowerCase() === selectedSupplier.toLowerCase())) ||
      loaded[0];

    if (target) {
      setIsCreatingNew(false);
      setActiveProfileName(target.name);
      loadIntoForm(target);
    } else {
      setIsCreatingNew(true);
      setActiveProfileName(null);
      setFormState(createEmptyProfile());
    }
  }, [isOpen, tasks, selectedSupplier]);

  useEffect(() => {
    const handleUpdate = () => {
      if (isOpen) {
        setProfiles(getSupplierProfiles(tasks));
      }
    };
    window.addEventListener('cshabitat_suppliers_updated', handleUpdate);
    return () => window.removeEventListener('cshabitat_suppliers_updated', handleUpdate);
  }, [isOpen, tasks]);

  const filteredProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.razaoSocial || '').toLowerCase().includes(q) ||
        (p.cpfCnpj || '').toLowerCase().includes(q) ||
        (p.tradeCategory || '').toLowerCase().includes(q) ||
        (p.bankDetails?.pixKey || '').toLowerCase().includes(q)
    );
  }, [profiles, searchQuery]);

  if (!isOpen) return null;

  const handleSelectFromList = (profile: SupplierProfile) => {
    setIsCreatingNew(false);
    setActiveProfileName(profile.name);
    loadIntoForm(profile);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleStartNew = () => {
    setIsCreatingNew(true);
    setActiveProfileName(null);
    setFormState(createEmptyProfile());
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const updateField = <K extends keyof SupplierProfile>(key: K, value: SupplierProfile[K]) => {
    setFormState((prev) => ({ ...prev, [key]: value }));
  };

  const updateBankField = (key: string, value: string) => {
    setFormState((prev) => ({
      ...prev,
      bankDetails: {
        ...(prev.bankDetails || {}),
        [key]: value,
      },
    }));
  };

  const handleBankCodeChange = (code: string) => {
    const match = BRAZILIAN_BANKS.find((b) => b.code === code);
    setFormState((prev) => ({
      ...prev,
      bankDetails: {
        ...(prev.bankDetails || {}),
        bankCode: code,
        bankName: match ? match.name : prev.bankDetails?.bankName || '',
      },
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const result = saveSupplierProfile(
      formState,
      tasks,
      isCreatingNew ? undefined : activeProfileName || undefined
    );

    if (!result.success || !result.profile) {
      setErrorMsg(
        result.error === 'Another supplier with this name already exists'
          ? isPt
            ? 'Já existe outro fornecedor com este nome.'
            : 'Another supplier with this name already exists.'
          : result.error || (isPt ? 'Nome inválido' : 'Invalid supplier name')
      );
      return;
    }

    setProfiles(result.profiles);
    setIsCreatingNew(false);
    setActiveProfileName(result.profile.name);
    loadIntoForm(result.profile);
    setSuccessMsg(isPt ? 'Fornecedor guardado com sucesso!' : 'Supplier details saved successfully!');
    setTimeout(() => setSuccessMsg(null), 3000);

    if (onSelectSupplier) {
      onSelectSupplier(result.profile.name);
    }
  };

  const handleDelete = () => {
    if (!activeProfileName) return;
    const confirmText = isPt
      ? `Tem a certeza que deseja remover "${activeProfileName}" da lista de fornecedores?`
      : `Are you sure you want to remove "${activeProfileName}" from the supplier directory?`;
    if (!window.confirm(confirmText)) return;

    const remaining = deleteSupplierProfile(activeProfileName, tasks);
    setProfiles(remaining);
    if (remaining.length > 0) {
      setIsCreatingNew(false);
      setActiveProfileName(remaining[0].name);
      loadIntoForm(remaining[0]);
    } else {
      handleStartNew();
    }
  };

  const handleCopyPix = async () => {
    const pix = formState.bankDetails?.pixKey?.trim();
    if (!pix) return;
    try {
      await navigator.clipboard.writeText(pix);
      setCopiedPix(true);
      setTimeout(() => setCopiedPix(false), 2000);
    } catch {
      // ignore clipboard fallback
    }
  };

  const inputClass =
    'w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white text-slate-900 placeholder:text-slate-400 font-medium';

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-screen items-center justify-center p-4 text-center sm:p-0">
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
          onClick={onClose}
        />

        {/* Modal Window */}
        <div className="relative transform overflow-hidden rounded-3xl bg-white text-slate-900 text-left shadow-2xl transition-all sm:my-6 sm:w-full sm:max-w-5xl border border-slate-200/90 animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50/80 shrink-0">
            <div className="flex items-center gap-3 min-w-0 pr-2">
              <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                <Truck className="w-4.5 h-4.5" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                  {isPt ? 'Diretório de Fornecedores & Dados Bancários (Brasil)' : 'Suppliers Directory & Brazilian Bank Details'}
                </h3>
                <p className="text-2xs text-slate-500">
                  {isPt
                    ? 'Gerencie CNPJ/CPF, Inscrição Estadual/Municipal, contato, endereço, banco e chave PIX.'
                    : 'Manage CNPJ/CPF, IE/IM tax IDs, contact info, address, Brazilian bank account, and PIX keys.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors"
              title={isPt ? 'Fechar' : 'Close'}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body: 2-Pane Master-Detail */}
          <div className="flex-1 overflow-hidden flex flex-col md:flex-row min-h-0">
            {/* Left Sidebar: Suppliers List */}
            <div className="w-full md:w-72 lg:w-80 border-b md:border-b-0 md:border-r border-slate-200 bg-slate-50/60 flex flex-col shrink-0 max-h-56 md:max-h-none">
              <div className="p-3 border-b border-slate-200/80 space-y-2">
                <button
                  type="button"
                  onClick={handleStartNew}
                  className="w-full py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isPt ? 'Novo Fornecedor' : 'Add New Supplier'}</span>
                </button>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={isPt ? 'Buscar nome, CNPJ, PIX...' : 'Search name, CNPJ, PIX...'}
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {filteredProfiles.length === 0 ? (
                  <p className="text-center text-xs text-slate-400 italic py-6">
                    {isPt ? 'Nenhum fornecedor encontrado.' : 'No matching suppliers.'}
                  </p>
                ) : (
                  filteredProfiles.map((prof) => {
                    const isActive = !isCreatingNew && activeProfileName === prof.name;
                    const hasBank = Boolean(prof.bankDetails?.bankCode || prof.bankDetails?.accountNumber);
                    const hasPix = Boolean(prof.bankDetails?.pixKey);

                    return (
                      <button
                        key={prof.id || prof.name}
                        type="button"
                        onClick={() => handleSelectFromList(prof)}
                        className={`w-full text-left p-2.5 rounded-xl border transition-all ${
                          isActive
                            ? 'bg-white border-blue-400 ring-1 ring-blue-500/20 shadow-2xs'
                            : 'bg-transparent border-transparent hover:bg-white hover:border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-bold text-slate-900 truncate">{prof.name}</span>
                          <div className="flex items-center gap-1 shrink-0">
                            {hasPix && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-bold">
                                PIX
                              </span>
                            )}
                            {hasBank && (
                              <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[9px] font-bold">
                                {prof.bankDetails?.bankCode || 'BR'}
                              </span>
                            )}
                          </div>
                        </div>
                        {(prof.cpfCnpj || prof.tradeCategory) && (
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-500 mt-0.5 truncate">
                            {prof.tradeCategory && (
                              <span className="font-medium text-indigo-600">{prof.tradeCategory}</span>
                            )}
                            {prof.tradeCategory && prof.cpfCnpj && <span>•</span>}
                            {prof.cpfCnpj && <span className="font-mono">{prof.cpfCnpj}</span>}
                          </div>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right Detail Form */}
            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
              {/* Alerts */}
              {errorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                  <span className="flex-1">{errorMsg}</span>
                </div>
              )}
              {successMsg && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span className="flex-1 font-semibold">{successMsg}</span>
                </div>
              )}

              {/* Section 1: Company & Fiscal Details (Dados Fiscais) */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                  <Building2 className="w-4 h-4 text-blue-600" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    {isPt ? '1. Dados da Empresa e Fiscais (Brasil)' : '1. Company & Brazilian Fiscal Details'}
                  </h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-2xs font-bold text-slate-600 mb-1">
                      {isPt ? 'Nome Fantasia (Exibição) *' : 'Display Name / Nome Fantasia *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={formState.name}
                      onChange={(e) => updateField('name', e.target.value)}
                      placeholder={isPt ? 'ex: Marmoraria Guanabara' : 'e.g. Marmoraria Guanabara'}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-2xs font-bold text-slate-600 mb-1">
                      {isPt ? 'Razão Social (Nome Jurídico)' : 'Legal Name / Razão Social'}
                    </label>
                    <input
                      type="text"
                      value={formState.razaoSocial || ''}
                      onChange={(e) => updateField('razaoSocial', e.target.value)}
                      placeholder="ex: Marmoraria Guanabara Comércio e Serviços Ltda."
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-2xs font-bold text-slate-600 mb-1">
                      {isPt ? 'Tipo Pessoa' : 'Tax ID Type'}
                    </label>
                    <select
                      value={formState.documentType || 'CNPJ'}
                      onChange={(e) => updateField('documentType', e.target.value as 'CNPJ' | 'CPF')}
                      className={inputClass}
                    >
                      <option value="CNPJ">CNPJ (PJ)</option>
                      <option value="CPF">CPF (PF / Autônomo)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-2xs font-bold text-slate-600 mb-1">
                      {formState.documentType === 'CPF' ? 'CPF' : 'CNPJ'}
                    </label>
                    <input
                      type="text"
                      value={formState.cpfCnpj || ''}
                      onChange={(e) => updateField('cpfCnpj', e.target.value)}
                      placeholder={
                        formState.documentType === 'CPF' ? '000.000.000-00' : '00.000.000/0001-00'
                      }
                      className={`${inputClass} font-mono`}
                    />
                  </div>

                  <div>
                    <label className="block text-2xs font-bold text-slate-600 mb-1">
                      {isPt ? 'Inscrição Estadual (IE)' : 'State Tax ID (IE)'}
                    </label>
                    <input
                      type="text"
                      value={formState.inscricaoEstadual || ''}
                      onChange={(e) => updateField('inscricaoEstadual', e.target.value)}
                      placeholder={isPt ? 'Nº IE ou Isento' : 'IE # or Isento'}
                      className={`${inputClass} font-mono`}
                    />
                  </div>

                  <div>
                    <label className="block text-2xs font-bold text-slate-600 mb-1">
                      {isPt ? 'Inscrição Municipal (IM)' : 'Municipal Tax ID (IM)'}
                    </label>
                    <input
                      type="text"
                      value={formState.inscricaoMunicipal || ''}
                      onChange={(e) => updateField('inscricaoMunicipal', e.target.value)}
                      placeholder="NFS-e IM"
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-2xs font-bold text-slate-600 mb-1">
                    {isPt ? 'Especialidade / Ramo de Atividade' : 'Trade / Specialty'}
                  </label>
                  <input
                    type="text"
                    value={formState.tradeCategory || ''}
                    onChange={(e) => updateField('tradeCategory', e.target.value)}
                    placeholder={
                      isPt
                        ? 'ex: Marcenaria, Elétrica, Hidráulica, Gesso, Marmoraria, Ar Condicionado'
                        : 'e.g. Joinery, Electrical, Plumbing, Plastering, Stonework, HVAC'
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Section 2: Contact & Address */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                  <Phone className="w-4 h-4 text-indigo-600" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    {isPt ? '2. Contato e Endereço' : '2. Contact & Address'}
                  </h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-2xs font-bold text-slate-600 mb-1">
                      {isPt ? 'Pessoa de Contato' : 'Contact Person'}
                    </label>
                    <input
                      type="text"
                      value={formState.contactName || ''}
                      onChange={(e) => updateField('contactName', e.target.value)}
                      placeholder={isPt ? 'ex: Carlos Mendes' : 'e.g. Carlos Mendes'}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-2xs font-bold text-slate-600 mb-1">
                      {isPt ? 'Telefone / WhatsApp' : 'Phone / WhatsApp'}
                    </label>
                    <input
                      type="text"
                      value={formState.phone || ''}
                      onChange={(e) => updateField('phone', e.target.value)}
                      placeholder="+55 (21) 99999-0000"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-2xs font-bold text-slate-600 mb-1">E-mail</label>
                    <input
                      type="email"
                      value={formState.email || ''}
                      onChange={(e) => updateField('email', e.target.value)}
                      placeholder="contato@fornecedor.com.br"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
                  <div className="sm:col-span-1">
                    <label className="block text-2xs font-bold text-slate-600 mb-1">CEP</label>
                    <input
                      type="text"
                      value={formState.cep || ''}
                      onChange={(e) => updateField('cep', e.target.value)}
                      placeholder="20220-000"
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-2xs font-bold text-slate-600 mb-1">
                      {isPt ? 'Endereço (Rua, Nº, Bairro)' : 'Street Address & Neighborhood'}
                    </label>
                    <input
                      type="text"
                      value={formState.address || ''}
                      onChange={(e) => updateField('address', e.target.value)}
                      placeholder="Av. Cidade de Lima, 340 - Santo Cristo"
                      className={inputClass}
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <label className="block text-2xs font-bold text-slate-600 mb-1">
                      {isPt ? 'Cidade' : 'City'}
                    </label>
                    <input
                      type="text"
                      value={formState.city || ''}
                      onChange={(e) => updateField('city', e.target.value)}
                      placeholder="Rio de Janeiro"
                      className={inputClass}
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <label className="block text-2xs font-bold text-slate-600 mb-1">UF</label>
                    <select
                      value={formState.state || 'RJ'}
                      onChange={(e) => updateField('state', e.target.value)}
                      className={inputClass}
                    >
                      <option value="">--</option>
                      {BRAZILIAN_STATES.map((uf) => (
                        <option key={uf} value={uf}>
                          {uf}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Section 3: Brazilian Bank & PIX Details */}
              <div className="space-y-3 bg-slate-50/80 p-4 rounded-2xl border border-slate-200/90">
                <div className="flex items-center gap-2 border-b border-slate-200/80 pb-2">
                  <Landmark className="w-4 h-4 text-emerald-600" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                    {isPt ? '3. Dados Bancários & Chave PIX (Brasil)' : '3. Brazilian Bank Account & PIX Details'}
                  </h4>
                </div>

                {/* PIX Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-2xs font-bold text-slate-600 mb-1">
                      {isPt ? 'Tipo de Chave PIX' : 'PIX Key Type'}
                    </label>
                    <select
                      value={formState.bankDetails?.pixKeyType || 'cnpj'}
                      onChange={(e) => updateBankField('pixKeyType', e.target.value)}
                      className={inputClass}
                    >
                      <option value="cnpj">CNPJ</option>
                      <option value="cpf">CPF</option>
                      <option value="email">E-mail</option>
                      <option value="phone">{isPt ? 'Celular / Telefone' : 'Phone'}</option>
                      <option value="random">{isPt ? 'Chave Aleatória (EVP)' : 'Random Key (EVP)'}</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-2xs font-bold text-slate-600 mb-1">
                      {isPt ? 'Chave PIX' : 'PIX Key'}
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={formState.bankDetails?.pixKey || ''}
                        onChange={(e) => updateBankField('pixKey', e.target.value)}
                        placeholder={isPt ? 'Insira a chave PIX para pagamento rápido' : 'Enter PIX key for instant transfer'}
                        className={`${inputClass} font-mono`}
                      />
                      {formState.bankDetails?.pixKey && (
                        <button
                          type="button"
                          onClick={handleCopyPix}
                          className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-2xs font-semibold flex items-center gap-1 shrink-0 transition-colors"
                          title={isPt ? 'Copiar chave PIX' : 'Copy PIX key'}
                        >
                          {copiedPix ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              <span className="text-emerald-700">{isPt ? 'Copiado' : 'Copied'}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>{isPt ? 'Copiar' : 'Copy'}</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Traditional TED/DOC Bank Row */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1">
                  <div className="sm:col-span-2">
                    <label className="block text-2xs font-bold text-slate-600 mb-1">
                      {isPt ? 'Banco (Código COMPE)' : 'Bank (COMPE Code)'}
                    </label>
                    <select
                      value={formState.bankDetails?.bankCode || ''}
                      onChange={(e) => handleBankCodeChange(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">{isPt ? '-- Selecionar Banco --' : '-- Select Bank --'}</option>
                      {BRAZILIAN_BANKS.map((b) => (
                        <option key={b.code} value={b.code}>
                          {b.code} — {b.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-2xs font-bold text-slate-600 mb-1">
                      {isPt ? 'Agência' : 'Branch (Agência)'}
                    </label>
                    <input
                      type="text"
                      value={formState.bankDetails?.agency || ''}
                      onChange={(e) => updateBankField('agency', e.target.value)}
                      placeholder="0001"
                      className={`${inputClass} font-mono`}
                    />
                  </div>

                  <div>
                    <label className="block text-2xs font-bold text-slate-600 mb-1">
                      {isPt ? 'Conta (com dígito)' : 'Account Number'}
                    </label>
                    <input
                      type="text"
                      value={formState.bankDetails?.accountNumber || ''}
                      onChange={(e) => updateBankField('accountNumber', e.target.value)}
                      placeholder="12345-6"
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-2xs font-bold text-slate-600 mb-1">
                      {isPt ? 'Tipo de Conta' : 'Account Type'}
                    </label>
                    <select
                      value={formState.bankDetails?.accountType || 'corrente'}
                      onChange={(e) => updateBankField('accountType', e.target.value)}
                      className={inputClass}
                    >
                      <option value="corrente">{isPt ? 'Conta Corrente' : 'Checking (Conta Corrente)'}</option>
                      <option value="poupanca">{isPt ? 'Conta Poupança' : 'Savings (Poupança)'}</option>
                      <option value="pagamento">{isPt ? 'Conta de Pagamento' : 'Payment Account'}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-2xs font-bold text-slate-600 mb-1">
                      {isPt ? 'Titular da Conta' : 'Account Holder Name'}
                    </label>
                    <input
                      type="text"
                      value={formState.bankDetails?.accountHolderName || ''}
                      onChange={(e) => updateBankField('accountHolderName', e.target.value)}
                      placeholder={isPt ? 'Se diferente da Razão Social' : 'If different from Legal Name'}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="block text-2xs font-bold text-slate-600 mb-1">
                      {isPt ? 'CPF/CNPJ do Titular' : 'Account Holder CPF/CNPJ'}
                    </label>
                    <input
                      type="text"
                      value={formState.bankDetails?.accountHolderCpfCnpj || ''}
                      onChange={(e) => updateBankField('accountHolderCpfCnpj', e.target.value)}
                      placeholder="00.000.000/0001-00"
                      className={`${inputClass} font-mono`}
                    />
                  </div>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-2xs font-bold text-slate-600 mb-1">
                  {isPt ? 'Observações & Condições de Pagamento' : 'Notes & Payment Terms'}
                </label>
                <textarea
                  rows={2}
                  value={formState.notes || ''}
                  onChange={(e) => updateField('notes', e.target.value)}
                  placeholder={
                    isPt
                      ? 'ex: Emite NF-e, pagamento 50% sinal + 50% na entrega, prazo médio 15 dias...'
                      : 'e.g. Issues NF-e, 50% deposit + 50% on delivery, 15-day lead time...'
                  }
                  className={inputClass}
                />
              </div>

              {/* Form Footer Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
                <div>
                  {!isCreatingNew && activeProfileName && (
                    <button
                      type="button"
                      onClick={handleDelete}
                      className="px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 flex items-center gap-1.5 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isPt ? 'Remover Fornecedor' : 'Delete Supplier'}</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
                  >
                    {isPt ? 'Fechar' : 'Close'}
                  </button>
                  <button
                    type="submit"
                    disabled={!formState.name.trim()}
                    className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 transition-colors"
                  >
                    <Check className="w-4 h-4" />
                    <span>
                      {isCreatingNew
                        ? isPt
                          ? 'Criar Fornecedor'
                          : 'Create Supplier'
                        : isPt
                        ? 'Guardar Alterações'
                        : 'Save Supplier Details'}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
