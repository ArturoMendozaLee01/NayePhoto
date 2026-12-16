import {
  AiPlanConfig,
  Campaign,
  DailyUsageRecord,
  DEFAULT_AI_PLAN_CONFIG,
  DEFAULT_CAMPAIGNS,
  DEFAULT_WATERMARK_SETTINGS,
  ThemeMode,
  WatermarkSettings,
} from '../types/campaign';

const DB_NAME = 'naye_photo_db';
const DB_VERSION = 1;
const STORE_IMAGES = 'images';

const KEYS = {
  CAMPAIGNS: 'naye_campaigns_v1',
  ACTIVE_CAMPAIGN: 'naye_active_campaign_v1',
  THEME: 'naye_theme',
  WATERMARK: 'naye_watermark_v1',
  AI_PLAN: 'naye_ai_plan_v1',
  DAILY_USAGE: 'naye_daily_usage_v1',
} as const;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_IMAGES)) {
        db.createObjectStore(STORE_IMAGES);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(new Error('No se pudo abrir el almacenamiento local IndexedDB.'));
    };
  });

  return dbPromise;
}

export async function saveImageBlob(id: string, blob: Blob): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_IMAGES, 'readwrite');
    tx.objectStore(STORE_IMAGES).put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(new Error('Error al guardar la imagen localmente.'));
  });
}

export async function getImageBlob(id: string): Promise<Blob | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_IMAGES, 'readonly');
    const req = tx.objectStore(STORE_IMAGES).get(id);
    req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
    req.onerror = () => reject(new Error('Error al leer la imagen local.'));
  });
}

export async function deleteImageBlob(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_IMAGES, 'readwrite');
    tx.objectStore(STORE_IMAGES).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(new Error('Error al eliminar la imagen local.'));
  });
}

interface PresetBackdropSpec {
  id: string;
  stops: [string, string, string];
  bokehColor: string;
  floorColor: string;
  accentColor: string;
}

const PRESET_BACKDROPS: PresetBackdropSpec[] = [
  {
    id: 'bg-navidad-1',
    stops: ['#1a2e22', '#2d1c16', '#0f1713'],
    bokehColor: 'rgba(253, 224, 71, 0.32)',
    floorColor: '#3b241a',
    accentColor: 'rgba(220, 38, 38, 0.28)',
  },
  {
    id: 'bg-navidad-2',
    stops: ['#0f2922', '#174238', '#0c1f1a'],
    bokehColor: 'rgba(248, 250, 252, 0.35)',
    floorColor: '#1e3a34',
    accentColor: 'rgba(250, 204, 21, 0.25)',
  },
  {
    id: 'bg-navidad-3',
    stops: ['#5c1218', '#881922', '#3a0a0e'],
    bokehColor: 'rgba(254, 215, 170, 0.30)',
    floorColor: '#4a1216',
    accentColor: 'rgba(251, 191, 36, 0.22)',
  },
  {
    id: 'bg-halloween-1',
    stops: ['#3b1b0e', '#9a3412', '#1c1117'],
    bokehColor: 'rgba(251, 146, 60, 0.36)',
    floorColor: '#29150d',
    accentColor: 'rgba(253, 186, 116, 0.26)',
  },
  {
    id: 'bg-halloween-2',
    stops: ['#1e1036', '#4c1d95', '#0f0a1e'],
    bokehColor: 'rgba(216, 180, 254, 0.30)',
    floorColor: '#1c122e',
    accentColor: 'rgba(249, 115, 22, 0.26)',
  },
  {
    id: 'bg-halloween-3',
    stops: ['#451a03', '#b45309', '#231207'],
    bokehColor: 'rgba(254, 240, 138, 0.32)',
    floorColor: '#331908',
    accentColor: 'rgba(234, 88, 12, 0.25)',
  },
  {
    id: 'bg-amistad-1',
    stops: ['#fef3c7', '#fde68a', '#fed7aa'],
    bokehColor: 'rgba(255, 255, 255, 0.55)',
    floorColor: '#f3d5a5',
    accentColor: 'rgba(251, 113, 133, 0.22)',
  },
  {
    id: 'bg-amistad-2',
    stops: ['#d1fae5', '#a7f3d0', '#fef08a'],
    bokehColor: 'rgba(255, 255, 255, 0.5)',
    floorColor: '#b9e3c6',
    accentColor: 'rgba(245, 158, 11, 0.2)',
  },
  {
    id: 'bg-amistad-3',
    stops: ['#ffe4e6', '#fecdd3', '#fde68a'],
    bokehColor: 'rgba(255, 255, 255, 0.52)',
    floorColor: '#f5c2c7',
    accentColor: 'rgba(244, 63, 94, 0.18)',
  },
];

