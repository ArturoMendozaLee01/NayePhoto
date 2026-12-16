import {
  AiPlanConfig,
  AspectRatio,
  Campaign,
  ResolutionQuality,
  WatermarkCorner,
  WatermarkSettings,
} from '../types/campaign';
import {
  blobToBase64,
  compressImageForAi,
  cropBlobToAspectRatio,
} from '../utils/imageCompressor';
import {
  incrementDailyUsage,
  loadDailyUsage,
} from '../utils/storage';
import { getPreloadedWatermarkBlob } from '../utils/watermarkRenderer';

export interface GenerationRequest {
  petBlob: Blob;
  backgroundBlob: Blob;
  campaign: Campaign;
  applyCampaignInstructions: boolean;
  optionalAccessoryNote: string;
  aspectRatio: AspectRatio;
  quality: ResolutionQuality;
  aiConfig: AiPlanConfig;
}

export interface GenerationResult {
  imageBlob: Blob;
  petCompressedBytes: number;
  backgroundCompressedBytes: number;
  promptUsed: string;
  dailyCountAfter: number;
}

export interface AssistedPackageResult {
  prompt: string;
  copiedToClipboard: boolean;
  petFile: File;
  backgroundFile: File;
  watermarkFile: File | null;
  watermarkIncluded: boolean;
  watermarkStatusMessage: string;
  petCompressedBytes: number;
  backgroundCompressedBytes: number;
}

const CORNER_LABELS: Record<WatermarkCorner, string> = {
  'bottom-right': 'esquina inferior derecha',
  'bottom-left': 'esquina inferior izquierda',
  'top-right': 'esquina superior derecha',
  'top-left': 'esquina superior izquierda',
};

/**
 * Construye una instrucción ultracorta y directa para consumir el mínimo
 * de tokens por generación tanto en plan gratuito como de pago.
 */
