import React, { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  X,
  FileText,
  FileCheck,
  Link as LinkIcon,
  Plus,
  Trash2,
  ExternalLink,
  UploadCloud,
  FileCode,
  Eye,
  CheckCircle2,
  Calendar,
  Layers,
  ArrowRight,
  HardDrive
} from 'lucide-react';
import { Task, Attachment, AttachmentType } from '../types';
import { uploadTaskAttachment, removeTaskAttachment, addTaskExternalUrl, removeTaskExternalUrl } from '../services/firebase';
import { GoogleDriveBrowser } from './GoogleDriveBrowser';

interface AttachmentsDrawerProps {
  task: Task | null;
  isOpen: boolean;
  onClose: () => void;
  onTaskUpdated: (updatedTask: Task) => void;
}

export const AttachmentsDrawer: React.FC<AttachmentsDrawerProps> = ({
  task,
  isOpen,
  onClose,
  onTaskUpdated,
}) => {
  const { t, i18n } = useTranslation();
  const isPt = i18n.language.startsWith('pt');

  const [activeTab, setActiveTab] = useState<'all' | 'quote' | 'receipt'>('all');
  const [newUrl, setNewUrl] = useState('');
  const [selectedType, setSelectedType] = useState<AttachmentType>('quote');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [isDriveOpen, setIsDriveOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Escape key listener to close drawer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, onClose]);

  if (!isOpen || !task) return null;

  const taskTitle = isPt ? task.taskName.pt || task.taskName.en : task.taskName.en;
  const sectionTitle = isPt ? task.sectionPt || task.section : task.section;

  // Filter attachments based on active tab
  const attachments = task.attachments || [];
  const filteredAttachments = attachments.filter((att) => {
    if (activeTab === 'all') return true;
    return att.type === activeTab;
  });

  const quotesCount = attachments.filter((a) => a.type === 'quote').length;
  const receiptsCount = attachments.filter((a) => a.type === 'receipt').length;
  const externalUrls = task.externalUrls || [];

  // Handle adding external URL
  const handleAddUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUrl.trim()) return;

    let validUrl = newUrl.trim();
    if (!/^https?:\/\//i.test(validUrl)) {
      validUrl = 'https://' + validUrl;
    }

    try {
      const updatedUrls = await addTaskExternalUrl(task.id, validUrl);
      onTaskUpdated({ ...task, externalUrls: updatedUrls });
      setNewUrl('');
      setErrorMsg(null);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to add URL');
    }
  };

  // Handle removing URL
  const handleRemoveUrl = async (urlToRemove: string) => {
    try {
      const updatedUrls = await removeTaskExternalUrl(task.id, urlToRemove);
      onTaskUpdated({ ...task, externalUrls: updatedUrls });
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to remove URL');
    }
  };

  // Handle file upload
  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];

    setIsUploading(true);
    setUploadProgress(10);
    setErrorMsg(null);

    try {
      const newAtt = await uploadTaskAttachment(task.id, file, selectedType, (p) => {
        setUploadProgress(Math.round(p));
      });

      const updatedTask: Task = {
        ...task,
        attachments: [...(task.attachments || []), newAtt],
      };
      onTaskUpdated(updatedTask);
      setIsUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err: any) {
      setIsUploading(false);
      setUploadProgress(0);
      setErrorMsg(err.message || 'Failed to upload attachment');
    }
  };

  // Handle removing attachment
  const handleRemoveAttachment = async (attachmentId: string) => {
    if (!window.confirm(t('deleteAttachmentConfirm'))) return;

    try {
      await removeTaskAttachment(task.id, attachmentId);
      const updatedTask: Task = {
        ...task,
        attachments: (task.attachments || []).filter((a) => a.id !== attachmentId),
      };
      onTaskUpdated(updatedTask);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to delete attachment');
    }
  };

  // Drag & drop handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files);
    }
  };

  const isImage = (url: string, name: string) => {
    return (
      url.startsWith('data:image') ||
      /\.(jpeg|jpg|png|webp|gif|svg)$/i.test(name) ||
      url.includes('unsplash.com')
    );
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity animate-in fade-in"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-6 sm:pl-10">
        <div className="w-screen max-w-xl bg-white text-slate-900 shadow-2xl flex flex-col border-l border-slate-200 animate-in slide-in-from-right duration-200">
          {/* Drawer Header */}
          <div className="p-5 sm:p-6 border-b border-slate-200 bg-slate-50/70">
            <div className="flex items-start justify-between">
              <div className="space-y-1 pr-4">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-xs font-semibold bg-blue-100 text-blue-800 uppercase tracking-wide">
                    {sectionTitle}
                  </span>
                  <span className="text-xs text-slate-400">•</span>
                  <span className="text-xs text-slate-500 font-mono">
                    {task.id}
                  </span>
                </div>
                <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                  {taskTitle}
                </h2>
                {task.contractorName && (
                  <p className="text-xs text-slate-500 flex items-center gap-1.5">
                    <span className="font-medium text-slate-700">{t('contractor')}:</span>
                    <span>{task.contractorName}</span>
                  </p>
                )}
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors"
                title={t('close')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Drawer Content */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-7">
            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center justify-between">
                <span>{errorMsg}</span>
                <button onClick={() => setErrorMsg(null)} className="text-rose-500 hover:text-rose-700">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* 1. External URLs & Specifications */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <LinkIcon className="w-4 h-4 text-blue-600" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    {t('addSupplierLink')}
                  </h3>
                </div>
                <span className="text-xs font-medium text-slate-400">
                  {externalUrls.length} {t('links').toLowerCase()}
                </span>
              </div>

              {/* Add Link Form */}
              <form onSubmit={handleAddUrl} className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={newUrl}
                    onChange={(e) => setNewUrl(e.target.value)}
                    placeholder={t('urlPlaceholder')}
                    className="w-full pl-3 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-slate-50/50 hover:bg-white transition-colors text-slate-900 placeholder:text-slate-400 font-medium"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!newUrl.trim()}
                  className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 shadow-2xs shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t('addLink')}</span>
                </button>
              </form>

              {/* Existing URLs list */}
              {externalUrls.length > 0 ? (
                <div className="space-y-2 mt-2">
                  {externalUrls.map((url, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200/80 bg-slate-50/60 hover:bg-slate-100/70 transition-colors group"
                    >
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-xs font-medium text-blue-600 hover:text-blue-800 truncate pr-2 flex-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-400 group-hover:text-blue-600" />
                        <span className="truncate">{url}</span>
                      </a>
                      <button
                        onClick={() => handleRemoveUrl(url)}
                        className="text-slate-400 hover:text-rose-600 p-1 rounded transition-colors shrink-0"
                        title={t('deleteLinkConfirm')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic py-1">
                  {t('noLinks')}
                </p>
              )}
            </div>

            <hr className="border-slate-200" />

            {/* 2. Drag & Drop File Uploader */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <UploadCloud className="w-4 h-4 text-blue-600" />
                  <h3 className="text-sm font-semibold text-slate-900">
                    {t('uploadFiles')}
                  </h3>
                </div>

                {/* Document Type Selector (Quote vs Receipt) */}
                <div className="inline-flex rounded-lg p-0.5 bg-slate-100 border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setSelectedType('quote')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all ${
                      selectedType === 'quote'
                        ? 'bg-white text-blue-700 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t('quotes')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedType('receipt')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all ${
                      selectedType === 'receipt'
                        ? 'bg-white text-blue-700 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t('receipts')}
                  </button>
                </div>
              </div>

              {/* Dropzone */}
              <div
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`relative border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
                  dragActive
                    ? 'border-blue-500 bg-blue-50/50 scale-[1.01]'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files)}
                />

                <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 mx-auto flex items-center justify-center text-blue-600 mb-3 shadow-2xs">
                  <UploadCloud className="w-6 h-6" />
                </div>
                <p className="text-xs sm:text-sm font-medium text-slate-700">
                  {t('dragDropText')}
                </p>
                <p className="text-2xs text-slate-400 mt-1">
                  {t('dragDropSubtext')}
                </p>

                {isUploading && (
                  <div className="mt-4 pt-3 border-t border-slate-100">
                    <div className="flex justify-between text-xs text-blue-700 font-medium mb-1">
                      <span>{t('uploading')}</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-blue-600 h-full rounded-full transition-all duration-300"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setIsDriveOpen(true)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-semibold transition-colors"
              >
                <HardDrive className="w-4 h-4" />
                <span>{isPt ? 'Importar do Google Drive' : 'Import from Google Drive'}</span>
              </button>

              <GoogleDriveBrowser
                isOpen={isDriveOpen}
                onClose={() => setIsDriveOpen(false)}
                entityType="task_attachment"
                entityId={task.id}
                attachmentType={selectedType}
                onImported={(file) => {
                  const newAtt: Attachment = {
                    id: file.id,
                    name: file.name,
                    type: file.type || selectedType,
                    url: file.url,
                    size: file.size,
                    uploadedAt: file.uploadedAt,
                  };
                  onTaskUpdated({
                    ...task,
                    attachments: [...(task.attachments || []), newAtt],
                  });
                }}
              />
            </div>

            <hr className="border-slate-200" />

            {/* 3. Attachments Library & Filter Tabs */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-slate-500" />
                  <span>{t('attachments')}</span>
                </h3>

                {/* Filter Tabs */}
                <div className="flex p-0.5 bg-slate-100 rounded-lg border border-slate-200 text-xs">
                  <button
                    onClick={() => setActiveTab('all')}
                    className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                      activeTab === 'all'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t('all')} ({attachments.length})
                  </button>
                  <button
                    onClick={() => setActiveTab('quote')}
                    className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                      activeTab === 'quote'
                        ? 'bg-white text-blue-700 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t('quotes')} ({quotesCount})
                  </button>
                  <button
                    onClick={() => setActiveTab('receipt')}
                    className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                      activeTab === 'receipt'
                        ? 'bg-white text-emerald-700 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t('receipts')} ({receiptsCount})
                  </button>
                </div>
              </div>

              {/* Attachments List / Grid */}
              {filteredAttachments.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredAttachments.map((att) => {
                    const isImg = isImage(att.url, att.name);
                    const isQuote = att.type === 'quote';

                    return (
                      <div
                        key={att.id}
                        className="group relative bg-white rounded-xl border border-slate-200/90 overflow-hidden shadow-2xs hover:shadow-md transition-all flex flex-col justify-between"
                      >
                        {/* Thumbnail or File Header */}
                        {isImg ? (
                          <div className="h-28 w-full bg-slate-100 relative overflow-hidden">
                            <img
                              src={att.url}
                              alt={att.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                            <div className="absolute top-2 left-2">
                              <span
                                className={`px-2 py-0.5 rounded text-2xs font-semibold uppercase tracking-wider backdrop-blur-md shadow-xs ${
                                  isQuote
                                    ? 'bg-blue-600/90 text-white'
                                    : 'bg-emerald-600/90 text-white'
                                }`}
                              >
                                {isQuote ? t('quotes') : t('receipts')}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="p-3.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                            <div className="flex items-center gap-2 min-w-0">
                              <div
                                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                  isQuote ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'
                                }`}
                              >
                                <FileText className="w-4 h-4" />
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded text-2xs font-semibold uppercase tracking-wider ${
                                  isQuote ? 'bg-blue-50 text-blue-700 border border-blue-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                }`}
                              >
                                {isQuote ? t('quotes') : t('receipts')}
                              </span>
                            </div>
                          </div>
                        )}

                        {/* File Details */}
                        <div className="p-3 flex-1 flex flex-col justify-between">
                          <div>
                            <p className="text-xs font-semibold text-slate-800 line-clamp-1" title={att.name}>
                              {att.name}
                            </p>
                            <div className="flex items-center gap-2 text-2xs text-slate-400 mt-1">
                              {att.size && <span>{att.size}</span>}
                              {att.size && <span>•</span>}
                              <span>{new Date(att.uploadedAt).toLocaleDateString()}</span>
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
                            <a
                              href={att.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Preview</span>
                            </a>

                            <button
                              onClick={() => handleRemoveAttachment(att.id)}
                              className="text-slate-400 hover:text-rose-600 p-1 rounded transition-colors"
                              title={t('deleteAttachmentConfirm')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8 px-4 border border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
                  <FileCode className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-xs text-slate-500 font-medium">
                    {t('noAttachments')}
                  </p>
                  <p className="text-2xs text-slate-400 mt-0.5">
                    Upload your supplier estimates, contracts, or merchant receipts above.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Drawer Footer */}
          <div className="p-4 border-t border-slate-200 bg-slate-50/50 flex items-center justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium transition-colors shadow-2xs"
            >
              {t('close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
