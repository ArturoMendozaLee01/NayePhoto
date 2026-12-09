import {
  AspectRatio,
  ResolutionQuality,
  WatermarkCorner,
} from '../types/campaign';
import { getTargetDimensions } from './imageCompressor';

export interface WatermarkCanvasOptions {
  aspectRatio: AspectRatio;
  quality: ResolutionQuality;
  corner: WatermarkCorner;
  sizePercent: number;
  opacity: number;
}

/**
 * Compone la imagen base adaptada exactamente a la relación de aspecto elegida
 * (9:16, 16:9, 1:1, 3:2, 4:3, 4:5) y sobrepone opcionalmente el logotipo de marca
 * de agua en cliente usando Canvas API (0 tokens de IA).
 */
export function renderImageWithWatermarkOnCanvas(
  baseImage: HTMLImageElement,
  watermarkImage: HTMLImageElement | null,
  options: WatermarkCanvasOptions
): HTMLCanvasElement {
  const { width: outW, height: outH } = getTargetDimensions(
    options.aspectRatio,
    options.quality
  );

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo inicializar el lienzo de composición.');
  }

  // Recorte centrado "cover" para adaptar sin deformación a la relación de aspecto
  const srcRatio = baseImage.naturalWidth / baseImage.naturalHeight;
  const dstRatio = outW / outH;

  let sx = 0;
  let sy = 0;
  let sWidth = baseImage.naturalWidth;
  let sHeight = baseImage.naturalHeight;

  if (srcRatio > dstRatio) {
    sWidth = baseImage.naturalHeight * dstRatio;
    sx = (baseImage.naturalWidth - sWidth) / 2;
  } else {
    sHeight = baseImage.naturalWidth / dstRatio;
    sy = (baseImage.naturalHeight - sHeight) / 2;
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(baseImage, sx, sy, sWidth, sHeight, 0, 0, outW, outH);

  // Sobreposición opcional de la marca de agua adaptada a la proporción elegida
  if (watermarkImage && watermarkImage.naturalWidth > 0 && watermarkImage.naturalHeight > 0) {
    const shortEdge = Math.min(outW, outH);
    const clampedPercent = Math.min(35, Math.max(8, options.sizePercent));
    const maxLogoWidth = Math.round(outW * (clampedPercent / 100));
    const maxLogoHeight = Math.round(shortEdge * (clampedPercent / 100));

    const logoRatio = watermarkImage.naturalWidth / watermarkImage.naturalHeight;
    let drawW = maxLogoWidth;
    let drawH = drawW / logoRatio;

    if (drawH > maxLogoHeight) {
      drawH = maxLogoHeight;
      drawW = drawH * logoRatio;
    }

    // Margen proporcional para que sea discreta y consistente en vertical y horizontal
    const margin = Math.max(16, Math.round(shortEdge * 0.032));

    let x = outW - drawW - margin;
    let y = outH - drawH - margin;

    switch (options.corner) {
      case 'bottom-right':
        x = outW - drawW - margin;
        y = outH - drawH - margin;
        break;
      case 'bottom-left':
        x = margin;
        y = outH - drawH - margin;
        break;
      case 'top-right':
        x = outW - drawW - margin;
        y = margin;
        break;
      case 'top-left':
        x = margin;
        y = margin;
        break;
    }

    ctx.save();
    ctx.globalAlpha = Math.min(1, Math.max(0.1, options.opacity));
    ctx.drawImage(watermarkImage, Math.round(x), Math.round(y), Math.round(drawW), Math.round(drawH));
    ctx.restore();
  }

  return canvas;
}

export function exportCanvasToBlob(
  canvas: HTMLCanvasElement,
  quality: ResolutionQuality
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('No se pudo generar el archivo de imagen final.'));
      },
      'image/jpeg',
      quality === 'high' ? 0.93 : 0.86
    );
  });
}