export function buildCompactAiPrompt(params: {
  campaign: Campaign;
  applyCampaignInstructions: boolean;
  optionalAccessoryNote: string;
  aspectRatio: AspectRatio;
  includeWatermarkCorner?: WatermarkCorner;
}): string {
  const note = params.optionalAccessoryNote.trim();
  const watermarkHeader = params.includeWatermarkCorner
    ? 'Foto 3: logotipo de marca de agua.'
    : '';
  const watermarkDirective = params.includeWatermarkCorner
    ? `Coloca el logotipo de la Foto 3 intacto (sin deformar letras ni forma) en la ${
        CORNER_LABELS[params.includeWatermarkCorner]
      } con tamaño discreto y opacidad ligera.`
    : '';

  if (!params.applyCampaignInstructions) {
    return [
      `Foto 1: mascota frente a croma. Foto 2: fondo destino.`,
      watermarkHeader,
      `Recorta la mascota de la Foto 1 e intégrala con luz y sombras naturales en la Foto 2.`,
      `Conserva rostro, ojos, pelaje y proporciones exactas. Sin accesorios extra.`,
      watermarkDirective,
      `Formato final ${params.aspectRatio}, resultado fotográfico realista.`,
    ]
      .filter(Boolean)
      .join(' ');
  }

  const baseInstruction = params.campaign.prompt.trim();
  const accessoryLine = note ? `Accesorio solicitado: ${note}.` : '';

  return [
    `Foto 1: mascota en croma. Foto 2: fondo.`,
    watermarkHeader,
    `${baseInstruction}`,
    accessoryLine,
    watermarkDirective,
    `Mantén identidad real de la mascota, luz coherente y encuadre ${params.aspectRatio}.`,
  ]
    .filter(Boolean)
    .join(' ');
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

/**
 * Modo 1: Generación directa usando la API Key propia de Google AI Studio del usuario.
 * Comprime ambas imágenes localmente antes de enviarlas para ahorrar tokens y datos móviles.
 */
export async function generatePhotoWithApiKey(
  req: GenerationRequest
): Promise<GenerationResult> {
  const apiKey = req.aiConfig.apiKey.trim();
  if (!apiKey) {
    throw new Error(
      'Falta tu clave API de Google AI Studio. Configúrala en "Conectar Cuenta / Plan IA" o usa el flujo asistido en Gemini.'
    );
  }

  const usage = loadDailyUsage();
  if (req.aiConfig.dailyLimit > 0 && usage.count >= req.aiConfig.dailyLimit) {
    throw new Error(
      `Alcanzaste tu límite diario configurado (${usage.count}/${req.aiConfig.dailyLimit}). Puedes ajustarlo en "Conectar Cuenta / Plan IA" o usar el flujo asistido en Gemini sin costo de API.`
    );
  }

  const maxEdge = req.quality === 'high' ? 1280 : 1024;
  const jpegQuality = req.quality === 'high' ? 0.84 : 0.78;

  const [compressedPet, compressedBg] = await Promise.all([
    compressImageForAi(req.petBlob, {
      maxDimension: maxEdge,
      quality: jpegQuality,
      preferJpeg: true,
    }),
    compressImageForAi(req.backgroundBlob, {
      maxDimension: maxEdge,
      quality: jpegQuality,
      preferJpeg: true,
    }),
  ]);

  const [petB64, bgB64] = await Promise.all([
    blobToBase64(compressedPet.blob),
    blobToBase64(compressedBg.blob),
  ]);

  const prompt = buildCompactAiPrompt({
    campaign: req.campaign,
    applyCampaignInstructions: req.applyCampaignInstructions,
    optionalAccessoryNote: req.optionalAccessoryNote,
    aspectRatio: req.aspectRatio,
  });

  const model = req.aiConfig.model.trim() || 'gemini-2.5-flash-image';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const payload = {
    contents: [
      {
        role: 'user',
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType: compressedPet.mimeType,
              data: petB64,
            },
          },
          {
            inlineData: {
              mimeType: compressedBg.mimeType,
              data: bgB64,
            },
          },
        ],
      },
    ],
    generationConfig: {
      responseModalities: ['IMAGE', 'TEXT'],
      imageConfig: {
        aspectRatio: req.aspectRatio,
      },
    },
  };

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(
      'No se pudo conectar con Google AI Studio. Verifica tu conexión a internet e inténtalo nuevamente.'
    );
  }

  const data = (await response.json().catch(() => null)) as {
    error?: { message?: string; status?: string };
    candidates?: Array<{
      content?: {
        parts?: Array<{
          text?: string;
          inlineData?: { mimeType?: string; data?: string };
          inline_data?: { mime_type?: string; data?: string };
        }>;
      };
    }>;
  } | null;

  if (!response.ok) {
    const apiMsg = data?.error?.message || `Error HTTP ${response.status}`;
    if (response.status === 401 || response.status === 403) {
      throw new Error(
        'La clave API no es válida o no tiene permisos para este modelo. Revísala en "Conectar Cuenta / Plan IA".'
      );
    }
    if (response.status === 429) {
      throw new Error(
        'Se alcanzó el límite de solicitudes de tu plan de API. Espera un momento o cambia al flujo asistido en Gemini.'
      );
    }
    throw new Error(`La API de IA devolvió un error: ${apiMsg}`);
  }

  const parts = data?.candidates?.[0]?.content?.parts ?? [];
  const imagePart = parts.find(
    (part) => part.inlineData?.data || part.inline_data?.data
  );

  const rawB64 = imagePart?.inlineData?.data ?? imagePart?.inline_data?.data;
  const rawMime =
    imagePart?.inlineData?.mimeType ??
    imagePart?.inline_data?.mime_type ??
    'image/png';

  if (!rawB64) {
    const textReply = parts
      .map((p) => p.text)
      .filter(Boolean)
      .join(' ')
      .trim();
    throw new Error(
      textReply
        ? `El modelo respondió solo con texto sin imagen: "${textReply.slice(0, 140)}". Verifica que el modelo seleccionado soporte generación de imágenes.`
        : 'El modelo no devolvió una imagen. Intenta nuevamente o selecciona el modelo gemini-2.5-flash-image.'
    );
  }

  const generatedBlob = base64ToBlob(rawB64, rawMime);
  const normalizedBlob = await cropBlobToAspectRatio(
    generatedBlob,
    req.aspectRatio,
    req.quality
  );
  const updatedUsage = incrementDailyUsage();

  return {
    imageBlob: normalizedBlob,
    petCompressedBytes: compressedPet.compressedBytes,
    backgroundCompressedBytes: compressedBg.compressedBytes,
    promptUsed: prompt,
    dailyCountAfter: updatedUsage.count,
  };
}

