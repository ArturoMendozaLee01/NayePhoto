import React from 'react';
import {
  ASPECT_RATIO_OPTIONS,
  AspectRatio,
  ResolutionQuality,
} from '../types/campaign';

interface AspectRatioSelectorProps {
  aspectRatio: AspectRatio;
  quality: ResolutionQuality;
  onChangeAspectRatio: (ratio: AspectRatio) => void;
  onChangeQuality: (quality: ResolutionQuality) => void;
}

function getPreviewBoxSize(widthRatio: number, heightRatio: number): {
  width: number;
  height: number;
} {
  const maxDim = 22;
  if (widthRatio >= heightRatio) {
    return {
      width: maxDim,
      height: Math.max(10, Math.round((maxDim * heightRatio) / widthRatio)),
    };
  }
  return {
    width: Math.max(10, Math.round((maxDim * widthRatio) / heightRatio)),
    height: maxDim,
  };
}

export const AspectRatioSelector: React.FC<AspectRatioSelectorProps> = ({
  aspectRatio,
  quality,
  onChangeAspectRatio,
  onChangeQuality,
}) => {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
            Relación de aspecto
          </span>
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Seleccionada: {aspectRatio}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {ASPECT_RATIO_OPTIONS.map((opt) => {
            const active = aspectRatio === opt.value;
            const box = getPreviewBoxSize(opt.widthRatio, opt.heightRatio);
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChangeAspectRatio(opt.value)}
                aria-pressed={active}
                className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                  active
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
                    : 'border-slate-200 bg-white text-slate-800 hover:border-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-600'
                }`}
              >
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center"
                  aria-hidden="true"
                >
                  <span
                    style={{ width: box.width, height: box.height }}
                    className={`rounded-[3px] border-2 ${
                      active
                        ? 'border-white dark:border-slate-950'
                        : 'border-slate-400 dark:border-slate-500'
                    }`}
                  />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-semibold leading-tight">
                    {opt.label}
                  </span>
                  <span
                    className={`block truncate text-[11px] leading-tight ${
                      active
                        ? 'text-slate-200 dark:text-slate-700'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {opt.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <span className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
          Resolución y ahorro de tokens
        </span>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onChangeQuality('standard')}
            aria-pressed={quality === 'standard'}
            className={`rounded-xl border p-3 text-left transition ${
              quality === 'standard'
                ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
                : 'border-slate-200 bg-white text-slate-800 hover:border-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <span className="block text-xs font-semibold">
              Estándar ligera
            </span>
            <span
              className={`mt-0.5 block text-[11px] ${
                quality === 'standard'
                  ? 'text-slate-200 dark:text-slate-700'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Máx. 1024 px · Mínimo consumo de datos y tokens
            </span>
          </button>

          <button
            type="button"
            onClick={() => onChangeQuality('high')}
            aria-pressed={quality === 'high'}
            className={`rounded-xl border p-3 text-left transition ${
              quality === 'high'
                ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
                : 'border-slate-200 bg-white text-slate-800 hover:border-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <span className="block text-xs font-semibold">Alta</span>
            <span
              className={`mt-0.5 block text-[11px] ${
                quality === 'high'
                  ? 'text-slate-200 dark:text-slate-700'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Máx. 1280 px · Mayor detalle para impresión o zoom
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
