import React, { useState } from 'react';
import {
  AspectRatio,
  Campaign,
  CaptureState,
  ResolutionQuality,
} from '../types/campaign';
import { compressImageForAi, formatBytes } from '../utils/imageCompressor';
import { AspectRatioSelector } from './AspectRatioSelector';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CameraIcon,
  CheckIcon,
  PhotoIcon,
  PlusIcon,
} from './Icons';

interface PhotoCaptureFlowProps {
  campaign: Campaign;
  backdropUrls: Record<string, string>;
  capture: CaptureState;
  onUpdateCapture: (partial: Partial<CaptureState>) => void;
  onAddBackdropToCampaign: (campaignId: string, file: File) => Promise<void>;
  onBackToCampaigns: () => void;
  onProceedToGenerate: () => void;
}

const ASPECT_CSS_MAP: Record<AspectRatio, string> = {
  '9:16': '9 / 16',
  '16:9': '16 / 9',
  '1:1': '1 / 1',
  '3:2': '3 / 2',
  '4:3': '4 / 3',
  '4:5': '4 / 5',
};

export const PhotoCaptureFlow: React.FC<PhotoCaptureFlowProps> = ({
  campaign,
  backdropUrls,
  capture,
  onUpdateCapture,
  onAddBackdropToCampaign,
  onBackToCampaigns,
  onProceedToGenerate,
}) => {
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [uploadingBg, setUploadingBg] = useState(false);
  const [photoInfo, setPhotoInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSelectPetPhoto = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setProcessingPhoto(true);
    setError(null);

    try {
      const compressed = await compressImageForAi(file, {
        maxDimension: 1280,
        quality: 0.86,
        preferJpeg: true,
      });

      if (capture.petPreviewUrl) {
        URL.revokeObjectURL(capture.petPreviewUrl);
      }

      const previewUrl = URL.createObjectURL(compressed.blob);
      onUpdateCapture({
        petFile: compressed.blob,
        petPreviewUrl: previewUrl,
      });
      setPhotoInfo(
        `Optimizada localmente: ${formatBytes(compressed.originalBytes)} a ${formatBytes(
          compressed.compressedBytes
        )}`
      );
    } catch {
      setError(
        'No se pudo procesar la fotografía de la mascota. Intenta tomarla nuevamente.'
      );
    } finally {
      setProcessingPhoto(false);
      e.target.value = '';
    }
  };

  const handleUploadExtraBackdrop = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBg(true);
    setError(null);
    try {
      await onAddBackdropToCampaign(campaign.id, file);
    } catch {
      setError('No se pudo agregar el nuevo fondo a la campaña.');
    } finally {
      setUploadingBg(false);
      e.target.value = '';
    }
  };

  const selectedBgId =
    capture.selectedBackgroundId &&
    campaign.backgroundIds.includes(capture.selectedBackgroundId)
      ? capture.selectedBackgroundId
      : campaign.backgroundIds[0] ?? null;

  const canContinue = Boolean(capture.petFile && selectedBgId);

  return (
    <section className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Campaña activa: {campaign.name}
          </span>
          <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Captura con croma en recepción
          </h1>
        </div>
        <button
          type="button"
          onClick={onBackToCampaigns}
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          Campañas
        </button>
      </div>

      {/* Bloque 1: Captura de foto frente al croma */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            1. Fotografía de la mascota frente al croma
          </h2>
          {photoInfo && (
            <span className="text-[11px] text-emerald-700 dark:text-emerald-400">
              {photoInfo}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3.5 text-sm font-medium text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200">
            <CameraIcon className="h-5 w-5" />
            <span>
              {processingPhoto ? 'Procesando...' : 'Tomar foto con cámara'}
            </span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              disabled={processingPhoto}
              onChange={handleSelectPetPhoto}
              className="hidden"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-3.5 text-sm font-medium text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800">
            <PhotoIcon className="h-5 w-5" />
            <span>Elegir de galería</span>
            <input
              type="file"
              accept="image/*"
              disabled={processingPhoto}
              onChange={handleSelectPetPhoto}
              className="hidden"
            />
          </label>
        </div>

        {capture.petPreviewUrl ? (
          <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-slate-100 p-3 dark:border-slate-800 dark:bg-slate-950">
            <div
              style={{ aspectRatio: ASPECT_CSS_MAP[capture.aspectRatio] }}
              className="relative max-h-72 w-full max-w-xs overflow-hidden rounded-xl border border-slate-300 bg-slate-900 shadow-sm dark:border-slate-700"
            >
              <img
                src={capture.petPreviewUrl}
                alt="Vista previa de mascota frente al croma"
                className="h-full w-full object-cover"
              />
              <span className="absolute bottom-2 right-2 rounded-md bg-slate-950/75 px-2 py-0.5 text-[11px] font-medium text-white">
                Encuadre {capture.aspectRatio}
              </span>
            </div>
            <p className="mt-2 text-center text-[11px] text-slate-500 dark:text-slate-400">
              El marco se ajusta automáticamente a la relación de aspecto
              seleccionada.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-950/50 dark:text-slate-400">
            Toma la foto con buena luz frontal y el croma sin arrugas para una
            integración más limpia.
          </div>
        )}
      </div>

      {/* Bloque 2: Selección de fondo de la campaña */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              2. Elegir fondo de campaña
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Selecciona uno de los fondos locales de {campaign.name}
            </p>
          </div>
          {campaign.backgroundIds.length < 5 && (
            <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
              <PlusIcon className="h-3.5 w-3.5" />
              <span>{uploadingBg ? 'Subiendo...' : 'Agregar fondo'}</span>
              <input
                type="file"
                accept="image/*"
                disabled={uploadingBg}
                onChange={handleUploadExtraBackdrop}
                className="hidden"
              />
            </label>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
          {campaign.backgroundIds.map((bgId, index) => {
            const url = backdropUrls[bgId];
            const selected = selectedBgId === bgId;
            const label =
              campaign.backgroundLabels[bgId] ?? `Fondo ${index + 1}`;
            return (
              <button
                key={bgId}
                type="button"
                onClick={() =>
                  onUpdateCapture({ selectedBackgroundId: bgId })
                }
                className={`group relative overflow-hidden rounded-xl border-2 text-left transition ${
                  selected
                    ? 'border-slate-900 ring-2 ring-slate-900/20 dark:border-slate-100 dark:ring-slate-100/20'
                    : 'border-slate-200 hover:border-slate-400 dark:border-slate-800 dark:hover:border-slate-600'
                }`}
              >
                <div className="aspect-square w-full bg-slate-200 dark:bg-slate-800">
                  {url && (
                    <img
                      src={url}
                      alt={label}
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
                {selected && (
                  <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950">
                    <CheckIcon className="h-3 w-3" />
                  </span>
                )}
                <span className="block truncate bg-white/95 px-1.5 py-1 text-[10px] font-medium text-slate-700 dark:bg-slate-900/95 dark:text-slate-300">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bloque 3: Modo de integración (accesorios vs solo fondo) */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          3. Instrucciones y accesorios opcionales
        </h2>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() =>
              onUpdateCapture({ applyCampaignInstructions: true })
            }
            aria-pressed={capture.applyCampaignInstructions}
            className={`rounded-xl border p-3 text-left transition ${
              capture.applyCampaignInstructions
                ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
                : 'border-slate-200 bg-white text-slate-800 hover:border-slate-400 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200'
            }`}
          >
            <span className="block text-xs font-semibold">
              Aplicar instrucciones y accesorios de campaña
            </span>
            <span
              className={`mt-0.5 block text-[11px] ${
                capture.applyCampaignInstructions
                  ? 'text-slate-200 dark:text-slate-700'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Usa el prompt de {campaign.name} con ambientación y detalles
              opcionales.
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateCapture({
                applyCampaignInstructions: false,
                optionalAccessoryNote: '',
              })
            }
            aria-pressed={!capture.applyCampaignInstructions}
            className={`rounded-xl border p-3 text-left transition ${
              !capture.applyCampaignInstructions
                ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
                : 'border-slate-200 bg-white text-slate-800 hover:border-slate-400 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200'
            }`}
          >
            <span className="block text-xs font-semibold">
              Solo cambio de fondo
            </span>
            <span
              className={`mt-0.5 block text-[11px] ${
                !capture.applyCampaignInstructions
                  ? 'text-slate-200 dark:text-slate-700'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Integra a la mascota con luz natural sin agregar accesorios.
            </span>
          </button>
        </div>

        {capture.applyCampaignInstructions && (
          <div className="space-y-1">
            <label
              htmlFor="nota-accesorio-opcional"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Accesorio puntual solicitado por el cliente (opcional)
            </label>
            <input
              id="nota-accesorio-opcional"
              type="text"
              value={capture.optionalAccessoryNote}
              onChange={(e) =>
                onUpdateCapture({ optionalAccessoryNote: e.target.value })
              }
              placeholder="Ej. bufanda roja tejida, diadema de reno, corbatín festivo..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-slate-200"
            />
          </div>
        )}
      </div>

      {/* Bloque 4: Relación de aspecto y resolución */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
          4. Formato de salida y calidad
        </h2>
        <AspectRatioSelector
          aspectRatio={capture.aspectRatio}
          quality={capture.quality}
          onChangeAspectRatio={(ratio: AspectRatio) =>
            onUpdateCapture({ aspectRatio: ratio })
          }
          onChangeQuality={(quality: ResolutionQuality) =>
            onUpdateCapture({ quality })
          }
        />
      </div>

      {error && (
        <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:bg-red-950/60 dark:text-red-300">
          {error}
        </p>
      )}

      <div className="sticky bottom-3 z-20">
        <button
          type="button"
          disabled={!canContinue}
          onClick={onProceedToGenerate}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-5 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
        >
          <span>Continuar a Generar Foto con IA</span>
          <ArrowRightIcon className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
};
