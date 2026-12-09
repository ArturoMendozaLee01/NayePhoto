import React, { useEffect, useState } from 'react';
import { Campaign } from '../types/campaign';
import {
  compressImageForAi,
  formatBytes,
} from '../utils/imageCompressor';
import { saveImageBlob } from '../utils/storage';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  CloseIcon,
  TrashIcon,
  UploadIcon,
} from './Icons';

interface CampaignModalProps {
  open: boolean;
  onClose: () => void;
  onCreateCampaign: (campaign: Campaign) => void;
}

interface PendingBackdrop {
  id: string;
  label: string;
  blob: Blob;
  previewUrl: string;
  originalBytes: number;
  compressedBytes: number;
}

const NAME_SUGGESTIONS = [
  'Primavera',
  'Día del Animal',
  'Cumpleaños',
  'San Valentín',
  'Aniversario',
];

function buildDefaultPromptForName(name: string): string {
  const clean = name.trim() || 'esta campaña';
  return `Integrar a la mascota del croma en el fondo de ${clean} seleccionado, manteniendo iluminación natural y coherente, rostro, ojos y pelaje intactos, con accesorios opcionales sutiles acordes a ${clean} si el cliente lo solicita.`;
}

export const CampaignModal: React.FC<CampaignModalProps> = ({
  open,
  onClose,
  onCreateCampaign,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [name, setName] = useState('');
  const [prompt, setPrompt] = useState('');
  const [promptTouched, setPromptTouched] = useState(false);
  const [backdrops, setBackdrops] = useState<PendingBackdrop[]>([]);
  const [compressing, setCompressing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      backdrops.forEach((b) => URL.revokeObjectURL(b.previewUrl));
      setStep(1);
      setName('');
      setPrompt('');
      setPromptTouched(false);
      setBackdrops([]);
      setError(null);
      setCompressing(false);
      setSaving(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const handleSelectSuggestion = (suggestion: string) => {
    setName(suggestion);
    if (!promptTouched) {
      setPrompt(buildDefaultPromptForName(suggestion));
    }
    setError(null);
  };

  const handleNameChange = (value: string) => {
    setName(value);
    if (!promptTouched) {
      setPrompt(buildDefaultPromptForName(value));
    }
    setError(null);
  };

  const handleUploadBackdrops = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const remainingSlots = 5 - backdrops.length;
    if (remainingSlots <= 0) {
      setError('Puedes cargar hasta 5 fotografías de fondo por campaña.');
      e.target.value = '';
      return;
    }

    const toProcess = files.slice(0, remainingSlots);
    setCompressing(true);
    setError(null);

    try {
      const created: PendingBackdrop[] = [];
      for (let i = 0; i < toProcess.length; i++) {
        const file = toProcess[i];
        const compressed = await compressImageForAi(file, {
          maxDimension: 1280,
          quality: 0.82,
          preferJpeg: true,
        });
        const id = `bg-custom-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 7)}-${i}`;
        created.push({
          id,
          label: `Fondo ${backdrops.length + i + 1}`,
          blob: compressed.blob,
          previewUrl: URL.createObjectURL(compressed.blob),
          originalBytes: compressed.originalBytes,
          compressedBytes: compressed.compressedBytes,
        });
      }
      setBackdrops((prev) => [...prev, ...created]);
    } catch {
      setError(
        'No se pudo comprimir una de las fotografías seleccionadas. Intenta con archivos JPG, PNG o WebP.'
      );
    } finally {
      setCompressing(false);
      e.target.value = '';
    }
  };

  const handleRemoveBackdrop = (id: string) => {
    setBackdrops((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleNext = () => {
    setError(null);
    if (step === 1) {
      if (name.trim().length < 2) {
        setError('Escribe un nombre para la nueva campaña.');
        return;
      }
      if (!prompt.trim()) {
        setPrompt(buildDefaultPromptForName(name));
      }
      setStep(2);
      return;
    }
    if (step === 2) {
      if (prompt.trim().length < 10) {
        setError(
          'Redacta brevemente cómo debe integrarse la mascota y qué estilo deseas.'
        );
        return;
      }
      setStep(3);
      return;
    }
    if (step === 3) {
      if (backdrops.length < 3) {
        setError('Sube entre 3 y 5 fotografías de fondo para continuar.');
        return;
      }
      setStep(4);
    }
  };

  const handleSaveAndActivate = async () => {
    setSaving(true);
    setError(null);
    try {
      for (const item of backdrops) {
        await saveImageBlob(item.id, item.blob);
      }

      const backgroundLabels: Record<string, string> = {};
      backdrops.forEach((b, idx) => {
        backgroundLabels[b.id] = b.label || `Fondo ${idx + 1}`;
      });

      const finalPrompt = prompt.trim();
      const newCampaign: Campaign = {
        id: `camp-${Date.now()}`,
        name: name.trim(),
        subtitle: `Campaña personalizada (${backdrops.length} fondos)`,
        isDefault: false,
        defaultPrompt: finalPrompt,
        prompt: finalPrompt,
        backgroundIds: backdrops.map((b) => b.id),
        backgroundLabels,
        createdAt: Date.now(),
      };

      onCreateCampaign(newCampaign);
      onClose();
    } catch {
      setError(
        'No se pudieron guardar los fondos localmente. Verifica el espacio disponible en el teléfono.'
      );
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-nueva-campana"
      onClick={onClose}
    >
      <div
        className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
          <div>
            <h2
              id="titulo-nueva-campana"
              className="text-base font-semibold text-slate-900 dark:text-slate-50"
            >
              Crear nueva campaña
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Paso {step} de 4 · Asistente guiado local
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar asistente de campaña"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3 grid grid-cols-4 gap-1.5" aria-hidden="true">
          {[1, 2, 3, 4].map((index) => (
            <div
              key={index}
              className={`h-1.5 rounded-full transition ${
                index <= step
                  ? 'bg-slate-900 dark:bg-slate-100'
                  : 'bg-slate-200 dark:bg-slate-800'
              }`}
            />
          ))}
        </div>

        <div className="mt-4 space-y-4">
          {step === 1 && (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="nombre-nueva-campana"
                  className="block text-sm font-medium text-slate-900 dark:text-slate-100"
                >
                  Paso 1: Nombre de la campaña
                </label>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Identifica la temporada o evento especial para el equipo de
                  recepción.
                </p>
                <input
                  id="nombre-nueva-campana"
                  type="text"
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="Ej. Primavera, Día del Animal, Cumpleaños..."
                  autoFocus
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-slate-200"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                  Sugerencias rápidas:
                </span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {NAME_SUGGESTIONS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => handleSelectSuggestion(item)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-slate-400 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-2.5">
              <label
                htmlFor="prompt-nueva-campana"
                className="block text-sm font-medium text-slate-900 dark:text-slate-100"
              >
                Paso 2: Instrucciones / prompt de estilo y accesorios
              </label>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Define la iluminación, atmósfera y accesorios opcionales para{' '}
                <strong className="text-slate-800 dark:text-slate-200">
                  {name}
                </strong>
                . Podrás editarlo en cualquier momento.
              </p>
              <textarea
                id="prompt-nueva-campana"
                rows={5}
                value={prompt}
                onChange={(e) => {
                  setPrompt(e.target.value);
                  setPromptTouched(true);
                }}
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm leading-relaxed text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-slate-200"
              />
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Paso 3: Subir de 3 a 5 fotografías de fondo
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Se comprimen automáticamente en el teléfono y se guardan solo
                  en almacenamiento local ({backdrops.length}/5 cargados, mínimo
                  3).
                </p>
              </div>

              {backdrops.length < 5 && (
                <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center transition hover:border-slate-500 dark:border-slate-700 dark:bg-slate-950/60">
                  <UploadIcon className="h-5 w-5 text-slate-500 dark:text-slate-400" />
                  <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                    {compressing
                      ? 'Comprimiendo fotografías...'
                      : 'Seleccionar fotografías de fondo desde el dispositivo'}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Puedes elegir varias imágenes a la vez (máximo 5)
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={compressing}
                    onChange={handleUploadBackdrops}
                    className="hidden"
                  />
                </label>
              )}

              {backdrops.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {backdrops.map((item, idx) => (
                    <div
                      key={item.id}
                      className="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950"
                    >
                      <img
                        src={item.previewUrl}
                        alt={`Fondo ${idx + 1}`}
                        className="aspect-square w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveBackdrop(item.id)}
                        aria-label={`Quitar fondo ${idx + 1}`}
                        className="absolute right-1.5 top-1.5 rounded-lg bg-slate-950/75 p-1 text-white hover:bg-red-600"
                      >
                        <TrashIcon className="h-3.5 w-3.5" />
                      </button>
                      <div className="bg-white/95 px-1.5 py-1 text-[10px] text-slate-600 dark:bg-slate-900/95 dark:text-slate-300">
                        {formatBytes(item.compressedBytes)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Paso 4: Confirmar y activar campaña
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  La campaña se guardará en el dispositivo y quedará activa de
                  inmediato.
                </p>
              </div>

              <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Nombre
                  </span>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {name}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Instrucciones / Prompt
                  </span>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {prompt}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Fondos listos ({backdrops.length})
                  </span>
                  <div className="mt-1.5 flex gap-1.5">
                    {backdrops.map((item, idx) => (
                      <img
                        key={item.id}
                        src={item.previewUrl}
                        alt={`Miniatura ${idx + 1}`}
                        className="h-12 w-12 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {error && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/60 dark:text-red-300">
              {error}
            </p>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-3 dark:border-slate-800">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep((prev) => (prev - 1) as 1 | 2 | 3 | 4);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ArrowLeftIcon className="h-3.5 w-3.5" />
              Anterior
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancelar
            </button>
          )}

          {step < 4 ? (
            <button
              type="button"
              onClick={handleNext}
              disabled={compressing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-slate-800 disabled:opacity-40 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
            >
              Siguiente
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSaveAndActivate}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
            >
              <CheckIcon className="h-3.5 w-3.5" />
              {saving ? 'Guardando...' : 'Guardar y activar'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
