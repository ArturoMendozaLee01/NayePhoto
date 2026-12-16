import React, { useEffect, useState } from 'react';
import {
  AiPlanConfig,
  AspectRatio,
  Campaign,
  CaptureState,
  DailyUsageRecord,
  WatermarkCorner,
  WatermarkSettings,
} from '../types/campaign';
import {
  AssistedPackageResult,
  buildCompactAiPrompt,
  copyTextSafe,
  generatePhotoWithApiKey,
  prepareAssistedGeminiPackage,
  triggerFileDownload,
} from '../services/imageAiService';
import { formatBytes } from '../utils/imageCompressor';
import { getImageBlob } from '../utils/storage';
import {
  getPreloadedWatermarkBlob,
  hasPreloadedWatermark,
  renderFinalWatermarkedPhoto,
} from '../utils/watermarkRenderer';
import {
  ArrowLeftIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  DownloadIcon,
  ExternalLinkIcon,
  KeyIcon,
  RotateCcwIcon,
  ShareIcon,
  SparkIcon,
  StampIcon,
  UploadIcon,
} from './Icons';

interface ResultPreviewProps {
  campaign: Campaign;
  capture: CaptureState;
  aiConfig: AiPlanConfig;
  dailyUsage: DailyUsageRecord;
  watermark: WatermarkSettings;
  rawResultBlob: Blob | null;
  onRawResultChange: (blob: Blob | null) => void;
  onToggleWatermarkEnabled: () => void;
  onSetWatermarkEnabled: (enabled: boolean) => void;
  onOpenWatermarkSettings: () => void;
  onOpenAiPlan: () => void;
  onUsageUpdated: () => void;
  onBackToCapture: () => void;
}

const ASPECT_CSS_MAP: Record<AspectRatio, string> = {
  '9:16': '9 / 16',
  '16:9': '16 / 9',
  '1:1': '1 / 1',
  '3:2': '3 / 2',
  '4:3': '4 / 3',
  '4:5': '4 / 5',
};

const CORNER_LABELS: Record<WatermarkCorner, string> = {
  'bottom-right': 'Inferior derecha',
  'bottom-left': 'Inferior izquierda',
  'top-right': 'Superior derecha',
  'top-left': 'Superior izquierda',
};

type PendingSendTarget = 'api' | 'assisted' | null;

