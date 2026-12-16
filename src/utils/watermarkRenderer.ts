import {
  AspectRatio,
  ResolutionQuality,
  WatermarkSettings,
} from '../types/campaign';
import {
  compressWatermarkLogo,
  loadImageElement,
} from './imageCompressor';
import {
  getImageBlob,
  saveImageBlob,
} from './storage';
import {
  exportCanvasToBlob,
  renderImageWithWatermarkOnCanvas,
} from './watermarkCanvas';

export const WATERMARK_CACHE_URL_ID = 'watermark-url-cache';
export const WATERMARK_LOCAL_FILE_ID = 'watermark-local-file';

export function hasPreloadedWatermark(settings: WatermarkSettings): boolean {
  if (settings.sourceType === 'file') {
    return Boolean(settings.imageId);
  }
  return Boolean(settings.imageUrl.trim() || settings.imageId);
}

export async function getPreloadedWatermarkBlob(
  settings: WatermarkSettings
): Promise<Blob | null> {
  if (!hasPreloadedWatermark(settings)) return null;

  if (settings.sourceType === 'file' && settings.imageId) {
    return getImageBlob(settings.imageId);
  }

  if (settings.sourceType === 'url') {
    const cached = await getImageBlob(WATERMARK_CACHE_URL_ID);
    if (cached && settings.imageId === WATERMARK_CACHE_URL_ID) {
      return cached;
    }
    if (settings.imageUrl.trim()) {
      try {
        const res = await fetch(settings.imageUrl.trim(), { mode: 'cors' });
        if (res.ok) {
          const raw = await res.blob();
          const compressed = await compressWatermarkLogo(raw);
          await saveImageBlob(WATERMARK_CACHE_URL_ID, compressed);
          return compressed;
        }
      } catch {
        return null;
      }
    }
  }

  return null;
}

export interface WatermarkValidationResult {
  ok: boolean;
  cachedLocally: boolean;
  message: string;
}

/**
 * Valida una URL directa de logotipo y, si el servidor remoto permite CORS,
 * guarda una copia optimizada en IndexedDB para uso offline y exportación segura en Canvas.
 */
export async function validateAndCacheWatermarkUrl(
  rawUrl: string
): Promise<WatermarkValidationResult> {
  const url = rawUrl.trim();
  if (!url) {
    return {
      ok: false,
      cachedLocally: false,
      message: 'Ingresa un enlace directo válido (https://...).',
    };
  }

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        ok: false,
        cachedLocally: false,
        message: 'El enlace debe comenzar con https:// o http://.',
      };
    }
  } catch {
    return {
      ok: false,
      cachedLocally: false,
      message: 'El formato del enlace no es válido.',
    };
  }

  // Intentar descargar vía fetch con CORS para guardar copia local segura
  try {
    const response = await fetch(url, { mode: 'cors' });
    if (response.ok) {
      const contentType = response.headers.get('content-type') ?? '';
      if (!contentType.startsWith('image/')) {
        return {
          ok: false,
          cachedLocally: false,
          message: 'El enlace no devuelve una imagen válida (PNG o WebP).',
        };
      }
      const rawBlob = await response.blob();
      const compressed = await compressWatermarkLogo(rawBlob);
      await saveImageBlob(WATERMARK_CACHE_URL_ID, compressed);
      return {
        ok: true,
        cachedLocally: true,
        message: 'Logotipo validado y guardado en caché local del dispositivo.',
      };
    }
  } catch {
    // Continuar con validación por elemento Image
  }

  // Validar carga directa como imagen CORS (si falla por restricciones CORS, advertir)
  try {
    await loadImageElement(url);
    return {
      ok: true,
      cachedLocally: false,
      message:
        'Enlace validado correctamente. Si el servidor restringe CORS al exportar, sube el archivo PNG local.',
    };
  } catch {
    return {
      ok: false,
      cachedLocally: false,
      message:
        'No se pudo cargar la imagen desde ese enlace (verifica la URL o restricciones CORS del servidor).',
    };
  }
}

export async function resolveWatermarkImage(
  settings: WatermarkSettings
): Promise<HTMLImageElement | null> {
  if (!settings.enabled) return null;

  if (settings.sourceType === 'file' && settings.imageId) {
    const blob = await getImageBlob(settings.imageId);
    if (!blob) return null;
    return loadImageElement(blob);
  }

  if (settings.sourceType === 'url') {
    const cachedBlob = await getImageBlob(WATERMARK_CACHE_URL_ID);
    if (cachedBlob && settings.imageId === WATERMARK_CACHE_URL_ID) {
      return loadImageElement(cachedBlob);
    }
    if (settings.imageUrl.trim()) {
      try {
        return await loadImageElement(settings.imageUrl.trim());
      } catch {
        return null;
      }
    }
  }

  return null;
}

export async function renderFinalWatermarkedPhoto(params: {
  sourceBlob: Blob;
  aspectRatio: AspectRatio;
  quality: ResolutionQuality;
  watermark: WatermarkSettings;
}): Promise<{ blob: Blob; watermarkApplied: boolean; warning?: string }> {
  const baseImage = await loadImageElement(params.sourceBlob);
  let watermarkImage: HTMLImageElement | null = null;
  let warning: string | undefined;

  if (params.watermark.enabled) {
    watermarkImage = await resolveWatermarkImage(params.watermark);
    if (!watermarkImage) {
      warning =
        'La marca de agua está activa pero no se pudo cargar el logotipo. Configura un archivo local PNG/WebP o revisa el enlace.';
    }
  }

  try {
    const canvas = renderImageWithWatermarkOnCanvas(baseImage, watermarkImage, {
      aspectRatio: params.aspectRatio,
      quality: params.quality,
      corner: params.watermark.corner,
      sizePercent: params.watermark.sizePercent,
      opacity: params.watermark.opacity,
    });
    const blob = await exportCanvasToBlob(canvas, params.quality);
    return {
      blob,
      watermarkApplied: Boolean(watermarkImage),
      warning,
    };
  } catch {
    // Si el canvas quedó "tainted" por un logotipo externo sin CORS, exportar sin bloquear al usuario
    const fallbackCanvas = renderImageWithWatermarkOnCanvas(baseImage, null, {
      aspectRatio: params.aspectRatio,
      quality: params.quality,
      corner: params.watermark.corner,
      sizePercent: params.watermark.sizePercent,
      opacity: params.watermark.opacity,
    });
    const blob = await exportCanvasToBlob(fallbackCanvas, params.quality);
    return {
      blob,
      watermarkApplied: false,
      warning:
        'El servidor del enlace externo bloqueó la exportación por CORS. Sube el logotipo como archivo PNG local para aplicarlo sin restricciones.',
    };
  }
}
