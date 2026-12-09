import React, { useEffect, useState } from 'react';
import { Campaign } from '../types/campaign';
import { CloseIcon, EditIcon, RotateCcwIcon } from './Icons';

interface CampaignInstructionsButtonProps {
  campaign: Campaign;
  onUpdatePrompt: (campaignId: string, newPrompt: string) => void;
  onResetPrompt: (campaignId: string) => void;
}

export const CampaignInstructionsButton: React.FC<
  CampaignInstructionsButtonProps
> = ({ campaign, onUpdatePrompt, onResetPrompt }) => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(campaign.prompt);

  useEffect(() => {
    setDraft(campaign.prompt);
  }, [campaign.id, campaign.prompt, open]);

  const isModified = campaign.prompt.trim() !== campaign.defaultPrompt.trim();

  const handleSave = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    onUpdatePrompt(campaign.id, trimmed);
    setOpen(false);
  };

  const handleReset = () => {
    onResetPrompt(campaign.id);
    setDraft(campaign.defaultPrompt);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
      >
        <EditIcon className="h-3.5 w-3.5" />
        Editar Instrucciones / Prompt
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-3 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-editar-prompt"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
              <div>
                <h2
                  id="titulo-editar-prompt"
                  className="text-base font-semibold text-slate-900 dark:text-slate-50"
                >
                  Instrucciones de campaña: {campaign.name}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Redacta en lenguaje natural el estilo, iluminación y
                  accesorios opcionales.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Cerrar editor de instrucciones"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-2">
              <label
                htmlFor="textarea-prompt-campana"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Prompt base editable (se mantiene breve para optimizar tokens)
              </label>
              <textarea
                id="textarea-prompt-campana"
                rows={5}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm leading-relaxed text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-slate-200"
              />
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>{draft.trim().length} caracteres</span>
                {isModified && <span>Personalizado</span>}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <RotateCcwIcon className="h-3.5 w-3.5" />
                Restablecer prompt por defecto
              </button>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={!draft.trim()}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-slate-800 disabled:opacity-40 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
                >
                  Guardar cambios
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
