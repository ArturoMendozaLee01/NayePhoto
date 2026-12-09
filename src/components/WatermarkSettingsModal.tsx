import React, { useEffect, useState } from 'react';
import {
  WatermarkCorner,
  WatermarkSettings,
} from '../types/campaign';
import { compressWatermarkLogo } from '../utils/imageCompressor';
import {
  deleteImageBlob,
  getImageBlob,
  saveImageBlob,
} from '../utils/storage';
import {
  validateAndCacheWatermarkUrl,
  WATERMARK_CACHE_URL_ID,
  WATERMARK_LOCAL_FILE_ID,
} from '../utils/watermarkRenderer';
import {
  CloseIcon,
  StampIcon,
  TrashIcon,
  UploadIcon,
} from './Icons';

interface WatermarkSettingsModalProps {
  open: boolean;
  settings: WatermarkSettings;
  onChange: (updated: WatermarkSettings) => void;
  onClose: () => void;
}

const CORNERS: Array<{ value: WatermarkCorner; label: string }> = [
  { value: 'top-left', label: 'Superior izquierda' },
  { value: 'top-right', label: 'Superior derecha' },
  { value: 'bottom-left', label: 'Inferior izquierda' },
  { value: 'bottom-right', label: 'Inferior derecha' },
];

export const WatermarkSettingsModal: React.FC<WatermarkSettingsModalProps> = ({
  open,
  settings,
  onChange,
  onClose,
}) => {
  const [urlInput, setUrlInput] = useState(settings.imageUrl);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusError, setStatusError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    setUrlInput(settings.imageUrl);
  }, [settings.imageUrl, open]);

  useEffect(() => {
    if (!open) return;
    let revokedUrl: string | null = null;
    let active = true;

    async function loadPreview() {
      if (settings.sourceType === 'file' && settings.imageId) {
        const blob = await getImageBlob(settings.imageId);
        if (blob && active) {
          revokedUrl = URL.createObjectURL(blob);
          setPreviewUrl(revokedUrl);
          return;
        }
      } else if (settings.sourceType === 'url') {
        if (settings.imageId === WATERMARK_CACHE_URL_ID) {
          const cached = await getImageBlob(WATERMARK_CACHE_URL_ID);
          if (cached && active) {
            revokedUrl = URL.createObjectURL(cached);
            setPreviewUrl(revokedUrl);
            return;
          }
        }
        if (settings.imageUrl.trim() && active) {
          setPreviewUrl(settings.imageUrl.trim());
          return;
        }
      }
      if (active) setPreviewUrl(null);
    }

    loadPreview();

    return () => {
      active = false;
      if (revokedUrl) URL.revokeObjectURL(revokedUrl);
    };
  }, [open, settings.sourceType, settings.imageId, settings.imageUrl]);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setStatusMessage(null);
    setStatusError(false);

    try {
      const optimized = await compressWatermarkLogo(file);
      await saveImageBlob(WATERMARK_LOCAL_FILE_ID, optimized);
      onChange({
        ...settings,
        enabled: true,
        sourceType: 'file',
        imageId: WATERMARK_LOCAL_FILE_ID,
        fileName: file.name,
      });
      setStatusMessage(
        'Logotipo guardado localmente en el dispositivo con transparencia preservada.'
      );
    } catch {
      setStatusError(true);
      setStatusMessage(
        'No se pudo procesar el archivo. Usa una imagen PNG o WebP válida.'
      );
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleValidateUrl = async () => {
    setBusy(true);
    setStatusMessage(null);
    setStatusError(false);

    const res = await validateAndCacheWatermarkUrl(urlInput);
    setBusy(false);
    setStatusError(!res.ok);
    setStatusMessage(res.message);

    if (res.ok) {
      onChange({
        ...settings,
        enabled: true,
        sourceType: 'url',
        imageUrl: urlInput.trim(),
        imageId: res.cachedLocally ? WATERMARK_CACHE_URL_ID : null,
      });
    }
  };

  const handleClearLogo = async () => {
    await deleteImageBlob(WATERMARK_LOCAL_FILE_ID).catch(() => undefined);
    await deleteImageBlob(WATERMARK_CACHE_URL_ID).catch(() => undefined);
    setUrlInput('');
    setPreviewUrl(null);
    setStatusMessage('Logotipo eliminado del almacenamiento local.');
    setStatusError(false);
    onChange({
      ...settings,
      imageId: null,
      imageUrl: '',
      fileName: '',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-marca-agua"
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100">
              <StampIcon className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="titulo-marca-agua"
                className="text-base font-semibold text-slate-900 dark:text-slate-50"
              >
                Marca de agua opcional
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Se aplica localmente con Canvas API · 0 tokens de IA
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar configuración de marca de agua"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 dark:border-slate-800 dark:bg-slate-950/60">
            <div>
              <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Incluir marca de agua
              </span>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {settings.enabled ? 'Activada al exportar y compartir' : 'Desactivada'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.enabled}
              onClick={() =>
                onChange({ ...settings, enabled: !settings.enabled })
              }
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition ${
                settings.enabled
                  ? 'bg-slate-900 dark:bg-slate-100'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition dark:bg-slate-950 ${
                  settings.enabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="space-y-2.5">
            <span className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Origen del logotipo (ej. clínica o marca)
            </span>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChange({ ...settings, sourceType: 'file' })}
                className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  settings.sourceType === 'file'
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                }`}
              >
                Archivo local (PNG / WebP)
              </button>
              <button
                type="button"
                onClick={() => onChange({ ...settings, sourceType: 'url' })}
                className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  settings.sourceType === 'url'
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                }`}
              >
                Enlace directo (URL)
              </button>
            </div>

            {settings.sourceType === 'file' ? (
              <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-center transition hover:border-slate-500 dark:border-slate-700 dark:bg-slate-950/50">
                <UploadIcon className="h-5 w-5 text-slate-500 dark:text-slate-400" />
                <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                  {busy
                    ? 'Optimizando logotipo...'
                    : settings.fileName
                      ? `Cargado: ${settings.fileName} (toca para cambiar)`
                      : 'Seleccionar logotipo PNG transparente o WebP'}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Se almacena localmente en el navegador del teléfono
                </span>
                <input
                  type="file"
                  accept="image/png,image/webp,image/svg+xml"
                  onChange={handleFileChange}
                  disabled={busy}
                  className="hidden"
                />
              </label>
            ) : (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://ejemplo.com/logo-clinica.png"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-slate-300"
                  />
                  <button
                    type="button"
                    onClick={handleValidateUrl}
                    disabled={busy}
                    className="shrink-0 rounded-xl bg-slate-900 px-3 py-2 text-xs font-medium text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
                  >
                    {busy ? 'Validando...' : 'Validar'}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Si el servidor admite CORS, el logotipo se respalda
                  automáticamente en caché local.
                </p>
              </div>
            )}

            {statusMessage && (
              <p
                className={`rounded-lg px-3 py-2 text-xs ${
                  statusError
                    ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                    : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                }`}
              >
                {statusMessage}
              </p>
            )}

            {previewUrl && (
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-100/70 p-2.5 dark:border-slate-800 dark:bg-slate-950">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-20 items-center justify-center rounded-lg bg-slate-200/80 p-1.5 dark:bg-slate-800">
                    <img
                      src={previewUrl}
                      alt="Vista previa del logotipo"
                      className="max-h-full max-w-full object-contain"
                      style={{ opacity: settings.opacity }}
                    />
                  </div>
                  <span className="text-xs text-slate-600 dark:text-slate-300">
                    Vista previa del logotipo activo
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleClearLogo}
                  title="Quitar logotipo"
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
                >
                  <TrashIcon className="h-3.5 w-3.5" />
                  Quitar
                </button>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Posición en la fotografía
            </span>
            <div className="grid grid-cols-2 gap-2">
              {CORNERS.map((item) => {
                const selected = settings.corner === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => onChange({ ...settings, corner: item.value })}
                    className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                      selected
                        ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <div className="flex justify-between text-xs text-slate-700 dark:text-slate-300">
                <span>Tamaño discreto</span>
                <span className="font-medium">{settings.sizePercent}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={30}
                step={1}
                value={settings.sizePercent}
                onChange={(e) =>
                  onChange({
                    ...settings,
                    sizePercent: Number(e.target.value),
                  })
                }
                className="w-full accent-slate-900 dark:accent-slate-100"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-xs text-slate-700 dark:text-slate-300">
                <span>Opacidad</span>
                <span className="font-medium">
                  {Math.round(settings.opacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={15}
                max={95}
                step={5}
                value={Math.round(settings.opacity * 100)}
                onChange={(e) =>
                  onChange({
                    ...settings,
                    opacity: Number(e.target.value) / 100,
                  })
                }
                className="w-full accent-slate-900 dark:accent-slate-100"
              />
            </label>
          </div>
        </div>

        <div className="mt-5 flex justify-end border-t border-slate-200 pt-3 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
};
