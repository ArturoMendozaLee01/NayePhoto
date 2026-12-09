import React, { useEffect, useState } from 'react';
import {
  AiPlanConfig,
  AspectRatio,
  Campaign,
  CaptureState,
  DailyUsageRecord,
  WatermarkSettings,
} from '../types/campaign';
import {
  AssistedPackageResult,
  buildCompactAiPrompt,
  generatePhotoWithApiKey,
  prepareAssistedGeminiPackage,
  triggerFileDownload,
} from '../services/imageAiService';
import { formatBytes } from '../utils/imageCompressor';
import { getImageBlob } from '../utils/storage';
import { renderFinalWatermarkedPhoto } from '../utils/watermarkRenderer';
import {
  ArrowLeftIcon,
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

export const ResultPreview: React.FC<ResultPreviewProps> = ({
  campaign,
  capture,
  aiConfig,
  dailyUsage,
  watermark,
  rawResultBlob,
  onRawResultChange,
  onToggleWatermarkEnabled,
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
  const [finalBlob, setFinalBlob] = useState<Blob | null>(null);
  const [finalPreviewUrl, setFinalPreviewUrl] = useState<string | null>(null);
  const [watermarkWarning, setWatermarkWarning] = useState<string | null>(null);
  const [renderingWatermark, setRenderingWatermark] = useState(false);
  const [deliveryFeedback, setDeliveryFeedback] = useState<string | null>(null);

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
  });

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

    compose();

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [rawResultBlob, capture.aspectRatio, capture.quality, watermark]);

  const handleGenerateApi = async () => {
    if (!capture.petFile || !selectedBgId) {
      setError('Primero selecciona la foto de la mascota y un fondo.');
      return;
    }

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
      setInfoMessage(
        `Imagen generada con compresión previa (mascota ${formatBytes(
          result.petCompressedBytes
        )}, fondo ${formatBytes(
          result.backgroundCompressedBytes
        )}). Usos hoy: ${result.dailyCountAfter}/${aiConfig.dailyLimit}.`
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

  const handlePrepareAssistedGemini = async () => {
    if (!capture.petFile || !selectedBgId) {
      setError('Primero selecciona la foto de la mascota y un fondo.');
      return;
    }

    setGenerating(true);
    setError(null);
    setInfoMessage(null);
    setDeliveryFeedback(null);

    try {
      const bgBlob = await getImageBlob(selectedBgId);
      if (!bgBlob) {
        throw new Error('No se encontró el fondo seleccionado en el dispositivo.');
      }

      const pkg = await prepareAssistedGeminiPackage({
        petBlob: capture.petFile,
        backgroundBlob: bgBlob,
        campaign,
        applyCampaignInstructions: capture.applyCampaignInstructions,
        optionalAccessoryNote: capture.optionalAccessoryNote,
        aspectRatio: capture.aspectRatio,
        quality: capture.quality,
      });

      setAssistedPkg(pkg);
      triggerFileDownload(pkg.petFile, pkg.petFile.name);
      setTimeout(() => {
        triggerFileDownload(pkg.backgroundFile, pkg.backgroundFile.name);
      }, 350);

      setInfoMessage(
        pkg.copiedToClipboard
          ? 'Instrucción copiada y archivos comprimidos descargados. Abre Gemini, adjunta ambas fotos y pega el texto.'
          : 'Archivos comprimidos descargados. Copia la instrucción debajo y abre Gemini para generar sin costo de API.'
      );

      window.open('https://gemini.google.com/app', '_blank', 'noopener,noreferrer');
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

  const handlePrimaryAction = () => {
    if (aiConfig.mode === 'api_key') {
      void handleGenerateApi();
    } else {
      void handlePrepareAssistedGemini();
    }
  };

  const handleImportGeneratedFile = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setDeliveryFeedback(null);
    onRawResultChange(file);
    setInfoMessage(
      'Imagen importada desde Gemini. Ahora puedes activar la marca de agua local, guardarla o compartirla.'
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
    setDeliveryFeedback(
      `Fotografía guardada en el dispositivo (${filename}).`
    );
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

    // Respaldo automático a descarga local si el navegador no soporta compartir archivos
    triggerFileDownload(finalBlob, filename);
    setDeliveryFeedback(
      'Este navegador no admite compartir archivos directamente: la foto se descargó al dispositivo.'
    );
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(compactPromptPreview);
      setInfoMessage('Instrucción ultracorta copiada al portapapeles.');
    } catch {
      setInfoMessage('Selecciona y copia la instrucción manualmente.');
    }
  };

  return (
    <section className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {campaign.name} · {capture.aspectRatio} ·{' '}
            {capture.quality === 'high' ? 'Calidad Alta' : 'Estándar ligera'}
          </span>
          <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Generación, vista previa y entrega
          </h1>
        </div>
        <button
          type="button"
          onClick={onBackToCapture}
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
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
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {aiConfig.mode === 'api_key'
                ? `Modo API Key propia (Hoy: ${dailyUsage.count}/${aiConfig.dailyLimit})`
                : 'Modo Flujo Asistido sin costo de API (Gemini Web / App)'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAiPlan}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <KeyIcon className="h-3.5 w-3.5" />
            Conectar Cuenta / Plan IA
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={generating}
            onClick={handlePrimaryAction}
            className="flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
          >
            <SparkIcon className="h-4 w-4" />
            <span>
              {generating
                ? 'Procesando imágenes...'
                : aiConfig.mode === 'api_key'
                  ? 'Generar Foto con IA'
                  : 'Preparar y Abrir en Gemini'}
            </span>
          </button>

          {aiConfig.mode === 'api_key' ? (
            <button
              type="button"
              disabled={generating}
              onClick={handlePrepareAssistedGemini}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-medium text-slate-800 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <ExternalLinkIcon className="h-4 w-4" />
              <span>Preparar y Abrir en Gemini (0 API)</span>
            </button>
          ) : (
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-medium text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800">
              <UploadIcon className="h-4 w-4" />
              <span>Cargar resultado de Gemini</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleImportGeneratedFile}
                className="hidden"
              />
            </label>
          )}
        </div>

        {/* Detalle de instrucción ultracorta para transparencia y flujo asistido */}
        <details className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
          <summary className="cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300">
            Ver instrucción optimizada (mínimo consumo de tokens)
          </summary>
          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {compactPromptPreview}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopyPrompt}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <CopyIcon className="h-3.5 w-3.5" />
              Copiar instrucción
            </button>
            {assistedPkg && (
              <a
                href="https://gemini.google.com/app"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white dark:bg-slate-100 dark:text-slate-950"
              >
                <ExternalLinkIcon className="h-3.5 w-3.5" />
                Abrir Gemini
              </a>
            )}
          </div>
        </details>

        {assistedPkg && (
          <div className="space-y-2 rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs text-sky-950 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-100">
            <p className="font-medium">
              Paquete asistido listo (mascota{' '}
              {formatBytes(assistedPkg.petCompressedBytes)}, fondo{' '}
              {formatBytes(assistedPkg.backgroundCompressedBytes)}):
            </p>
            <ol className="list-inside list-decimal space-y-0.5 text-[11px] leading-relaxed">
              <li>Abre Gemini y adjunta los dos archivos descargados.</li>
              <li>Pega la instrucción copiada y genera la imagen.</li>
              <li>
                Guarda la imagen generada y cárgala aquí para aplicar tu marca
                de agua local y compartirla.
              </li>
            </ol>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  triggerFileDownload(
                    assistedPkg.petFile,
                    assistedPkg.petFile.name
                  )
                }
                className="rounded-lg border border-sky-300 bg-white px-2.5 py-1 text-[11px] font-medium text-sky-900 dark:border-sky-800 dark:bg-slate-900 dark:text-sky-200"
              >
                Descargar foto mascota
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerFileDownload(
                    assistedPkg.backgroundFile,
                    assistedPkg.backgroundFile.name
                  )
                }
                className="rounded-lg border border-sky-300 bg-white px-2.5 py-1 text-[11px] font-medium text-sky-900 dark:border-sky-800 dark:bg-slate-900 dark:text-sky-200"
              >
                Descargar fondo
              </button>
              <label className="cursor-pointer rounded-lg bg-sky-900 px-2.5 py-1 text-[11px] font-medium text-white dark:bg-sky-200 dark:text-sky-950">
                Cargar imagen generada
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImportGeneratedFile}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        )}

        {error && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/60 dark:text-red-300">
            {error}
          </p>
        )}

        {infoMessage && (
          <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
            {infoMessage}
          </p>
        )}
      </div>

      {/* Vista previa final con control de marca de agua en tiempo real */}
      {finalPreviewUrl && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Vista previa final ({capture.aspectRatio})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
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
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                  watermark.enabled
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                }`}
              >
                <StampIcon className="h-3.5 w-3.5" />
                {watermark.enabled
                  ? 'Marca de agua: Activada'
                  : 'Marca de agua: Desactivada'}
              </button>
              <button
                type="button"
                onClick={onOpenWatermarkSettings}
                className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Ajustar
              </button>
            </div>
          </div>

          {watermarkWarning && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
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
              className="flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
            >
              <DownloadIcon className="h-5 w-5" />
              <span>Guardar en el teléfono</span>
            </button>

            <button
              type="button"
              onClick={handleNativeShare}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-900 bg-white px-4 py-3.5 text-sm font-semibold text-slate-900 transition hover:bg-slate-50 dark:border-slate-100 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <ShareIcon className="h-5 w-5" />
              <span>Compartir</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={onBackToCapture}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            >
              <RotateCcwIcon className="h-3.5 w-3.5" />
              Repetir toma/ajuste
            </button>

            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Entrega directa desde tu dispositivo · 0 almacenamiento en la nube
            </span>
          </div>

          {deliveryFeedback && (
            <p className="rounded-xl bg-slate-100 px-3 py-2 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {deliveryFeedback}
            </p>
          )}
        </div>
      )}
    </section>
  );
};
