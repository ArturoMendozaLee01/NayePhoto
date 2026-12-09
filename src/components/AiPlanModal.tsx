import React, { useState } from 'react';
import {
  AiPlanConfig,
  DailyUsageRecord,
} from '../types/campaign';
import { CloseIcon, KeyIcon, RotateCcwIcon } from './Icons';

interface AiPlanModalProps {
  open: boolean;
  config: AiPlanConfig;
  dailyUsage: DailyUsageRecord;
  onSave: (config: AiPlanConfig) => void;
  onResetUsage: () => void;
  onClose: () => void;
}

const PRESET_MODELS = [
  {
    value: 'gemini-2.5-flash-image',
    label: 'gemini-2.5-flash-image (Recomendado)',
  },
  {
    value: 'gemini-2.0-flash-exp-image-generation',
    label: 'gemini-2.0-flash-exp-image-generation',
  },
];

export const AiPlanModal: React.FC<AiPlanModalProps> = ({
  open,
  config,
  dailyUsage,
  onSave,
  onResetUsage,
  onClose,
}) => {
  const [draft, setDraft] = useState<AiPlanConfig>(config);
  const [showKey, setShowKey] = useState(false);

  React.useEffect(() => {
    if (open) setDraft(config);
  }, [open, config]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...draft,
      apiKey: draft.apiKey.trim(),
      model: draft.model.trim() || 'gemini-2.5-flash-image',
      dailyLimit: Math.max(1, Math.min(500, Number(draft.dailyLimit) || 25)),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-plan-ia"
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100">
              <KeyIcon className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="titulo-plan-ia"
                className="text-base font-semibold text-slate-900 dark:text-slate-50"
              >
                Conectar Cuenta / Plan IA
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sin servidores intermedios · Tus credenciales quedan solo en este
                dispositivo
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar configuración de cuenta IA"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="space-y-2">
            <span className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Elige cómo operar según tu plan
            </span>

            <label
              className={`block cursor-pointer rounded-xl border p-3.5 transition ${
                draft.mode === 'api_key'
                  ? 'border-slate-900 bg-slate-50 dark:border-slate-100 dark:bg-slate-950/70'
                  : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950/30'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <input
                  type="radio"
                  name="ai_mode"
                  checked={draft.mode === 'api_key'}
                  onChange={() => setDraft({ ...draft, mode: 'api_key' })}
                  className="mt-0.5 accent-slate-900 dark:accent-slate-100"
                />
                <div>
                  <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    Modo 1: API Key propia (Google AI Studio)
                  </span>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    Genera la fotografía directamente dentro de Naye Photo
                    usando tu cuenta gratuita o de pago de Google AI Studio, con
                    compresión automática y contador local de cuota diaria.
                  </p>
                </div>
              </div>
            </label>

            <label
              className={`block cursor-pointer rounded-xl border p-3.5 transition ${
                draft.mode === 'assisted_gemini'
                  ? 'border-slate-900 bg-slate-50 dark:border-slate-100 dark:bg-slate-950/70'
                  : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950/30'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <input
                  type="radio"
                  name="ai_mode"
                  checked={draft.mode === 'assisted_gemini'}
                  onChange={() =>
                    setDraft({ ...draft, mode: 'assisted_gemini' })
                  }
                  className="mt-0.5 accent-slate-900 dark:accent-slate-100"
                />
                <div>
                  <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    Modo 2: Flujo Asistido sin costo de API (Gemini Web / App)
                  </span>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    Copia automáticamente la instrucción ultracorta, prepara las
                    dos imágenes comprimidas y abre tu suscripción personal de
                    Gemini (gratuita o Pro) en el teléfono sin consumir API.
                  </p>
                </div>
              </div>
            </label>
          </div>

          {draft.mode === 'api_key' && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="space-y-1">
                <label
                  htmlFor="campo-api-key"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  API Key de Google AI Studio
                </label>
                <div className="flex gap-2">
                  <input
                    id="campo-api-key"
                    type={showKey ? 'text' : 'password'}
                    value={draft.apiKey}
                    onChange={(e) =>
                      setDraft({ ...draft, apiKey: e.target.value })
                    }
                    placeholder="AIzaSy..."
                    autoComplete="off"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-200"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    className="shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    {showKey ? 'Ocultar' : 'Mostrar'}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Se guarda únicamente en localStorage de este teléfono.
                </p>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="campo-modelo-ia"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Modelo de generación de imagen
                </label>
                <select
                  id="campo-modelo-ia"
                  value={
                    PRESET_MODELS.some((m) => m.value === draft.model)
                      ? draft.model
                      : '__custom'
                  }
                  onChange={(e) => {
                    if (e.target.value !== '__custom') {
                      setDraft({ ...draft, model: e.target.value });
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {PRESET_MODELS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                  <option value="__custom">Modelo personalizado</option>
                </select>
                <input
                  type="text"
                  value={draft.model}
                  onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                  placeholder="Nombre exacto del modelo"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <div>
                  <span className="block text-xs font-medium text-slate-800 dark:text-slate-200">
                    Contador local diario: {dailyUsage.count} / {draft.dailyLimit}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Protege tu cuota diaria gratuita o presupuesto.
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={draft.dailyLimit}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        dailyLimit: Number(e.target.value),
                      })
                    }
                    aria-label="Límite diario de generaciones"
                    className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={onResetUsage}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    <RotateCcwIcon className="h-3.5 w-3.5" />
                    Reiniciar
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
            >
              Guardar plan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
