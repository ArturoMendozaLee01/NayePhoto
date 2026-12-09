import { AspectRatio, ASPECT_RATIO_OPTIONS, ResolutionQuality } from '../types/campaign';

export interface CompressedImageResult {
  blob: Blob;
  width: number;
  height: number;
  mimeType: string;
  originalBytes: number;
  compressedBytes: number;
}

export function loadImageElement(source: Blob | string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    let objectUrl: string | null = null;

    if (typeof source !== 'string') {
      objectUrl = URL.createObjectURL(source);
    } else if (source.startsWith('http://') || source.startsWith('https://')) {
      img.crossOrigin = 'anonymous';
    }

    img.onload = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      resolve(img);
    };

    img.onerror = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      reject(new Error('No se pudo cargar la imagen seleccionada.'));
    };

    img.src = typeof source === 'string' ? source : (objectUrl as string);
  });
}

export function getTargetDimensions(
  aspectRatio: AspectRatio,
  quality: ResolutionQuality
): { width: number; height: number } {
  const option =
    ASPECT_RATIO_OPTIONS.find((item) => item.value === aspectRatio) ??
    ASPECT_RATIO_OPTIONS[2];
  const maxLongEdge = quality === 'high' ? 1280 : 1024;
  const ratio = option.widthRatio / option.heightRatio;

  if (ratio >= 1) {
    return {
      width: maxLongEdge,
      height: Math.round(maxLongEdge / ratio),
    };
  }
  return {
    width: Math.round(maxLongEdge * ratio),
    height: maxLongEdge,
  };
}

function detectPreferredMimeType(): 'image/webp' | 'image/jpeg' {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 2;
    const data = canvas.toDataURL('image/webp');
    if (data.startsWith('data:image/webp')) {
      return 'image/webp';
    }
  } catch {
    // fallback a JPEG
  }
  return 'image/jpeg';
}

export async function compressImageForAi(
  input: Blob,
  options?: {
    maxDimension?: number;
    quality?: number;
    preferJpeg?: boolean;
  }
): Promise<CompressedImageResult> {
  const maxDimension = options?.maxDimension ?? 1024;
  const quality = options?.quality ?? 0.82;
  const mimeType = options?.preferJpeg ? 'image/jpeg' : detectPreferredMimeType();

  const img = await loadImageElement(input);
  const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
  const targetWidth = Math.max(1, Math.round(img.naturalWidth * scale));
  const targetHeight = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('El navegador no soporta procesamiento Canvas 2D.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('No se pudo comprimir la imagen.'));
      },
      mimeType,
      quality
    );
  });

  return {
    blob,
    width: targetWidth,
    height: targetHeight,
    mimeType: blob.type || mimeType,
    originalBytes: input.size,
    compressedBytes: blob.size,
  };
}

export async function compressWatermarkLogo(file: Blob): Promise<Blob> {
  const img = await loadImageElement(file);
  const maxEdge = 640;
  const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo procesar el logotipo en el navegador.');
  }

  // Preservar canal alfa transparente para PNG/WebP
  ctx.clearRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('No se pudo optimizar el logotipo.'));
      },
      'image/png'
    );
  });
}

export async function cropBlobToAspectRatio(
  input: Blob,
  aspectRatio: AspectRatio,
  quality: ResolutionQuality
): Promise<Blob> {
  const img = await loadImageElement(input);
  const { width: outW, height: outH } = getTargetDimensions(aspectRatio, quality);

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo preparar el lienzo de recorte.');
  }

  const srcRatio = img.naturalWidth / img.naturalHeight;
  const dstRatio = outW / outH;

  let sx = 0;
  let sy = 0;
  let sWidth = img.naturalWidth;
  let sHeight = img.naturalHeight;

  if (srcRatio > dstRatio) {
    sWidth = img.naturalHeight * dstRatio;
    sx = (img.naturalWidth - sWidth) / 2;
  } else {
    sHeight = img.naturalWidth / dstRatio;
    sy = (img.naturalHeight - sHeight) / 2;
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, outW, outH);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Error al exportar la imagen recortada.'));
      },
      'image/jpeg',
      quality === 'high' ? 0.92 : 0.85
    );
  });
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const base64 = res.includes(',') ? res.split(',')[1] : res;
      if (!base64) {
        reject(new Error('No se pudo codificar la imagen en base64.'));
        return;
      }
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Error al leer la imagen.'));
    reader.readAsDataURL(blob);
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}
