export type AspectRatio = '9:16' | '16:9' | '1:1' | '3:2' | '4:3' | '4:5';

export type ResolutionQuality = 'standard' | 'high';

export type ThemeMode = 'light' | 'dark';

export type AiPlanMode = 'api_key' | 'assisted_gemini';

export type WatermarkCorner =
  | 'bottom-right'
  | 'bottom-left'
  | 'top-right'
  | 'top-left';

export type WatermarkSourceType = 'file' | 'url';

export type AppScreen = 'campaigns' | 'capture' | 'result';

export interface AspectRatioOption {
  value: AspectRatio;
  label: string;
  description: string;
  widthRatio: number;
  heightRatio: number;
}

export const ASPECT_RATIO_OPTIONS: AspectRatioOption[] = [
  {
    value: '9:16',
    label: '9:16',
    description: 'Vertical Historias / Reels',
    widthRatio: 9,
    heightRatio: 16,
  },
  {
    value: '16:9',
    label: '16:9',
    description: 'Horizontal panorámico',
    widthRatio: 16,
    heightRatio: 9,
  },
  {
    value: '1:1',
    label: '1:1',
    description: 'Cuadrado',
    widthRatio: 1,
    heightRatio: 1,
  },
  {
    value: '3:2',
    label: '3:2',
    description: 'Fotografía estándar / horizontal clásico',
    widthRatio: 3,
    heightRatio: 2,
  },
  {
    value: '4:3',
    label: '4:3',
    description: 'Clásico',
    widthRatio: 4,
    heightRatio: 3,
  },
  {
    value: '4:5',
    label: '4:5',
    description: 'Retrato vertical',
    widthRatio: 4,
    heightRatio: 5,
  },
];

export interface Campaign {
  id: string;
  name: string;
  subtitle?: string;
  isDefault: boolean;
  defaultPrompt: string;
  prompt: string;
  backgroundIds: string[];
  backgroundLabels: Record<string, string>;
  createdAt: number;
}

export interface WatermarkSettings {
  enabled: boolean;
  sourceType: WatermarkSourceType;
  imageId: string | null;
  imageUrl: string;
  fileName: string;
  corner: WatermarkCorner;
  sizePercent: number;
  opacity: number;
}

export interface AiPlanConfig {
  mode: AiPlanMode;
  apiKey: string;
  model: string;
  dailyLimit: number;
}

export interface DailyUsageRecord {
  date: string;
  count: number;
}

export interface CaptureState {
  petFile: Blob | null;
  petPreviewUrl: string | null;
  selectedBackgroundId: string | null;
  applyCampaignInstructions: boolean;
  optionalAccessoryNote: string;
  aspectRatio: AspectRatio;
  quality: ResolutionQuality;
}

export const DEFAULT_CAMPAIGNS: Campaign[] = [
  {
    id: 'camp-navidad',
    name: 'Navidad',
    subtitle: 'Escenarios cálidos navideños',
    isDefault: true,
    defaultPrompt:
      'Integrar a la mascota del croma en el fondo navideño seleccionado, cuidando una iluminación natural y coherente, manteniendo rostro, ojos y pelaje intactos, con accesorios opcionales sutiles (como bufanda roja tejida o diadema navideña/cuernos de reno si el cliente lo solicita).',
    prompt:
      'Integrar a la mascota del croma en el fondo navideño seleccionado, cuidando una iluminación natural y coherente, manteniendo rostro, ojos y pelaje intactos, con accesorios opcionales sutiles (como bufanda roja tejida o diadema navideña/cuernos de reno si el cliente lo solicita).',
    backgroundIds: ['bg-navidad-1', 'bg-navidad-2', 'bg-navidad-3'],
    backgroundLabels: {
      'bg-navidad-1': 'Sala cálida con luces doradas',
      'bg-navidad-2': 'Pino y destellos invernales',
      'bg-navidad-3': 'Estudio rojo terciopelo',
    },
    createdAt: 1,
  },
  {
    id: 'camp-halloween',
    name: 'Halloween',
    subtitle: 'Fantasía cálida otoñal',
    isDefault: true,
    defaultPrompt:
      'Integrar a la mascota en el fondo de Halloween seleccionado con atmósfera de fantasía cálida, preservando su aspecto y proporciones naturales, con accesorios opcionales (diadema de calabaza, sombrero pequeño de bruja o pañuelo temático).',
    prompt:
      'Integrar a la mascota en el fondo de Halloween seleccionado con atmósfera de fantasía cálida, preservando su aspecto y proporciones naturales, con accesorios opcionales (diadema de calabaza, sombrero pequeño de bruja o pañuelo temático).',
    backgroundIds: ['bg-halloween-1', 'bg-halloween-2', 'bg-halloween-3'],
    backgroundLabels: {
      'bg-halloween-1': 'Atardecer de calabazas',
      'bg-halloween-2': 'Noche violeta encantada',
      'bg-halloween-3': 'Estudio ámbar otoñal',
    },
    createdAt: 2,
  },
  {
    id: 'camp-amistad',
    name: 'Día de la Amistad (30 de julio)',
    subtitle: 'Celebración tradicional alegre',
    isDefault: true,
    defaultPrompt:
      'Integrar a la mascota en un entorno cálido, alegre y festivo alusivo al Día de la Amistad, manteniendo la fidelidad de sus rasgos y pelaje, con detalles opcionales discretos (pañuelo festivo, corbatín o tarjeta/corazón decorativo).',
    prompt:
      'Integrar a la mascota en un entorno cálido, alegre y festivo alusivo al Día de la Amistad, manteniendo la fidelidad de sus rasgos y pelaje, con detalles opcionales discretos (pañuelo festivo, corbatín o tarjeta/corazón decorativo).',
    backgroundIds: ['bg-amistad-1', 'bg-amistad-2', 'bg-amistad-3'],
    backgroundLabels: {
      'bg-amistad-1': 'Estudio pastel soleado',
      'bg-amistad-2': 'Jardín cálido festivo',
      'bg-amistad-3': 'Fondo coral y dorado suave',
    },
    createdAt: 3,
  },
];

export const DEFAULT_WATERMARK_SETTINGS: WatermarkSettings = {
  enabled: false,
  sourceType: 'file',
  imageId: null,
  imageUrl: '',
  fileName: '',
  corner: 'bottom-right',
  sizePercent: 18,
  opacity: 0.72,
};

export const DEFAULT_AI_PLAN_CONFIG: AiPlanConfig = {
  mode: 'assisted_gemini',
  apiKey: '',
  model: 'gemini-2.5-flash-image',
  dailyLimit: 25,
};