function createStudioBackdropBlob(spec: PresetBackdropSpec): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const width = 960;
    const height = 960;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Canvas no disponible.'));
      return;
    }

    // Fondo degradado tipo estudio fotográfico
    const grad = ctx.createLinearGradient(0, 0, width * 0.2, height);
    grad.addColorStop(0, spec.stops[0]);
    grad.addColorStop(0.55, spec.stops[1]);
    grad.addColorStop(1, spec.stops[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Halo de luz central suave para resaltar a la mascota
    const spotlight = ctx.createRadialGradient(
      width * 0.5,
      height * 0.44,
      30,
      width * 0.5,
      height * 0.44,
      width * 0.48
    );
    spotlight.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
    spotlight.addColorStop(0.6, spec.accentColor);
    spotlight.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = spotlight;
    ctx.fillRect(0, 0, width, height);

    // Base / horizonte de estudio
    const floorY = height * 0.72;
    const floorGrad = ctx.createLinearGradient(0, floorY, 0, height);
    floorGrad.addColorStop(0, 'rgba(0, 0, 0, 0.08)');
    floorGrad.addColorStop(0.25, spec.floorColor);
    floorGrad.addColorStop(1, spec.stops[2]);
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, floorY, width, height - floorY);

    // Círculos bokeh desenfocados deterministas
    let seed = spec.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 17, 13);
    const nextRand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 24; i++) {
      const x = nextRand() * width;
      const y = nextRand() * floorY;
      const radius = 16 + nextRand() * 48;
      const bokeh = ctx.createRadialGradient(x, y, 2, x, y, radius);
      bokeh.addColorStop(0, spec.bokehColor);
      bokeh.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = bokeh;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('No se pudo generar el fondo base.'));
      },
      'image/jpeg',
      0.82
    );
  });
}

export async function ensureDefaultBackdropsSeeded(): Promise<void> {
  for (const spec of PRESET_BACKDROPS) {
    const existing = await getImageBlob(spec.id);
    if (!existing) {
      const blob = await createStudioBackdropBlob(spec);
      await saveImageBlob(spec.id, blob);
    }
  }
}

export function loadCampaigns(): Campaign[] {
  try {
    const raw = localStorage.getItem(KEYS.CAMPAIGNS);
    if (!raw) {
      localStorage.setItem(KEYS.CAMPAIGNS, JSON.stringify(DEFAULT_CAMPAIGNS));
      return DEFAULT_CAMPAIGNS;
    }
    const parsed = JSON.parse(raw) as Campaign[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return DEFAULT_CAMPAIGNS;
    }
    return parsed;
  } catch {
    return DEFAULT_CAMPAIGNS;
  }
}

export function saveCampaigns(campaigns: Campaign[]): void {
  localStorage.setItem(KEYS.CAMPAIGNS, JSON.stringify(campaigns));
}

export function loadActiveCampaignId(campaigns: Campaign[]): string {
  const saved = localStorage.getItem(KEYS.ACTIVE_CAMPAIGN);
  if (saved && campaigns.some((c) => c.id === saved)) {
    return saved;
  }
  return campaigns[0]?.id ?? DEFAULT_CAMPAIGNS[0].id;
}

export function saveActiveCampaignId(id: string): void {
  localStorage.setItem(KEYS.ACTIVE_CAMPAIGN, id);
}

export function loadSavedThemePreference(): ThemeMode | null {
  try {
    const saved = localStorage.getItem(KEYS.THEME);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignorar
  }
  return null;
}

export function loadTheme(): ThemeMode {
  const saved = loadSavedThemePreference();
  if (saved) return saved;
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'light';
}

export function applyThemeClass(theme: ThemeMode): void {
  document.documentElement.classList.toggle('dark', theme === 'dark');
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(KEYS.THEME, theme);
  } catch {
    // ignorar
  }
  applyThemeClass(theme);
}

export function loadWatermarkSettings(): WatermarkSettings {
  try {
    const raw = localStorage.getItem(KEYS.WATERMARK);
    if (!raw) return DEFAULT_WATERMARK_SETTINGS;
    return {
      ...DEFAULT_WATERMARK_SETTINGS,
      ...(JSON.parse(raw) as Partial<WatermarkSettings>),
    };
  } catch {
    return DEFAULT_WATERMARK_SETTINGS;
  }
}

export function saveWatermarkSettings(settings: WatermarkSettings): void {
  localStorage.setItem(KEYS.WATERMARK, JSON.stringify(settings));
}

export function loadAiPlanConfig(): AiPlanConfig {
  try {
    const raw = localStorage.getItem(KEYS.AI_PLAN);
    if (!raw) return DEFAULT_AI_PLAN_CONFIG;
    return {
      ...DEFAULT_AI_PLAN_CONFIG,
      ...(JSON.parse(raw) as Partial<AiPlanConfig>),
    };
  } catch {
    return DEFAULT_AI_PLAN_CONFIG;
  }
}

export function saveAiPlanConfig(config: AiPlanConfig): void {
  localStorage.setItem(KEYS.AI_PLAN, JSON.stringify(config));
}

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function loadDailyUsage(): DailyUsageRecord {
  const today = getTodayDateString();
  try {
    const raw = localStorage.getItem(KEYS.DAILY_USAGE);
    if (!raw) return { date: today, count: 0 };
    const parsed = JSON.parse(raw) as DailyUsageRecord;
    if (parsed.date !== today) {
      const fresh = { date: today, count: 0 };
      localStorage.setItem(KEYS.DAILY_USAGE, JSON.stringify(fresh));
      return fresh;
    }
    return parsed;
  } catch {
    return { date: today, count: 0 };
  }
}

export function incrementDailyUsage(): DailyUsageRecord {
  const current = loadDailyUsage();
  const updated: DailyUsageRecord = {
    date: getTodayDateString(),
    count: current.count + 1,
  };
  localStorage.setItem(KEYS.DAILY_USAGE, JSON.stringify(updated));
  return updated;
}

export function resetDailyUsage(): DailyUsageRecord {
  const reset = { date: getTodayDateString(), count: 0 };
  localStorage.setItem(KEYS.DAILY_USAGE, JSON.stringify(reset));
  return reset;
}
