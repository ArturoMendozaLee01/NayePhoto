import React from 'react';
import {
  AiPlanConfig,
  AppScreen,
  ThemeMode,
} from '../types/campaign';
import {
  CameraIcon,
  HelpIcon,
  KeyIcon,
  MoonIcon,
  StampIcon,
  SunIcon,
} from './Icons';

interface HeaderControlsProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenGuide: () => void;
  onOpenAiPlan: () => void;
  onOpenWatermark: () => void;
  aiConfig: AiPlanConfig;
  watermarkEnabled: boolean;
  currentScreen: AppScreen;
  onNavigateScreen: (screen: AppScreen) => void;
  canOpenResult: boolean;
}

export const HeaderControls: React.FC<HeaderControlsProps> = ({
  theme,
  onToggleTheme,
  onOpenGuide,
  onOpenAiPlan,
  onOpenWatermark,
  aiConfig,
  watermarkEnabled,
  currentScreen,
  onNavigateScreen,
  canOpenResult,
}) => {
  const apiReady =
    aiConfig.mode === 'api_key' && aiConfig.apiKey.trim().length > 0;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
        <button
          type="button"
          onClick={() => onNavigateScreen('campaigns')}
          className="flex items-center gap-2 text-left focus:outline-none"
          aria-label="Ir al inicio de Naye Photo"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950">
            <CameraIcon className="h-4 w-4" />
          </span>
          <span className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Naye Photo
          </span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenAiPlan}
            title="Conectar Cuenta / Plan IA"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <KeyIcon className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Conectar Cuenta / Plan IA</span>
            <span className="sm:hidden">Plan IA</span>
            <span
              className={`h-2 w-2 rounded-full ${
                apiReady
                  ? 'bg-emerald-500'
                  : aiConfig.mode === 'assisted_gemini'
                    ? 'bg-sky-500'
                    : 'bg-amber-500'
              }`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={onOpenWatermark}
            title="Configurar marca de agua"
            aria-label="Configurar marca de agua"
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition ${
              watermarkEnabled
                ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-950'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <StampIcon className="h-4 w-4" />
            <span className="hidden md:inline">Marca de agua</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            title={
              theme === 'dark'
                ? 'Cambiar a modo claro'
                : 'Cambiar a modo oscuro'
            }
            aria-label={
              theme === 'dark'
                ? 'Cambiar a modo claro'
                : 'Cambiar a modo oscuro'
            }
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? (
              <SunIcon className="h-4 w-4" />
            ) : (
              <MoonIcon className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenGuide}
            title="Guía de Uso"
            aria-label="Abrir Guía de Uso"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <HelpIcon className="h-4 w-4" />
            <span className="hidden sm:inline">Guía de Uso</span>
            <span className="sm:hidden font-semibold">?</span>
          </button>
        </div>
      </div>

      <nav
        aria-label="Pasos de trabajo"
        className="mx-auto grid max-w-3xl grid-cols-3 border-t border-slate-100 px-3 dark:border-slate-900 sm:px-4"
      >
        {(
          [
            { id: 'campaigns', label: '1. Campañas' },
            { id: 'capture', label: '2. Captura' },
            { id: 'result', label: '3. Generar y entregar' },
          ] as Array<{ id: AppScreen; label: string }>
        ).map((tab) => {
          const active = currentScreen === tab.id;
          const disabled = tab.id === 'result' && !canOpenResult;
          return (
            <button
              key={tab.id}
              type="button"
              disabled={disabled}
              onClick={() => onNavigateScreen(tab.id)}
              className={`border-b-2 py-2 text-center text-xs font-medium transition ${
                active
                  ? 'border-slate-900 text-slate-900 dark:border-slate-100 dark:text-slate-50'
                  : disabled
                    ? 'cursor-not-allowed border-transparent text-slate-400 dark:text-slate-600'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
