import React, { useState, useEffect, useRef } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCw,
  Maximize2,
  ExternalLink,
  Download,
  FileText,
  AlertCircle,
  RefreshCw,
  Home,
  ChevronLeft,
  ChevronRight,
  Layers,
  Sparkles
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { Room } from '../types';

interface FloorplanViewerProps {
  url: string;
  name?: string;
  projectName?: string;
  totalSize?: number;
  sizeUnit?: string;
  rooms?: Room[];
  isPt?: boolean;
  className?: string;
  maxHeight?: string;
  showRoomsList?: boolean;
}

const IMAGE_URL_PATTERN = /\.(png|jpe?g|gif|webp|bmp|svg|avif)(?:[?#]|$)/i;

export const isPdfDocument = (url?: string, name?: string): boolean => {
  if (!url) return false;
  const lowerUrl = url.toLowerCase();
  const lowerName = (name || '').toLowerCase();

  // Explicit image data URI or image file extension takes precedence over display name
  if (lowerUrl.startsWith('data:image/') || IMAGE_URL_PATTERN.test(lowerUrl)) {
    return false;
  }

  return (
    lowerUrl.startsWith('data:application/pdf') ||
    lowerUrl.endsWith('.pdf') ||
    lowerUrl.includes('.pdf?') ||
    lowerName.endsWith('.pdf')
  );
};

// Configure worker safely for browser environments (always override pdfjs-dist's default './pdf.worker.mjs')
if (
  typeof window !== 'undefined' &&
  typeof process === 'undefined' &&
  typeof (window as any).document !== 'undefined'
) {
  try {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
  } catch {
    // fallback
  }
}

export const FloorplanViewer: React.FC<FloorplanViewerProps> = ({
  url,
  name,
  projectName,
  totalSize,
  sizeUnit = 'm²',
  rooms = [],
  isPt = false,
  className = '',
  maxHeight = 'max-h-[65vh]',
  showRoomsList = true,
}) => {
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);
  const [imageError, setImageError] = useState<boolean>(false);

  // PDF-specific state
  const isPdf = isPdfDocument(url, name);
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [numPages, setNumPages] = useState<number>(1);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [isRenderingPdf, setIsRenderingPdf] = useState<boolean>(false);
  const [pdfRenderError, setPdfRenderError] = useState<string | null>(null);
  const [useNativePdf, setUseNativePdf] = useState<boolean>(false);

  // Refs for Canvas and Drag-Panning
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeRenderTaskRef = useRef<any>(null);

  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [scrollStart, setScrollStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [nativeBlobUrl, setNativeBlobUrl] = useState<string | null>(null);

  // Convert data: URIs to Blob URLs so browsers can natively render them in new tabs & <object>
  const createBlobUrlFromDataUri = (dataUri: string): string | null => {
    try {
      const [header, base64Data] = dataUri.split(',');
      if (!header || !base64Data) return null;
      const mimeMatch = header.match(/data:([^;]+);base64/i);
      const mimeType = mimeMatch ? mimeMatch[1] : isPdf ? 'application/pdf' : 'image/png';
      const binaryStr = atob(base64Data);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: mimeType });
      return URL.createObjectURL(blob);
    } catch (err) {
      console.warn('[FloorplanViewer] Failed to convert data URI to Blob URL:', err);
      return null;
    }
  };

  useEffect(() => {
    if (!url.startsWith('data:')) {
      setNativeBlobUrl(null);
      return;
    }
    const created = createBlobUrlFromDataUri(url);
    setNativeBlobUrl(created);
    return () => {
      if (created) URL.revokeObjectURL(created);
    };
  }, [url, isPdf]);

  const handleOpenFullTab = () => {
    if (url.startsWith('data:')) {
      // Create a dedicated Blob URL so closing this modal does not revoke the opened tab's URL
      const tabBlobUrl = createBlobUrlFromDataUri(url);
      if (tabBlobUrl) {
        window.open(tabBlobUrl, '_blank', 'noopener,noreferrer');
        return;
      }
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const resolvedNativeUrl = nativeBlobUrl || url;

  // Zoom handlers
  const handleZoomIn = () => setZoomLevel((prev) => Math.min(prev + 0.25, 3.5));
  const handleZoomOut = () => setZoomLevel((prev) => Math.max(prev - 0.25, 0.4));
  const handleResetZoom = () => {
    setZoomLevel(1);
    setRotation(0);
  };
  const handleRotate = () => setRotation((prev) => (prev + 90) % 360);

  // Load and render PDF onto Canvas when it is a PDF
  useEffect(() => {
    if (!isPdf || useNativePdf) return;

    let isCancelled = false;
    let loadingTask: any = null;
    let loadedDoc: any = null;
    setIsRenderingPdf(true);
    setPdfRenderError(null);
    setPdfDoc(null);
    setCurrentPage(1);

    async function loadPdf() {
      try {
        let pdfSource: any;
        if (url.startsWith('data:application/pdf;base64,')) {
          const base64 = url.split(',')[1];
          const binaryStr = atob(base64);
          const bytes = new Uint8Array(binaryStr.length);
          for (let i = 0; i < binaryStr.length; i++) {
            bytes[i] = binaryStr.charCodeAt(i);
          }
          pdfSource = { data: bytes };
        } else {
          pdfSource = { url, withCredentials: true };
        }

        loadingTask = pdfjsLib.getDocument(pdfSource);
        const doc = await loadingTask.promise;
        if (isCancelled) {
          doc.destroy?.();
          return;
        }

        loadedDoc = doc;
        setNumPages(doc.numPages);
        setPdfDoc(doc);
      } catch (err: any) {
        if (!isCancelled) {
          console.warn('[FloorplanViewer] PDF load error:', err);
          setPdfRenderError(err.message || 'Error loading PDF document');
          setIsRenderingPdf(false);
          // Fall back to native object if canvas fails
          setUseNativePdf(true);
        }
      }
    }

    loadPdf();

    return () => {
      isCancelled = true;
      if (loadingTask?.destroy) {
        loadingTask.destroy().catch(() => {});
      }
      if (loadedDoc?.destroy) {
        loadedDoc.destroy().catch(() => {});
      }
    };
  }, [url, isPdf, useNativePdf]);

  // Render current page to canvas when document, page, zoom, or rotation changes
  useEffect(() => {
    if (!isPdf || useNativePdf || !pdfDoc || !canvasRef.current) return;

    let isCancelled = false;

    async function renderPage() {
      try {
        // Cancel previous page render if in progress
        if (activeRenderTaskRef.current) {
          activeRenderTaskRef.current.cancel();
        }

        setIsRenderingPdf(true);
        const page = await pdfDoc.getPage(currentPage);
        if (isCancelled || !canvasRef.current) return;

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // High-DPI support
        const dpr = window.devicePixelRatio || 1;
        const baseViewport = page.getViewport({ scale: 1, rotation });

        // Calculate fit scale so 100% fills viewer nicely
        const containerWidth = containerRef.current?.clientWidth || 800;
        const fitScale = (containerWidth - 32) / baseViewport.width;
        const effectiveScale = Math.max(fitScale, 0.8) * zoomLevel * dpr;

        const viewport = page.getViewport({ scale: effectiveScale, rotation });

        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.style.width = `${viewport.width / dpr}px`;
        canvas.style.height = `${viewport.height / dpr}px`;

        const renderContext = {
          canvas,
          canvasContext: ctx,
          viewport,
        };

        const renderTask = page.render(renderContext);
        activeRenderTaskRef.current = renderTask;
        await renderTask.promise;
      } catch (err: any) {
        if (err?.name !== 'RenderingCancelledException' && !isCancelled) {
          console.warn('[FloorplanViewer] Page render error:', err);
        }
      } finally {
        if (!isCancelled) setIsRenderingPdf(false);
      }
    }

    renderPage();

    return () => {
      isCancelled = true;
      if (activeRenderTaskRef.current) {
        activeRenderTaskRef.current.cancel();
      }
    };
  }, [pdfDoc, isPdf, useNativePdf, currentPage, zoomLevel, rotation]);

  // Mouse pan handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoomLevel <= 1 || !containerRef.current) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
    setScrollStart({
      x: containerRef.current.scrollLeft,
      y: containerRef.current.scrollTop,
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !containerRef.current) return;
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    containerRef.current.scrollLeft = scrollStart.x - dx;
    containerRef.current.scrollTop = scrollStart.y - dy;
  };

  const handleMouseUp = () => setIsDragging(false);

  return (
    <div className={`space-y-3 ${className}`}>
      {/* Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/95 text-slate-200 px-3.5 py-2 rounded-2xl text-xs border border-slate-700/80 shadow-md">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2 py-0.5 rounded-md bg-blue-500/20 text-blue-300 font-mono text-2xs uppercase tracking-wider font-semibold shrink-0">
            {isPdf ? 'PDF Vector' : 'Blueprint Image'}
          </span>
          <span className="truncate max-w-[160px] sm:max-w-xs text-slate-300 font-medium text-2xs sm:text-xs">
            {name || (isPdf ? 'Blueprint.pdf' : 'Floorplan_View')}
          </span>
        </div>

        {/* Zoom & Navigation Controls (Enabled for BOTH PDF and Image) */}
        <div className="flex items-center gap-1.5 ml-auto flex-wrap">
          {/* Multi-page Navigation for PDFs */}
          {isPdf && numPages > 1 && !useNativePdf && (
            <div className="flex items-center gap-1 bg-slate-800 px-2 py-0.5 rounded-lg border border-slate-700 mr-1">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1 rounded text-slate-300 hover:text-white disabled:opacity-30"
                title={isPt ? 'Página Anterior' : 'Previous Page'}
              >
                <ChevronLeft className="w-3 h-3" />
              </button>
              <span className="text-2xs font-mono text-slate-300 px-1">
                {currentPage} / {numPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
                disabled={currentPage === numPages}
                className="p-1 rounded text-slate-300 hover:text-white disabled:opacity-30"
                title={isPt ? 'Próxima Página' : 'Next Page'}
              >
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          )}

          {/* Interactive Zoom Controls */}
          {(!isPdf || !useNativePdf) && (
            <div className="flex items-center gap-1 bg-slate-800/90 p-0.5 rounded-xl border border-slate-700">
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={zoomLevel <= 0.4}
                className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-200 hover:text-white disabled:opacity-30 transition-colors"
                title={isPt ? 'Diminuir Zoom (-)' : 'Zoom Out (-)'}
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={handleResetZoom}
                className="px-2 py-0.5 rounded-md hover:bg-slate-700 text-slate-300 hover:text-white text-2xs font-mono transition-colors"
                title={isPt ? 'Redefinir Zoom (100%)' : 'Reset Zoom (100%)'}
              >
                {Math.round(zoomLevel * 100)}%
              </button>

              <button
                type="button"
                onClick={handleZoomIn}
                disabled={zoomLevel >= 3.5}
                className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-200 hover:text-white disabled:opacity-30 transition-colors"
                title={isPt ? 'Aumentar Zoom (+)' : 'Zoom In (+)'}
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={handleRotate}
                className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-200 hover:text-white transition-colors border-l border-slate-700/70 pl-2"
                title={isPt ? 'Girar 90° Horário' : 'Rotate 90° Clockwise'}
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* PDF Viewer Mode Toggle (Interactive Canvas vs Native Embedded) */}
          {isPdf && (
            <button
              type="button"
              onClick={() => setUseNativePdf((prev) => !prev)}
              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-2xs font-semibold transition-colors"
              title={
                useNativePdf
                  ? isPt
                    ? 'Mudar para Visualizador Interativo com Zoom'
                    : 'Switch to Interactive Zoom Canvas'
                  : isPt
                  ? 'Mudar para Leitor PDF Nativo'
                  : 'Switch to Native Browser PDF Reader'
              }
            >
              {useNativePdf ? (isPt ? 'Modo Zoom' : 'Interactive Zoom') : isPt ? 'PDF Nativo' : 'Native PDF'}
            </button>
          )}

          {/* Open in Full Tab */}
          <button
            type="button"
            onClick={handleOpenFullTab}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-2xs transition-all shadow-xs"
            title={isPt ? 'Abrir em nova aba' : 'Open in new tab'}
          >
            <ExternalLink className="w-3 h-3" />
            <span className="hidden sm:inline">{isPt ? 'Nova Aba' : 'Full Tab'}</span>
          </button>

          {/* Download */}
          <a
            href={resolvedNativeUrl}
            download={name || 'Floorplan'}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white transition-colors"
            title={isPt ? 'Baixar Arquivo' : 'Download File'}
          >
            <Download className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Blueprint Canvas / PDF Container */}
      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className={`relative rounded-2xl overflow-auto border border-slate-700 bg-slate-950 flex min-h-[380px] sm:min-h-[480px] ${maxHeight} ${
          zoomLevel > 1 ? 'cursor-grab active:cursor-grabbing' : ''
        }`}
      >
        {/* Loading Spinner for Vector PDF rendering */}
        {isRenderingPdf && (
          <div className="absolute top-3 left-3 z-20 flex items-center gap-2 px-2.5 py-1 rounded-full bg-slate-900/90 text-blue-400 text-2xs border border-blue-500/30 backdrop-blur-xs">
            <Sparkles className="w-3 h-3 animate-spin" />
            <span>{isPt ? 'A renderizar vetor...' : 'Rendering vector blueprint...'}</span>
          </div>
        )}

        {isPdf ? (
          useNativePdf ? (
            /* Native Browser PDF fallback viewer */
            <div className="w-full h-full min-h-[480px] flex flex-col items-center justify-center bg-slate-900 flex-1">
              <object
                data={`${resolvedNativeUrl}#toolbar=1&navpanes=0`}
                type="application/pdf"
                className="w-full h-full min-h-[480px] border-0 rounded-2xl"
              >
                <iframe
                  src={`${resolvedNativeUrl}#toolbar=1&navpanes=0`}
                  className="w-full h-full min-h-[480px] border-0 rounded-2xl"
                  title={name || 'Architectural Floorplan PDF'}
                >
                  <div className="p-8 text-center text-slate-300 space-y-3">
                    <FileText className="w-12 h-12 text-blue-400 mx-auto" />
                    <p className="text-sm font-semibold">
                      {isPt
                        ? 'Visualização de PDF integrada não suportada diretamente pelo navegador.'
                        : 'Your browser does not support embedded PDF preview.'}
                    </p>
                    <button
                      type="button"
                      onClick={handleOpenFullTab}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>{isPt ? 'Abrir PDF em Nova Aba' : 'Open PDF in New Window'}</span>
                    </button>
                  </div>
                </iframe>
              </object>
            </div>
          ) : (
            /* Interactive PDF Canvas with Dynamic Vector Scale & Zoom Controls */
            <div className="m-auto p-4 shrink-0">
              <canvas
                ref={canvasRef}
                className="block shadow-2xl rounded-lg bg-white select-none transition-shadow"
              />
            </div>
          )
        ) : imageError ? (
          /* Image Error Fallback */
          <div className="m-auto p-8 text-center text-slate-400 space-y-3">
            <AlertCircle className="w-10 h-10 text-amber-400 mx-auto" />
            <p className="text-xs sm:text-sm font-medium">
              {isPt
                ? 'Não foi possível carregar a imagem da planta.'
                : 'Unable to render the floorplan image.'}
            </p>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setImageError(false)}
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{isPt ? 'Tentar Novamente' : 'Retry'}</span>
              </button>
              <button
                type="button"
                onClick={handleOpenFullTab}
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{isPt ? 'Abrir Link Direto' : 'Open Direct Link'}</span>
              </button>
            </div>
          </div>
        ) : (
          /* High-Res Image View with Smooth Pan & Zoom Controls */
          <div className="w-full h-full overflow-auto flex items-center justify-center p-2 scrollbar-thin">
            <img
              src={url}
              alt={name || projectName || 'Architectural Floorplan'}
              onError={() => setImageError(true)}
              style={{
                transform: `scale(${zoomLevel}) rotate(${rotation}deg)`,
                transition: 'transform 0.15s ease-out',
                maxHeight: zoomLevel <= 1 ? '100%' : 'none',
                maxWidth: zoomLevel <= 1 ? '100%' : 'none',
              }}
              className="object-contain select-none"
            />
          </div>
        )}
      </div>

      {/* Room Badges List */}
      {showRoomsList && rooms && rooms.length > 0 && (
        <div className="pt-1">
          <h5 className="text-2xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
            {isPt ? 'Cômodos Mapeados no Imóvel' : 'Configured Rooms in Property'} ({rooms.length})
          </h5>
          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto scrollbar-thin">
            {rooms.map((r) => (
              <span
                key={r.id}
                className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-800 border border-slate-200 text-2xs font-medium flex items-center gap-1"
              >
                <Home className="w-3 h-3 text-blue-600" />
                <span>{isPt ? r.namePt : r.name}</span>
                {r.areaM2 && <strong className="text-slate-500 font-mono">({r.areaM2} m²)</strong>}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
