import React, { useEffect, useRef, useState } from 'react';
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
  CloseIcon,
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

type CameraPermissionState = 'unknown' | 'prompt' | 'granted' | 'denied';

function getPlatformPermissionHint(): string {
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) {
    return 'En tu iPhone ve a Ajustes → Safari → Cámara y elige "Permitir". Luego vuelve a tocar "Tomar foto con cámara".';
  }
  return 'En tu teléfono Android ve a Ajustes → Aplicaciones → Chrome → Permisos → Cámara y selecciona "Permitir solo mientras se usa la app".';
}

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
  const [cameraPermission, setCameraPermission] =
    useState<CameraPermissionState>('unknown');
  const [permissionNotice, setPermissionNotice] = useState<string | null>(null);

  // Visor interno automático cuando el navegador pide permiso de cámara en contexto seguro
  const [liveCameraOpen, setLiveCameraOpen] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const canQuerySecureCamera =
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    Boolean(navigator.mediaDevices?.getUserMedia);

  // Consultar el estado actual del permiso de cámara silenciosamente al entrar
  useEffect(() => {
    let active = true;
    let permStatus: PermissionStatus | null = null;

    async function checkPermission() {
      if (!navigator.permissions?.query) return;
      try {
        permStatus = await navigator.permissions.query({
          name: 'camera' as PermissionName,
        });
        if (!active) return;
        setCameraPermission(permStatus.state as CameraPermissionState);
        permStatus.onchange = () => {
          if (!active || !permStatus) return;
          const next = permStatus.state as CameraPermissionState;
          setCameraPermission(next);
          if (next === 'granted') {
            setPermissionNotice(null);
          }
        };
      } catch {
        // Safari u otros navegadores que no implementan permissions.query('camera')
      }
    }

    void checkPermission();

    return () => {
      active = false;
      if (permStatus) permStatus.onchange = null;
    };
  }, []);

  const stopLiveCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setLiveCameraOpen(false);
    setCameraStarting(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const processCapturedBlob = async (inputBlob: Blob) => {
    setProcessingPhoto(true);
    setError(null);
    setPermissionNotice(null);
    try {
      const compressed = await compressImageForAi(inputBlob, {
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
        `Optimizada: ${formatBytes(compressed.originalBytes)} a ${formatBytes(
          compressed.compressedBytes
        )}`
      );
    } catch {
      setError(
        'No se pudo procesar la fotografía de la mascota. Intenta tomarla nuevamente.'
      );
    } finally {
      setProcessingPhoto(false);
    }
  };

  const handleSelectPetPhoto = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processCapturedBlob(file);
    e.target.value = '';
  };

  // Gestión automática del permiso de cámara al pulsar "Tomar foto con cámara" en contexto seguro
  const handleSmartCameraClick = async () => {
    setError(null);
    setPermissionNotice(null);

    if (cameraPermission === 'denied') {
      setPermissionNotice(
        `El permiso de cámara está bloqueado en tu navegador. ${getPlatformPermissionHint()}`
      );
      return;
    }

    // Si ya tiene permiso concedido, abrir la cámara nativa inmediatamente
    if (cameraPermission === 'granted') {
      if (cameraInputRef.current) {
        cameraInputRef.current.value = '';
        cameraInputRef.current.click();
      }
      return;
    }

    // Solicitar permiso automáticamente al sistema operativo y abrir captura sin pasos extra
    if (canQuerySecureCamera) {
      setLiveCameraOpen(true);
      setCameraStarting(true);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 1280 },
          },
          audio: false,
        });
        setCameraPermission('granted');
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
      } catch (err) {
        stopLiveCamera();
        const isDenied =
          err instanceof DOMException &&
          (err.name === 'NotAllowedError' ||
            err.name === 'PermissionDeniedError');
        if (isDenied) {
          setCameraPermission('denied');
          setPermissionNotice(
            `No se concedió permiso de cámara. ${getPlatformPermissionHint()}`
          );
        } else {
          // Respaldo inmediato al disparador nativo del sistema
          if (cameraInputRef.current) {
            cameraInputRef.current.value = '';
            cameraInputRef.current.click();
          }
        }
      } finally {
        setCameraStarting(false);
      }
      return;
    }

    if (cameraInputRef.current) {
      cameraInputRef.current.value = '';
      cameraInputRef.current.click();
    }
  };

  const handleSnapLiveCamera = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        stopLiveCamera();
        if (blob) {
          void processCapturedBlob(blob);
        }
      },
      'image/jpeg',
      0.9
    );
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

  // En contexto seguro (HTTPS/localhost) cuando aún falta pedir permiso, usar botón con solicitud automática;
  // en HTTP local o cuando el permiso ya está concedido, usar toque directo nativo sobre el input de cámara.
  const useAutomaticPermissionRequest =
    canQuerySecureCamera && cameraPermission !== 'granted';

  return (
    <section className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
            Campaña activa: {campaign.name}
          </span>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Captura con croma en recepción
          </h1>
        </div>
        <button
          type="button"
          onClick={onBackToCampaigns}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Campañas
        </button>
      </div>

      {/* Bloque 1: Captura de foto frente al croma */}
      <div className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            1. Fotografía de la mascota frente al croma
          </h2>
          {photoInfo && (
            <span className="text-sm text-emerald-700 dark:text-emerald-400">
              {photoInfo}
            </span>
          )}
        </div>

        {/* Input oculto accesible (sin display:none) para invocación tras permiso automático */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          aria-hidden="true"
          tabIndex={-1}
          disabled={processingPhoto}
          onChange={handleSelectPetPhoto}
          className="sr-only"
        />

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {useAutomaticPermissionRequest ? (
            <button
              type="button"
              disabled={processingPhoto}
              onClick={handleSmartCameraClick}
              className="flex items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-3.5 text-base font-medium text-[#F8FAFC] transition hover:bg-[#172E6E] disabled:opacity-50"
            >
              <CameraIcon className="h-5 w-5" />
              <span>
                {processingPhoto ? 'Procesando...' : 'Tomar foto con cámara'}
              </span>
            </button>
          ) : (
            <div className="relative overflow-hidden rounded-xl bg-[#1E3A8A] text-[#F8FAFC] transition hover:bg-[#172E6E]">
              <div className="pointer-events-none flex items-center justify-center gap-2 px-4 py-3.5 text-base font-medium">
                <CameraIcon className="h-5 w-5" />
                <span>
                  {processingPhoto ? 'Procesando...' : 'Tomar foto con cámara'}
                </span>
              </div>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                aria-label="Tomar foto con cámara"
                disabled={processingPhoto}
                onClick={(e) => {
                  e.currentTarget.value = '';
                }}
                onChange={handleSelectPetPhoto}
                className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
              />
            </div>
          )}

          <div className="relative overflow-hidden rounded-xl border border-slate-300 bg-slate-50 text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800">
            <div className="pointer-events-none flex items-center justify-center gap-2 px-4 py-3.5 text-base font-medium">
              <PhotoIcon className="h-5 w-5" />
              <span>Elegir de galería</span>
            </div>
            <input
              type="file"
              accept="image/*"
              aria-label="Elegir fotografía desde galería"
              disabled={processingPhoto}
              onClick={(e) => {
                e.currentTarget.value = '';
              }}
              onChange={handleSelectPetPhoto}
              className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
            />
          </div>
        </div>

        {(permissionNotice || cameraPermission === 'denied') && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm leading-relaxed text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            {permissionNotice ??
              `El permiso de cámara está desactivado en el navegador. ${getPlatformPermissionHint()}`}
          </div>
        )}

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
              <span className="absolute bottom-2 right-2 rounded-md bg-[#1E3A8A]/90 px-2.5 py-1 text-xs font-medium text-[#F8FAFC]">
                Encuadre {capture.aspectRatio}
              </span>
            </div>
            <p className="mt-2 text-center text-sm text-slate-600 dark:text-slate-400">
              El marco se ajusta automáticamente a la relación de aspecto
              seleccionada.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-950/50 dark:text-slate-400">
            Toma la foto con buena luz frontal y el croma sin arrugas para una
            integración más limpia.
          </div>
        )}
      </div>

      {/* Bloque 2: Selección de fondo de la campaña */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              2. Elegir fondo de campaña
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Selecciona uno de los fondos locales de {campaign.name}
            </p>
          </div>
          {campaign.backgroundIds.length < 5 && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
              <PlusIcon className="h-4 w-4" />
              <span>{uploadingBg ? 'Subiendo...' : 'Agregar fondo'}</span>
              <input
                type="file"
                accept="image/*"
                disabled={uploadingBg}
                onChange={handleUploadExtraBackdrop}
                className="sr-only"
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
                    ? 'border-[#1E3A8A] ring-2 ring-[#1E3A8A]/25 dark:border-[#60A5FA] dark:ring-[#60A5FA]/25'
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
                  <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#1E3A8A] text-[#F8FAFC]">
                    <CheckIcon className="h-3 w-3" />
                  </span>
                )}
                <span className="block truncate bg-white/95 px-2 py-1.5 text-xs font-medium text-slate-700 dark:bg-slate-900/95 dark:text-slate-300">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bloque 3: Modo de integración (accesorios vs solo fondo) */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          3. Instrucciones y accesorios opcionales
        </h2>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() =>
              onUpdateCapture({ applyCampaignInstructions: true })
            }
            aria-pressed={capture.applyCampaignInstructions}
            className={`rounded-xl border p-3.5 text-left transition ${
              capture.applyCampaignInstructions
                ? 'border-[#1E3A8A] bg-[#1E3A8A] text-[#F8FAFC]'
                : 'border-slate-200 bg-white text-slate-800 hover:border-slate-400 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200'
            }`}
          >
            <span className="block text-sm font-semibold">
              Aplicar instrucciones y accesorios de campaña
            </span>
            <span
              className={`mt-1 block text-sm ${
                capture.applyCampaignInstructions
                  ? 'text-blue-100'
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
            className={`rounded-xl border p-3.5 text-left transition ${
              !capture.applyCampaignInstructions
                ? 'border-[#1E3A8A] bg-[#1E3A8A] text-[#F8FAFC]'
                : 'border-slate-200 bg-white text-slate-800 hover:border-slate-400 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200'
            }`}
          >
            <span className="block text-sm font-semibold">
              Solo cambio de fondo
            </span>
            <span
              className={`mt-1 block text-sm ${
                !capture.applyCampaignInstructions
                  ? 'text-blue-100'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Integra a la mascota con luz natural sin agregar accesorios.
            </span>
          </button>
        </div>

        {capture.applyCampaignInstructions && (
          <div className="space-y-1.5">
            <label
              htmlFor="nota-accesorio-opcional"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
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
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-blue-400"
            />
          </div>
        )}
      </div>

      {/* Bloque 4: Relación de aspecto y resolución */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-slate-100">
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
        <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:bg-red-950/60 dark:text-red-300">
          {error}
        </p>
      )}

      <div className="sticky bottom-3 z-20">
        <button
          type="button"
          disabled={!canContinue}
          onClick={onProceedToGenerate}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1E3A8A] px-5 py-3.5 text-base font-semibold text-[#F8FAFC] shadow-lg transition hover:bg-[#172E6E] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <span>Continuar a Generar Foto con IA</span>
          <ArrowRightIcon className="h-5 w-5" />
        </button>
      </div>

      {/* Modal automático de captura cuando se solicita permiso de cámara en contexto seguro */}
      {liveCameraOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3"
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-camara-auto"
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-[#F8FAFC] shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <h3 id="titulo-camara-auto" className="text-base font-semibold">
                Cámara
              </h3>
              <button
                type="button"
                onClick={stopLiveCamera}
                aria-label="Cerrar cámara"
                className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            </div>

            <div className="relative flex min-h-72 items-center justify-center bg-black">
              <video
                ref={videoRef}
                playsInline
                autoPlay
                muted
                className="max-h-[60dvh] w-full object-cover"
              />
              {cameraStarting && (
                <span className="absolute rounded-lg bg-slate-900/80 px-3.5 py-2 text-sm">
                  Solicitando permiso de cámara...
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 p-4">
              <button
                type="button"
                onClick={stopLiveCamera}
                className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={cameraStarting}
                onClick={handleSnapLiveCamera}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-base font-semibold text-[#F8FAFC] hover:bg-[#172E6E] disabled:opacity-50"
              >
                <CameraIcon className="h-5 w-5" />
                Capturar foto
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
