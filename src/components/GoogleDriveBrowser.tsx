import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  X,
  HardDrive,
  Folder,
  FileText,
  Search,
  RefreshCw,
  ArrowLeft,
  Download,
  Unlink,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { apiRequest } from '../services/apiClient';
import type { AttachmentType } from '../types';

interface DriveStatus {
  configured: boolean;
  connected: boolean;
  email: string | null;
  lastFolderId: string;
}

interface DriveItem {
  id: string;
  name: string;
  mimeType: string;
  isFolder: boolean;
  size: number | null;
  modifiedTime: string | null;
}

export interface ImportedDriveFile {
  id: string;
  name: string;
  url: string;
  size: string;
  mimeType?: string;
  uploadedAt: string;
  type?: AttachmentType;
  driveFileId: string;
  driveFileUrl: string;
}

interface GoogleDriveBrowserProps {
  isOpen: boolean;
  onClose: () => void;
  entityType: 'task_attachment' | 'financial_doc' | 'floorplan';
  entityId: string;
  attachmentType?: AttachmentType;
  onImported: (file: ImportedDriveFile) => void;
}

function formatBytes(bytes: number | null): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const GoogleDriveBrowser: React.FC<GoogleDriveBrowserProps> = ({
  isOpen,
  onClose,
  entityType,
  entityId,
  attachmentType,
  onImported,
}) => {
  const { i18n } = useTranslation();
  const isPt = i18n.language.startsWith('pt');

  const [status, setStatus] = useState<DriveStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [connecting, setConnecting] = useState(false);

  const [folderStack, setFolderStack] = useState<Array<{ id: string; name: string }>>([
    { id: 'root', name: 'My Drive' },
  ]);
  const [items, setItems] = useState<DriveItem[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [importingId, setImportingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const currentFolder = folderStack[folderStack.length - 1];

  const fetchStatus = useCallback(async () => {
    try {
      setLoadingStatus(true);
      setError(null);
      const data = await apiRequest<DriveStatus>('/api/drive/status');
      setStatus(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to check Google Drive status.');
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  const fetchFiles = useCallback(async (folderId: string, search?: string) => {
    try {
      setLoadingFiles(true);
      setError(null);
      const params = new URLSearchParams({ folderId });
      if (search && search.trim()) params.set('search', search.trim());
      const data = await apiRequest<{ items: DriveItem[] }>(`/api/drive/files?${params.toString()}`);
      setItems(data.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Google Drive files.');
    } finally {
      setLoadingFiles(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchStatus();
    }
  }, [isOpen, fetchStatus]);

  useEffect(() => {
    if (isOpen && status?.connected) {
      fetchFiles(currentFolder.id, activeSearch);
    }
  }, [isOpen, status?.connected, currentFolder.id, activeSearch, fetchFiles]);

  if (!isOpen) return null;

  const handleConnect = async () => {
    try {
      setConnecting(true);
      setError(null);
      const data = await apiRequest<{ url: string }>('/api/drive/auth-url');
      window.location.href = data.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start Google Drive sign-in.');
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    if (
      !window.confirm(
        isPt
          ? 'Desligar a conta Google Drive?'
          : 'Disconnect Google Drive from CSHabitat?'
      )
    ) {
      return;
    }
    try {
      await apiRequest('/api/drive/disconnect', { method: 'POST' });
      setStatus((prev) => (prev ? { ...prev, connected: false, email: null } : prev));
      setItems([]);
      setFolderStack([{ id: 'root', name: 'My Drive' }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to disconnect Google Drive.');
    }
  };

  const handleImport = async (item: DriveItem) => {
    try {
      setImportingId(item.id);
      setError(null);
      const imported = await apiRequest<ImportedDriveFile>('/api/drive/import', {
        method: 'POST',
        body: JSON.stringify({
          fileId: item.id,
          entityType,
          entityId,
          ...(attachmentType ? { attachmentType } : {}),
        }),
      });
      onImported(imported);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import file from Google Drive.');
    } finally {
      setImportingId(null);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveSearch(searchQuery.trim());
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600 dark:text-blue-400">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isPt ? 'Importar do Google Drive' : 'Import from Google Drive'}
              </h3>
              {status?.connected && status.email && (
                <p className="text-2xs text-slate-500 dark:text-slate-400">{status.email}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {status?.connected && (
              <button
                type="button"
                onClick={handleDisconnect}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-600 border border-slate-200 dark:border-slate-700 transition-colors"
              >
                <Unlink className="w-3.5 h-3.5" />
                <span>{isPt ? 'Desligar' : 'Disconnect'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {loadingStatus ? (
            <div className="flex items-center justify-center py-12 text-slate-500 gap-2 text-xs">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{isPt ? 'A verificar ligação ao Google Drive...' : 'Checking Google Drive status...'}</span>
            </div>
          ) : !status?.configured ? (
            <div className="text-center py-10 space-y-2">
              <HardDrive className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {isPt ? 'Google Drive não configurado no servidor' : 'Google Drive is not configured on the server'}
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {isPt
                  ? 'Defina GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET no ficheiro .env do servidor e reinicie o contentor.'
                  : 'Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in your VPS .env file and restart the container.'}
              </p>
            </div>
          ) : !status.connected ? (
            <div className="text-center py-10 space-y-4">
              <HardDrive className="w-10 h-10 text-blue-600 mx-auto" />
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {isPt ? 'Ligue o seu Google Drive' : 'Connect your Google Drive'}
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  {isPt
                    ? 'Acesso só de leitura para importar faturas, recibos, orçamentos e plantas diretamente para o CSHabitat.'
                    : 'Read-only access to import invoices, receipts, quotes, and floorplans directly into CSHabitat.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleConnect}
                disabled={connecting}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold shadow-sm transition-colors"
              >
                {connecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <HardDrive className="w-4 h-4" />}
                <span>{isPt ? 'Ligar Google Drive' : 'Connect Google Drive'}</span>
              </button>
            </div>
          ) : (
            <>
              {/* Toolbar: Search + Breadcrumb + Refresh */}
              <div className="flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between">
                <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 overflow-x-auto">
                  {folderStack.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSearch('');
                        setSearchQuery('');
                        setFolderStack((prev) => prev.slice(0, -1));
                      }}
                      className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600"
                      title={isPt ? 'Voltar' : 'Back'}
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <span className="font-semibold truncate">
                    {activeSearch
                      ? `${isPt ? 'Pesquisa' : 'Search'}: "${activeSearch}"`
                      : folderStack.map((f) => f.name).join(' / ')}
                  </span>
                </div>

                <form onSubmit={handleSearchSubmit} className="flex items-center gap-1.5">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={isPt ? 'Pesquisar ficheiros...' : 'Search files...'}
                      className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => fetchFiles(currentFolder.id, activeSearch)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 hover:bg-slate-50"
                    title={isPt ? 'Atualizar' : 'Refresh'}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingFiles ? 'animate-spin' : ''}`} />
                  </button>
                </form>
              </div>

              {/* File List */}
              {loadingFiles ? (
                <div className="flex items-center justify-center py-12 text-slate-500 gap-2 text-xs">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isPt ? 'A carregar ficheiros...' : 'Loading Drive files...'}</span>
                </div>
              ) : items.length === 0 ? (
                <div className="text-center py-10 text-xs text-slate-500">
                  {isPt ? 'Nenhum ficheiro encontrado nesta pasta.' : 'No supported files found in this folder.'}
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (item.isFolder) {
                            setActiveSearch('');
                            setSearchQuery('');
                            setFolderStack((prev) => [...prev, { id: item.id, name: item.name }]);
                          } else {
                            handleImport(item);
                          }
                        }}
                        disabled={importingId !== null}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                      >
                        {item.isFolder ? (
                          <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                        ) : (
                          <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                            {item.name}
                          </p>
                          {!item.isFolder && item.size && (
                            <p className="text-2xs text-slate-400">{formatBytes(item.size)}</p>
                          )}
                        </div>
                      </button>

                      {!item.isFolder && (
                        <button
                          type="button"
                          onClick={() => handleImport(item)}
                          disabled={importingId !== null}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold shrink-0 disabled:opacity-50"
                        >
                          {importingId === item.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Download className="w-3.5 h-3.5" />
                          )}
                          <span>{isPt ? 'Importar' : 'Import'}</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