export async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // intentar fallback
  }

  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.focus();
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Modo 2: Flujo asistido sin costo de API para usar con la cuenta personal de Gemini
 * (Free o Pro) en un solo paso, incluyendo opcionalmente la marca de agua precargada.
 */
export async function prepareAssistedGeminiPackage(params: {
  petBlob: Blob;
  backgroundBlob: Blob;
  campaign: Campaign;
  applyCampaignInstructions: boolean;
  optionalAccessoryNote: string;
  aspectRatio: AspectRatio;
  quality: ResolutionQuality;
  includeWatermark: boolean;
  watermark: WatermarkSettings;
  hadPreloadedWatermark: boolean;
}): Promise<AssistedPackageResult> {
  const maxEdge = params.quality === 'high' ? 1280 : 1024;
  const [compressedPet, compressedBg] = await Promise.all([
    compressImageForAi(params.petBlob, {
      maxDimension: maxEdge,
      quality: 0.82,
      preferJpeg: true,
    }),
    compressImageForAi(params.backgroundBlob, {
      maxDimension: maxEdge,
      quality: 0.82,
      preferJpeg: true,
    }),
  ]);

  let watermarkFile: File | null = null;
  let watermarkIncluded = false;
  let watermarkStatusMessage =
    'No se está incluyendo una marca de agua en este envío.';

  if (params.includeWatermark) {
    const logoBlob = await getPreloadedWatermarkBlob(params.watermark);
    if (logoBlob) {
      watermarkFile = new File([logoBlob], '3-marca-de-agua.png', {
        type: logoBlob.type || 'image/png',
      });
      watermarkIncluded = true;
      watermarkStatusMessage = `Marca de agua incluida en este envío (${
        CORNER_LABELS[params.watermark.corner]
      }). Gemini la integrará en un solo paso.`;
    } else {
      watermarkStatusMessage =
        'No se pudo exportar el archivo del enlace de marca de agua por restricciones CORS. Se preparó el envío sin marca de agua.';
    }
  } else if (!params.hadPreloadedWatermark) {
    watermarkStatusMessage =
      'No se está incluyendo una marca de agua (no hay logotipo precargado en el dispositivo).';
  }

  const prompt = buildCompactAiPrompt({
    campaign: params.campaign,
    applyCampaignInstructions: params.applyCampaignInstructions,
    optionalAccessoryNote: params.optionalAccessoryNote,
    aspectRatio: params.aspectRatio,
    includeWatermarkCorner: watermarkIncluded
      ? params.watermark.corner
      : undefined,
  });

  const copiedToClipboard = await copyTextSafe(prompt);
  const petFile = new File([compressedPet.blob], '1-mascota-croma.jpg', {
    type: 'image/jpeg',
  });
  const backgroundFile = new File([compressedBg.blob], '2-fondo-campana.jpg', {
    type: 'image/jpeg',
  });

  return {
    prompt,
    copiedToClipboard,
    petFile,
    backgroundFile,
    watermarkFile,
    watermarkIncluded,
    watermarkStatusMessage,
    petCompressedBytes: compressedPet.compressedBytes,
    backgroundCompressedBytes: compressedBg.compressedBytes,
  };
}