export const ResultPreview: React.FC<ResultPreviewProps> = ({
  campaign,
  capture,
  aiConfig,
  dailyUsage,
  watermark,
  rawResultBlob,
  onRawResultChange,
  onToggleWatermarkEnabled,
  onSetWatermarkEnabled,
  onOpenWatermarkSettings,
  onOpenAiPlan,
  onUsageUpdated,
  onBackToCapture,
}) => {
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [assistedPkg, setAssistedPkg] = useState<AssistedPackageResult | null>(
    null
  );
  const [assistedModalOpen, setAssistedModalOpen] = useState(false);
  const [promptCopiedFeedback, setPromptCopiedFeedback] = useState(false);
  const [filesActionFeedback, setFilesActionFeedback] = useState<string | null>(
    null
  );

  // Confirmación previa cuando existe marca de agua precargada
  const [pendingTarget, setPendingTarget] = useState<PendingSendTarget>(null);
  const [watermarkThumbUrl, setWatermarkThumbUrl] = useState<string | null>(
    null
  );

  const [finalBlob, setFinalBlob] = useState<Blob | null>(null);
  const [finalPreviewUrl, setFinalPreviewUrl] = useState<string | null>(null);
  const [watermarkWarning, setWatermarkWarning] = useState<string | null>(null);
  const [renderingWatermark, setRenderingWatermark] = useState(false);
  const [deliveryFeedback, setDeliveryFeedback] = useState<string | null>(null);

  const preloadedWatermark = hasPreloadedWatermark(watermark);

  const selectedBgId =
    capture.selectedBackgroundId &&
    campaign.backgroundIds.includes(capture.selectedBackgroundId)
      ? capture.selectedBackgroundId
      : campaign.backgroundIds[0] ?? null;

  const compactPromptPreview = buildCompactAiPrompt({
    campaign,
    applyCampaignInstructions: capture.applyCampaignInstructions,
    optionalAccessoryNote: capture.optionalAccessoryNote,
    aspectRatio: capture.aspectRatio,
    includeWatermarkCorner:
      assistedPkg?.watermarkIncluded ? watermark.corner : undefined,
  });

  // Cargar miniatura del logotipo precargado para el diálogo de confirmación
  useEffect(() => {
    if (!pendingTarget || !preloadedWatermark) return;
    let active = true;
    let createdUrl: string | null = null;

    async function loadThumb() {
      const blob = await getPreloadedWatermarkBlob(watermark);
      if (blob && active) {
        createdUrl = URL.createObjectURL(blob);
        setWatermarkThumbUrl(createdUrl);
        return;
      }
      if (watermark.sourceType === 'url' && watermark.imageUrl.trim() && active) {
        setWatermarkThumbUrl(watermark.imageUrl.trim());
        return;
      }
      if (active) setWatermarkThumbUrl(null);
    }

    void loadThumb();

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [pendingTarget, preloadedWatermark, watermark]);

  // Renderizado local en tiempo real de relación de aspecto y marca de agua (0 tokens de IA)
  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    async function compose() {
      if (!rawResultBlob) {
        setFinalBlob(null);
        setFinalPreviewUrl(null);
        setWatermarkWarning(null);
        return;
      }

      setRenderingWatermark(true);
      try {
        const res = await renderFinalWatermarkedPhoto({
          sourceBlob: rawResultBlob,
          aspectRatio: capture.aspectRatio,
          quality: capture.quality,
          watermark,
        });

        if (!active) return;
        createdUrl = URL.createObjectURL(res.blob);
        setFinalBlob(res.blob);
        setFinalPreviewUrl(createdUrl);
        setWatermarkWarning(res.warning ?? null);
      } catch {
        if (!active) return;
        setError('No se pudo componer la vista previa final en el navegador.');
      } finally {
        if (active) setRenderingWatermark(false);
      }
    }

    void compose();

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [rawResultBlob, capture.aspectRatio, capture.quality, watermark]);

  const executeApiGeneration = async (includeWatermark: boolean) => {
    if (!capture.petFile || !selectedBgId) {
      setError('Primero selecciona la foto de la mascota y un fondo.');
      return;
    }

    onSetWatermarkEnabled(includeWatermark);
    setGenerating(true);
    setError(null);
    setInfoMessage(null);
    setDeliveryFeedback(null);

    try {
      const bgBlob = await getImageBlob(selectedBgId);
      if (!bgBlob) {
        throw new Error(
          'No se encontró el archivo local del fondo seleccionado.'
        );
      }

      const result = await generatePhotoWithApiKey({
        petBlob: capture.petFile,
        backgroundBlob: bgBlob,
        campaign,
        applyCampaignInstructions: capture.applyCampaignInstructions,
        optionalAccessoryNote: capture.optionalAccessoryNote,
        aspectRatio: capture.aspectRatio,
        quality: capture.quality,
        aiConfig,
      });

      onRawResultChange(result.imageBlob);
      onUsageUpdated();

      const wmNote = includeWatermark
        ? 'Marca de agua aplicada localmente (0 tokens).'
        : 'No se está incluyendo una marca de agua.';

      setInfoMessage(
        `Imagen generada (mascota ${formatBytes(
          result.petCompressedBytes
        )}, fondo ${formatBytes(
          result.backgroundCompressedBytes
        )}). ${wmNote} Usos hoy: ${result.dailyCountAfter}/${aiConfig.dailyLimit}.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Ocurrió un error al generar la fotografía con IA.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const executeAssistedGemini = async (includeWatermark: boolean) => {
    if (!capture.petFile || !selectedBgId) {
      setError('Primero selecciona la foto de la mascota y un fondo.');
      return;
    }

    setGenerating(true);
    setError(null);
    setInfoMessage(null);
    setDeliveryFeedback(null);
    setFilesActionFeedback(null);

    try {
      const bgBlob = await getImageBlob(selectedBgId);
      if (!bgBlob) {
        throw new Error(
          'No se encontró el fondo seleccionado en el dispositivo.'
        );
      }

      const pkg = await prepareAssistedGeminiPackage({
        petBlob: capture.petFile,
        backgroundBlob: bgBlob,
        campaign,
        applyCampaignInstructions: capture.applyCampaignInstructions,
        optionalAccessoryNote: capture.optionalAccessoryNote,
        aspectRatio: capture.aspectRatio,
        quality: capture.quality,
        includeWatermark,
        watermark,
        hadPreloadedWatermark: preloadedWatermark,
      });

      setAssistedPkg(pkg);
      setPromptCopiedFeedback(pkg.copiedToClipboard);
      setAssistedModalOpen(true);
      setInfoMessage(pkg.watermarkStatusMessage);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo preparar el paquete asistido para Gemini.'
      );
    } finally {
      setGenerating(false);
    }
  };

  // Punto de entrada con detección automática de marca de agua precargada
  const startFlowWithWatermarkCheck = (target: 'api' | 'assisted') => {
    if (!capture.petFile || !selectedBgId) {
      setError('Primero selecciona la foto de la mascota y un fondo.');
      return;
    }

    if (preloadedWatermark) {
      setPendingTarget(target);
      return;
    }

    // Si no hay marca de agua precargada, omitir la pregunta y avisar claramente
    if (target === 'api') {
      void executeApiGeneration(false);
    } else {
      void executeAssistedGemini(false);
    }
  };

  const handleConfirmWatermarkChoice = (includeWatermark: boolean) => {
    const target = pendingTarget;
    setPendingTarget(null);
    if (!target) return;

    if (target === 'api') {
      void executeApiGeneration(includeWatermark);
    } else {
      void executeAssistedGemini(includeWatermark);
    }
  };

  const handlePrimaryAction = () => {
    if (aiConfig.mode === 'api_key') {
      startFlowWithWatermarkCheck('api');
    } else {
      startFlowWithWatermarkCheck('assisted');
    }
  };

  const handleShareOrSaveAssistedFiles = async () => {
    if (!assistedPkg) return;
    const files: File[] = [assistedPkg.petFile, assistedPkg.backgroundFile];
    if (assistedPkg.watermarkFile) {
      files.push(assistedPkg.watermarkFile);
    }

    const nav = navigator as Navigator & {
      canShare?: (data?: ShareData) => boolean;
    };

    if (nav.share && (!nav.canShare || nav.canShare({ files }))) {
      try {
        await nav.share({
          files,
          title: 'Naye Photo - Imágenes para Gemini',
        });
        setFilesActionFeedback(
          `Se abrió el menú del teléfono con ${files.length} imágenes. En iPhone selecciona "Guardar ${files.length} imágenes" o compártelas directo a Gemini.`
        );
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
      }
    }

    // Respaldo: descargar cada archivo localmente
    files.forEach((file, idx) => {
      setTimeout(() => {
        triggerFileDownload(file, file.name);
      }, idx * 320);
    });
    setFilesActionFeedback(
      `Se descargaron ${files.length} archivos listos en tu dispositivo.`
    );
  };

  const handleCopyAssistedPrompt = async () => {
    const text = assistedPkg?.prompt ?? compactPromptPreview;
    const ok = await copyTextSafe(text);
    setPromptCopiedFeedback(ok);
    if (!ok) {
      setFilesActionFeedback(
        'Mantén presionado el recuadro de la instrucción para copiarla manualmente.'
      );
    }
  };

  const handleImportGeneratedFile = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setDeliveryFeedback(null);
    setAssistedModalOpen(false);
    onRawResultChange(file);
    setInfoMessage(
      'Imagen cargada desde Gemini. Puedes guardarla o compartirla directamente con el cliente.'
    );
    e.target.value = '';
  };

  const buildOutputFilename = () => {
    const slug = campaign.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    return `naye-photo-${slug || 'mascota'}-${capture.aspectRatio.replace(':', 'x')}-${stamp}.jpg`;
  };

  const handleSaveToPhone = () => {
    if (!finalBlob) return;
    const filename = buildOutputFilename();
    triggerFileDownload(finalBlob, filename);
    setDeliveryFeedback(`Fotografía guardada en el dispositivo (${filename}).`);
  };

  const handleNativeShare = async () => {
    if (!finalBlob) return;
    const filename = buildOutputFilename();
    const shareFile = new File([finalBlob], filename, { type: 'image/jpeg' });

    const nav = navigator as Navigator & {
      canShare?: (data?: ShareData) => boolean;
    };

    if (nav.share && (!nav.canShare || nav.canShare({ files: [shareFile] }))) {
      try {
        await nav.share({
          files: [shareFile],
          title: 'Naye Photo',
          text: `Fotografía de campaña ${campaign.name}`,
        });
        setDeliveryFeedback('Hoja de compartir abierta correctamente.');
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
      }
    }

    triggerFileDownload(finalBlob, filename);
    setDeliveryFeedback(
      'Este navegador no admite compartir archivos directamente: la foto se descargó al dispositivo.'
    );
  };

  const assistedFilesCount = assistedPkg
    ? assistedPkg.watermarkFile
      ? 3
      : 2
    : 2;

  return (
    <section className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
            {campaign.name} · {capture.aspectRatio} ·{' '}
            {capture.quality === 'high' ? 'Calidad Alta' : 'Estándar ligera'}
          </span>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Generación, vista previa y entrega
          </h1>
        </div>
        <button
          type="button"
          onClick={onBackToCapture}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Repetir toma/ajuste
        </button>
      </div>

      {/* Estado del plan de IA y acción principal */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Plan de IA configurado
            </span>
            <p className="text-base font-medium text-slate-900 dark:text-slate-100">
              {aiConfig.mode === 'api_key'
                ? `Modo API Key propia (Hoy: ${dailyUsage.count}/${aiConfig.dailyLimit})`
                : 'Modo Flujo Asistido sin costo de API (Gemini Web / App)'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAiPlan}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <KeyIcon className="h-4 w-4" />
            Conectar Cuenta / Plan IA
          </button>
        </div>

        {/* Estado informativo rápido sobre marca de agua */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-950/60">
          <span className="text-slate-700 dark:text-slate-300">
            {preloadedWatermark
              ? `Marca de agua precargada (${CORNER_LABELS[watermark.corner]}): te preguntaremos si deseas incluirla antes de enviar.`
              : 'Sin marca de agua precargada: se enviará sin logotipo.'}
          </span>
          <button
            type="button"
            onClick={onOpenWatermarkSettings}
            className="font-semibold text-[#1E3A8A] hover:underline dark:text-blue-400"
          >
            {preloadedWatermark ? 'Configurar' : 'Cargar logotipo'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            disabled={generating}
            onClick={handlePrimaryAction}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-3.5 text-base font-semibold text-[#F8FAFC] transition hover:bg-[#172E6E] disabled:opacity-50"
          >
            <SparkIcon className="h-5 w-5" />
            <span>
              {generating
                ? 'Preparando imágenes...'
                : aiConfig.mode === 'api_key'
                  ? 'Generar Foto con IA'
                  : 'Preparar y Abrir en Gemini'}
            </span>
          </button>

          {aiConfig.mode === 'api_key' ? (
            <button
              type="button"
              disabled={generating}
              onClick={() => startFlowWithWatermarkCheck('assisted')}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3.5 text-sm font-medium text-slate-800 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <ExternalLinkIcon className="h-4 w-4" />
              <span>Preparar y Abrir en Gemini (0 API)</span>
            </button>
          ) : assistedPkg ? (
            <button
              type="button"
              onClick={() => setAssistedModalOpen(true)}
              className="flex items-center justify-center gap-2 rounded-xl border border-[#1E3A8A] bg-white px-4 py-3.5 text-sm font-semibold text-[#1E3A8A] transition hover:bg-blue-50 dark:border-blue-400 dark:bg-slate-950 dark:text-blue-300 dark:hover:bg-slate-800"
            >
              <ExternalLinkIcon className="h-4 w-4" />
              <span>Ver instrucciones y abrir Gemini</span>
            </button>
          ) : (
            <div className="relative overflow-hidden rounded-xl border border-slate-300 bg-white text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800">
              <div className="pointer-events-none flex items-center justify-center gap-2 px-4 py-3.5 text-sm font-medium">
                <UploadIcon className="h-4 w-4" />
                <span>Cargar imagen ya generada (opcional)</span>
              </div>
              <input
                type="file"
                accept="image/*"
                aria-label="Cargar imagen generada"
                onClick={(e) => {
                  e.currentTarget.value = '';
                }}
                onChange={handleImportGeneratedFile}
                className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
              />
            </div>
          )}
        </div>

        {/* Detalle de instrucción ultracorta */}
        <details className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
          <summary className="cursor-pointer text-sm font-medium text-slate-700 dark:text-slate-300">
            Ver instrucción optimizada (mínimo consumo de tokens)
          </summary>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {compactPromptPreview}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopyAssistedPrompt}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <CopyIcon className="h-4 w-4" />
              Copiar instrucción
            </button>
          </div>
        </details>

        {error && (
          <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:bg-red-950/60 dark:text-red-300">
            {error}
          </p>
        )}

        {infoMessage && (
          <p className="rounded-xl bg-blue-50 px-3.5 py-2.5 text-sm text-[#1E3A8A] dark:bg-blue-950/40 dark:text-blue-200">
            {infoMessage}
          </p>
        )}
      </div>

      {/* Vista previa final con control de marca de agua en tiempo real */}
      {finalPreviewUrl && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Vista previa final ({capture.aspectRatio})
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {renderingWatermark
                  ? 'Actualizando composición local...'
                  : finalBlob
                    ? `Lista para entrega · ${formatBytes(finalBlob.size)}`
                    : 'Lista para entrega'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleWatermarkEnabled}
                aria-pressed={watermark.enabled}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
                  watermark.enabled
                    ? 'border-[#1E3A8A] bg-[#1E3A8A] text-[#F8FAFC]'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                }`}
              >
                <StampIcon className="h-4 w-4" />
                {watermark.enabled
                  ? 'Marca de agua: Activada'
                  : 'Marca de agua: Desactivada'}
              </button>
              <button
                type="button"
                onClick={onOpenWatermarkSettings}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Ajustar
              </button>
            </div>
          </div>

          {watermarkWarning && (
            <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
              {watermarkWarning}
            </p>
          )}

          <div className="flex justify-center rounded-xl border border-slate-200 bg-slate-100 p-3 dark:border-slate-800 dark:bg-slate-950">
            <div
              style={{ aspectRatio: ASPECT_CSS_MAP[capture.aspectRatio] }}
              className="max-h-[62dvh] w-full max-w-md overflow-hidden rounded-xl border border-slate-300 bg-slate-900 shadow-sm dark:border-slate-700"
            >
              <img
                src={finalPreviewUrl}
                alt="Resultado final generado por Naye Photo"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          {/* Botones principales de entrega */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={handleSaveToPhone}
              className="flex items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-3.5 text-base font-semibold text-[#F8FAFC] transition hover:bg-[#172E6E]"
            >
              <DownloadIcon className="h-5 w-5" />
              <span>Guardar en el teléfono</span>
            </button>

            <button
              type="button"
              onClick={handleNativeShare}
              className="flex items-center justify-center gap-2 rounded-xl border border-[#1E3A8A] bg-white px-4 py-3.5 text-base font-semibold text-[#1E3A8A] transition hover:bg-blue-50 dark:border-blue-400 dark:bg-slate-950 dark:text-[#F8FAFC] dark:hover:bg-slate-800"
            >
              <ShareIcon className="h-5 w-5" />
              <span>Compartir</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={onBackToCapture}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            >
              <RotateCcwIcon className="h-4 w-4" />
              Repetir toma/ajuste
            </button>

            <span className="text-xs text-slate-500 dark:text-slate-400">
              Entrega directa desde tu dispositivo · 0 almacenamiento en la nube
            </span>
          </div>

          {deliveryFeedback && (
            <p className="rounded-xl bg-slate-100 px-3.5 py-2.5 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {deliveryFeedback}
            </p>
          )}
        </div>
      )}

      {/* Modal 1: Pregunta previa si hay marca de agua precargada (evita doble paso con Gemini) */}
      {pendingTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-3 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-confirmar-marca"
          onClick={() => setPendingTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1E3A8A] text-[#F8FAFC]">
                  <StampIcon className="h-4 w-4" />
                </span>
                <div>
                  <h2
                    id="titulo-confirmar-marca"
                    className="text-lg font-semibold text-slate-900 dark:text-slate-50"
                  >
                    ¿Incluir marca de agua precargada?
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Evita volver a cargar la foto después de generar
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingTarget(null)}
                aria-label="Cancelar"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {watermarkThumbUrl && (
                <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex h-12 w-20 shrink-0 items-center justify-center rounded-lg bg-slate-200/80 p-1.5 dark:bg-slate-800">
                    <img
                      src={watermarkThumbUrl}
                      alt="Logotipo precargado"
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <div className="text-sm text-slate-600 dark:text-slate-300">
                    <p className="font-medium text-slate-900 dark:text-slate-100">
                      Logotipo listo en el dispositivo
                    </p>
                    <p>
                      Posición: {CORNER_LABELS[watermark.corner]} · Opacidad{' '}
                      {Math.round(watermark.opacity * 100)}%
                    </p>
                  </div>
                </div>
              )}

              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {pendingTarget === 'assisted'
                  ? 'Si eliges incluirla, se agregará el logotipo directamente en este primer envío a Gemini junto con su ubicación para obtener la foto final en un solo paso.'
                  : 'Si eliges incluirla, la marca de agua se aplicará automáticamente al recibir la foto generada (0 tokens adicionales).'}
              </p>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-2.5">
              <button
                type="button"
                onClick={() => handleConfirmWatermarkChoice(true)}
                className="w-full rounded-xl bg-[#1E3A8A] px-4 py-3 text-base font-semibold text-[#F8FAFC] transition hover:bg-[#172E6E]"
              >
                Sí, incluir marca de agua
              </button>
              <button
                type="button"
                onClick={() => handleConfirmWatermarkChoice(false)}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                No, enviar sin marca de agua
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Panel frontal iOS/Android con instrucciones paso a paso para Gemini */}
      {assistedModalOpen && assistedPkg && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/75 p-2.5 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-asistente-gemini"
        >
          <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1E3A8A] text-[#F8FAFC]">
                  <SparkIcon className="h-4 w-4" />
                </span>
                <div>
                  <h2
                    id="titulo-asistente-gemini"
                    className="text-lg font-semibold text-slate-900 dark:text-slate-50"
                  >
                    Listo para abrir en Gemini
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Sigue estos 3 pasos rápidos en tu teléfono
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAssistedModalOpen(false)}
                aria-label="Cerrar instrucciones de Gemini"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            </div>

            {/* Aviso frontal de estado de marca de agua */}
            <div
              className={`mt-3 rounded-xl border px-3.5 py-2.5 text-sm font-medium ${
                assistedPkg.watermarkIncluded
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200'
                  : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200'
              }`}
            >
              {assistedPkg.watermarkStatusMessage}
            </div>

            <div className="mt-4 space-y-3">
              {/* Paso 1: Guardar o compartir las 2 o 3 imágenes */}
              <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1E3A8A] text-sm font-semibold text-[#F8FAFC]">
                    1
                  </span>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Guarda las {assistedFilesCount} imágenes en tu teléfono
                  </h3>
                </div>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  En iPhone (iOS), toca el botón azul y elige{' '}
                  <strong>"Guardar {assistedFilesCount} imágenes"</strong> para
                  tenerlas listas en tu galería Fotos (mascota{' '}
                  {formatBytes(assistedPkg.petCompressedBytes)}, fondo{' '}
                  {formatBytes(assistedPkg.backgroundCompressedBytes)}
                  {assistedPkg.watermarkFile ? ' y marca de agua' : ''}).
                </p>

                <button
                  type="button"
                  onClick={handleShareOrSaveAssistedFiles}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-3 text-sm font-semibold text-[#F8FAFC] transition hover:bg-[#172E6E]"
                >
                  <ShareIcon className="h-4 w-4" />
                  <span>
                    Guardar / Compartir {assistedFilesCount} imágenes
                  </span>
                </button>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      triggerFileDownload(
                        assistedPkg.petFile,
                        assistedPkg.petFile.name
                      )
                    }
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    1. Mascota
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      triggerFileDownload(
                        assistedPkg.backgroundFile,
                        assistedPkg.backgroundFile.name
                      )
                    }
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    2. Fondo
                  </button>
                  {assistedPkg.watermarkFile && (
                    <button
                      type="button"
                      onClick={() =>
                        triggerFileDownload(
                          assistedPkg.watermarkFile!,
                          assistedPkg.watermarkFile!.name
                        )
                      }
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      3. Marca de agua
                    </button>
                  )}
                </div>

                {filesActionFeedback && (
                  <p className="rounded-lg bg-white px-3 py-2 text-xs text-slate-700 dark:bg-slate-900 dark:text-slate-200">
                    {filesActionFeedback}
                  </p>
                )}
              </div>

              {/* Paso 2: Copiar instrucción */}
              <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1E3A8A] text-sm font-semibold text-[#F8FAFC]">
                      2
                    </span>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      Copia la instrucción lista
                    </h3>
                  </div>
                  {promptCopiedFeedback && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                      <CheckIcon className="h-3.5 w-3.5" />
                      Copiada
                    </span>
                  )}
                </div>

                <div className="max-h-28 overflow-y-auto rounded-lg border border-slate-200 bg-white p-3 text-sm leading-relaxed text-slate-700 select-all dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
                  {assistedPkg.prompt}
                </div>

                <button
                  type="button"
                  onClick={handleCopyAssistedPrompt}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#1E3A8A] bg-white px-4 py-2.5 text-sm font-semibold text-[#1E3A8A] transition hover:bg-blue-50 dark:border-blue-400 dark:bg-slate-900 dark:text-[#F8FAFC] dark:hover:bg-slate-800"
                >
                  <CopyIcon className="h-4 w-4" />
                  <span>
                    {promptCopiedFeedback
                      ? 'Copiar instrucción nuevamente'
                      : 'Copiar instrucción al portapapeles'}
                  </span>
                </button>
              </div>

              {/* Paso 3: Abrir Gemini directamente (enlace nativo <a> que iOS nunca bloquea) */}
              <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1E3A8A] text-sm font-semibold text-[#F8FAFC]">
                    3
                  </span>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Abre Gemini, adjunta y genera en un solo paso
                  </h3>
                </div>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  En Gemini, toca el botón <strong>+</strong> para adjuntar las{' '}
                  {assistedFilesCount} imágenes guardadas, pega la instrucción y
                  descarga tu foto terminada directamente desde allí.
                </p>

                <a
                  href="https://gemini.google.com/app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-3 text-base font-semibold text-[#F8FAFC] transition hover:bg-[#172E6E]"
                >
                  <ExternalLinkIcon className="h-4 w-4" />
                  <span>Abrir Gemini ahora</span>
                </a>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
              <div className="relative overflow-hidden rounded-lg">
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100">
                  <UploadIcon className="h-4 w-4" />
                  Cargar resultado en Naye Photo (opcional)
                </span>
                <input
                  type="file"
                  accept="image/*"
                  aria-label="Cargar resultado opcional desde Gemini"
                  onClick={(e) => {
                    e.currentTarget.value = '';
                  }}
                  onChange={handleImportGeneratedFile}
                  className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
                />
              </div>

              <button
                type="button"
                onClick={() => setAssistedModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
