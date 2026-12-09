import React from 'react';
import { CloseIcon, HelpIcon } from './Icons';

interface UsageGuideModalProps {
  open: boolean;
  onClose: () => void;
}

const GUIDE_STEPS = [
  {
    number: '1',
    title: 'Paso 1: Elegir o crear la campaña activa',
    description:
      'Selecciona Navidad, Halloween, Día de la Amistad (30 de julio) o pulsa "+ Otra campaña" para crear una nueva temporada con tus propios fondos e instrucciones.',
  },
  {
    number: '2',
    title: 'Paso 2: Tomar la foto frente al croma y configurar formato',
    description:
      'Fotografía a la mascota frente al fondo croma, elige el escenario de campaña, decide si aplicas accesorios opcionales y selecciona la relación de aspecto (9:16, 16:9, 1:1, 3:2, 4:3 o 4:5).',
  },
  {
    number: '3',
    title: 'Paso 3: Generar la imagen con IA',
    description:
      'Pulsa "Generar Foto con IA" usando tu API Key configurada de Google AI Studio o utiliza el flujo asistido "Preparar y Abrir en Gemini" sin costo de API.',
  },
  {
    number: '4',
    title: 'Paso 4: Guardar la foto o enviarla al cliente',
    description:
      'Activa o ajusta la marca de agua local si lo deseas (0 tokens de IA) y usa "Guardar en el teléfono" o "Compartir" para enviarla por WhatsApp, correo o AirDrop.',
  },
];

export const UsageGuideModal: React.FC<UsageGuideModalProps> = ({
  open,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-guia-uso"
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100">
              <HelpIcon className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="titulo-guia-uso"
                className="text-base font-semibold text-slate-900 dark:text-slate-50"
              >
                Guía Rápida de Uso en Recepción
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Capacitación en 30 segundos · Operación 100 % local
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar guía de uso"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <ol className="mt-4 space-y-3">
          {GUIDE_STEPS.map((step) => (
            <li
              key={step.number}
              className="flex gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-950">
                {step.number}
              </span>
              <div className="space-y-0.5">
                <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {step.title}
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {step.description}
                </p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-4 space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/40">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-800 dark:text-slate-200">
              Consejos rápidos para el croma
            </h4>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Asegura buena iluminación frontal y pareja sobre la mascota, evita
              arrugas o sombras duras en la tela del croma y mantén un buen
              contraste entre el fondo y el color del pelaje.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/40">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-800 dark:text-slate-200">
              Almacenamiento e instalación
            </h4>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Instala Naye Photo en la pantalla de inicio del teléfono (Chrome en
              Android o Safari en iOS) para abrirla como aplicación nativa. Todas
              las fotos se guardan solo en el teléfono: realiza respaldos
              periódicos para liberar espacio en el dispositivo.
            </p>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};
