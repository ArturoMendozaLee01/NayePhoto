import React, { useCallback, useEffect, useState } from 'react';
import {
  AiPlanConfig,
  AppScreen,
  Campaign,
  CaptureState,
  DailyUsageRecord,
  ThemeMode,
  WatermarkSettings,
} from './types/campaign';
import {
  deleteImageBlob,
  ensureDefaultBackdropsSeeded,
  getImageBlob,
  loadActiveCampaignId,
  loadAiPlanConfig,
  loadCampaigns,
  loadDailyUsage,
  loadTheme,
  loadWatermarkSettings,
  resetDailyUsage,
  saveActiveCampaignId,
  saveAiPlanConfig,
  saveCampaigns,
  saveImageBlob,
  saveTheme,
  saveWatermarkSettings,
} from './utils/storage';
import { compressImageForAi } from './utils/imageCompressor';
import { HeaderControls } from './components/HeaderControls';
import { UsageGuideModal } from './components/UsageGuideModal';
import { WatermarkSettingsModal } from './components/WatermarkSettingsModal';
import { AiPlanModal } from './components/AiPlanModal';
import { CampaignInstructionsButton } from './components/CampaignInstructionsButton';
import { CampaignModal } from './components/CampaignModal';
import { PhotoCaptureFlow } from './components/PhotoCaptureFlow';
import { ResultPreview } from './components/ResultPreview';
import {
  ArrowRightIcon,
  CheckIcon,
  PlusIcon,
  TrashIcon,
  UploadIcon,
} from './components/Icons';

export function App() {
  const [campaigns, setCampaigns] = useState<Campaign[]>(() => loadCampaigns());
  const [activeCampaignId, setActiveCampaignId] = useState<string>(() =>
    loadActiveCampaignId(loadCampaigns())
  );
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [watermark, setWatermark] = useState<WatermarkSettings>(() =>
    loadWatermarkSettings()
  );
  const [aiConfig, setAiConfig] = useState<AiPlanConfig>(() =>
    loadAiPlanConfig()
  );
  const [dailyUsage, setDailyUsage] = useState<DailyUsageRecord>(() =>
    loadDailyUsage()
  );

  const [currentScreen, setCurrentScreen] = useState<AppScreen>('campaigns');
  const [guideOpen, setGuideOpen] = useState(false);
  const [watermarkOpen, setWatermarkOpen] = useState(false);
  const [aiPlanOpen, setAiPlanOpen] = useState(false);
  const [campaignWizardOpen, setCampaignWizardOpen] = useState(false);

  const [backdropUrls, setBackdropUrls] = useState<Record<string, string>>({});
  const [seedReady, setSeedReady] = useState(false);
  const [rawResultBlob, setRawResultBlob] = useState<Blob | null>(null);
  const [uploadingCampaignBg, setUploadingCampaignBg] = useState(false);

  const [capture, setCapture] = useState<CaptureState>({
    petFile: null,
    petPreviewUrl: null,
    selectedBackgroundId: null,
    applyCampaignInstructions: true,
    optionalAccessoryNote: '',
    aspectRatio: '4:5',
    quality: 'standard',
  });

  const activeCampaign =
    campaigns.find((c) => c.id === activeCampaignId) ?? campaigns[0];

  // Aplicar tema inicial y persistir cambios
  useEffect(() => {
    saveTheme(theme);
  }, [theme]);

  // Sembrar fondos de estudio locales por defecto la primera vez
  useEffect(() => {
    let active = true;
    ensureDefaultBackdropsSeeded()
      .catch(() => undefined)
      .finally(() => {
        if (active) setSeedReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Cargar miniaturas de fondos de la campaña activa desde IndexedDB
  const reloadActiveBackdrops = useCallback(async (campaign: Campaign) => {
    const entries: Record<string, string> = {};
    for (const bgId of campaign.backgroundIds) {
      try {
        const blob = await getImageBlob(bgId);
        if (blob) {
          entries[bgId] = URL.createObjectURL(blob);
        }
      } catch {
        // ignorar fondo ausente
      }
    }
    setBackdropUrls((prev) => {
      Object.values(prev).forEach((url) => URL.revokeObjectURL(url));
      return entries;
    });
  }, []);

  useEffect(() => {
    if (!seedReady || !activeCampaign) return;
    void reloadActiveBackdrops(activeCampaign);
    setCapture((prev) => ({
      ...prev,
      selectedBackgroundId:
        prev.selectedBackgroundId &&
        activeCampaign.backgroundIds.includes(prev.selectedBackgroundId)
          ? prev.selectedBackgroundId
          : activeCampaign.backgroundIds[0] ?? null,
    }));
  }, [seedReady, activeCampaign, reloadActiveBackdrops]);

  // Limpiar URL de mascota al desmontar
  useEffect(() => {
    return () => {
      if (capture.petPreviewUrl) URL.revokeObjectURL(capture.petPreviewUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectCampaign = (id: string) => {
    setActiveCampaignId(id);
    saveActiveCampaignId(id);
  };

  const handleUpdatePrompt = (campaignId: string, newPrompt: string) => {
    setCampaigns((prev) => {
      const updated = prev.map((c) =>
        c.id === campaignId ? { ...c, prompt: newPrompt } : c
      );
      saveCampaigns(updated);
      return updated;
    });
  };

  const handleResetPrompt = (campaignId: string) => {
    setCampaigns((prev) => {
      const updated = prev.map((c) =>
        c.id === campaignId ? { ...c, prompt: c.defaultPrompt } : c
      );
      saveCampaigns(updated);
      return updated;
    });
  };

  const handleCreateCampaign = (newCampaign: Campaign) => {
    setCampaigns((prev) => {
      const updated = [...prev, newCampaign];
      saveCampaigns(updated);
      return updated;
    });
    setActiveCampaignId(newCampaign.id);
    saveActiveCampaignId(newCampaign.id);
    setCapture((prev) => ({
      ...prev,
      selectedBackgroundId: newCampaign.backgroundIds[0] ?? null,
    }));
  };

  const handleDeleteCustomCampaign = async (campaign: Campaign) => {
    if (campaign.isDefault) return;
    for (const bgId of campaign.backgroundIds) {
      await deleteImageBlob(bgId).catch(() => undefined);
    }
    setCampaigns((prev) => {
      const updated = prev.filter((c) => c.id !== campaign.id);
      saveCampaigns(updated);
      if (activeCampaignId === campaign.id && updated[0]) {
        setActiveCampaignId(updated[0].id);
        saveActiveCampaignId(updated[0].id);
      }
      return updated;
    });
  };

  const handleAddBackdropToCampaign = async (
    campaignId: string,
    file: File
  ) => {
    const compressed = await compressImageForAi(file, {
      maxDimension: 1280,
      quality: 0.82,
      preferJpeg: true,
    });
    const newId = `bg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await saveImageBlob(newId, compressed.blob);

    setCampaigns((prev) => {
      const updated = prev.map((c) => {
        if (c.id !== campaignId) return c;
        const nextIds = [...c.backgroundIds, newId].slice(0, 5);
        return {
          ...c,
          backgroundIds: nextIds,
          backgroundLabels: {
            ...c.backgroundLabels,
            [newId]: `Fondo ${nextIds.length}`,
          },
        };
      });
      saveCampaigns(updated);
      return updated;
    });

    setCapture((prev) => ({ ...prev, selectedBackgroundId: newId }));
  };

  const handleRemoveBackdropFromCampaign = async (
    campaignId: string,
    bgId: string
  ) => {
    const target = campaigns.find((c) => c.id === campaignId);
    if (!target || target.backgroundIds.length <= 1) return;

    await deleteImageBlob(bgId).catch(() => undefined);
    setCampaigns((prev) => {
      const updated = prev.map((c) => {
        if (c.id !== campaignId) return c;
        const nextIds = c.backgroundIds.filter((id) => id !== bgId);
        const nextLabels = { ...c.backgroundLabels };
        delete nextLabels[bgId];
        return {
          ...c,
          backgroundIds: nextIds,
          backgroundLabels: nextLabels,
        };
      });
      saveCampaigns(updated);
      return updated;
    });
  };

  const handleCampaignFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !activeCampaign) return;
    setUploadingCampaignBg(true);
    try {
      await handleAddBackdropToCampaign(activeCampaign.id, file);
    } finally {
      setUploadingCampaignBg(false);
      e.target.value = '';
    }
  };

  const handleUpdateWatermark = (updated: WatermarkSettings) => {
    setWatermark(updated);
    saveWatermarkSettings(updated);
  };

  const handleSaveAiPlan = (updated: AiPlanConfig) => {
    setAiConfig(updated);
    saveAiPlanConfig(updated);
  };

  const handleResetUsage = () => {
    setDailyUsage(resetDailyUsage());
  };

  const canOpenResult = Boolean(
    capture.petFile && activeCampaign?.backgroundIds.length
  );

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <HeaderControls
        theme={theme}
        onToggleTheme={() =>
          setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
        }
        onOpenGuide={() => setGuideOpen(true)}
        onOpenAiPlan={() => setAiPlanOpen(true)}
        onOpenWatermark={() => setWatermarkOpen(true)}
        aiConfig={aiConfig}
        watermarkEnabled={watermark.enabled}
        currentScreen={currentScreen}
        onNavigateScreen={(screen) => setCurrentScreen(screen)}
        canOpenResult={canOpenResult}
      />

      <main className="mx-auto max-w-3xl px-3 pb-10 pt-5 sm:px-4">
        {currentScreen === 'campaigns' && activeCampaign && (
          <section className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-50">
                  Campañas fotográficas
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Selecciona la campaña activa, ajusta sus instrucciones o crea
                  una nueva en 4 pasos.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCampaignWizardOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
              >
                <PlusIcon className="h-4 w-4" />
                + Otra campaña
              </button>
            </div>

            {/* Selector visual de campaña activa */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {campaigns.map((camp) => {
                const selected = camp.id === activeCampaign.id;
                return (
                  <div
                    key={camp.id}
                    className={`relative rounded-2xl border p-3.5 transition ${
                      selected
                        ? 'border-slate-900 bg-white shadow-sm ring-1 ring-slate-900/15 dark:border-slate-100 dark:bg-slate-900 dark:ring-slate-100/20'
                        : 'border-slate-200 bg-white/70 hover:border-slate-400 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-slate-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectCampaign(camp.id)}
                      className="block w-full text-left focus:outline-none"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {camp.name}
                        </span>
                        {selected && (
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950">
                            <CheckIcon className="h-3 w-3" />
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {camp.subtitle ||
                          `${camp.backgroundIds.length} fondos locales`}
                      </p>
                      <span className="mt-2 inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {camp.isDefault ? 'Precargada' : 'Personalizada'} ·{' '}
                        {camp.backgroundIds.length} fondos
                      </span>
                    </button>

                    {!camp.isDefault && (
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomCampaign(camp)}
                        title={`Eliminar campaña ${camp.name}`}
                        aria-label={`Eliminar campaña ${camp.name}`}
                        className="absolute bottom-2.5 right-2.5 rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                      >
                        <TrashIcon className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Detalle de la campaña activa: instrucciones y fondos */}
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Campaña activa
                  </span>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                    {activeCampaign.name}
                  </h2>
                </div>
                <CampaignInstructionsButton
                  campaign={activeCampaign}
                  onUpdatePrompt={handleUpdatePrompt}
                  onResetPrompt={handleResetPrompt}
                />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Instrucciones / Prompt actual
                </span>
                <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  {activeCampaign.prompt}
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                      Fondos disponibles ({activeCampaign.backgroundIds.length}
                      /5)
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Almacenados localmente en IndexedDB y comprimidos para
                      consumo mínimo.
                    </p>
                  </div>

                  {activeCampaign.backgroundIds.length < 5 && (
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800">
                      <UploadIcon className="h-3.5 w-3.5" />
                      <span>
                        {uploadingCampaignBg ? 'Subiendo...' : 'Añadir fondo'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingCampaignBg}
                        onChange={handleCampaignFileUpload}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                  {activeCampaign.backgroundIds.map((bgId, index) => {
                    const url = backdropUrls[bgId];
                    const label =
                      activeCampaign.backgroundLabels[bgId] ??
                      `Fondo ${index + 1}`;
                    return (
                      <div
                        key={bgId}
                        className="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950"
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
                        {activeCampaign.backgroundIds.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              handleRemoveBackdropFromCampaign(
                                activeCampaign.id,
                                bgId
                              )
                            }
                            aria-label={`Quitar ${label}`}
                            className="absolute right-1 top-1 rounded-md bg-slate-950/70 p-1 text-white opacity-90 hover:bg-red-600"
                          >
                            <TrashIcon className="h-3 w-3" />
                          </button>
                        )}
                        <span className="block truncate bg-white/95 px-1.5 py-1 text-[10px] font-medium text-slate-700 dark:bg-slate-900/95 dark:text-slate-300">
                          {label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setCurrentScreen('capture')}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-slate-200"
            >
              <span>Continuar a Captura con Croma</span>
              <ArrowRightIcon className="h-4 w-4" />
            </button>
          </section>
        )}

        {currentScreen === 'capture' && activeCampaign && (
          <PhotoCaptureFlow
            campaign={activeCampaign}
            backdropUrls={backdropUrls}
            capture={capture}
            onUpdateCapture={(partial) =>
              setCapture((prev) => ({ ...prev, ...partial }))
            }
            onAddBackdropToCampaign={handleAddBackdropToCampaign}
            onBackToCampaigns={() => setCurrentScreen('campaigns')}
            onProceedToGenerate={() => setCurrentScreen('result')}
          />
        )}

        {currentScreen === 'result' && activeCampaign && (
          <ResultPreview
            campaign={activeCampaign}
            capture={capture}
            aiConfig={aiConfig}
            dailyUsage={dailyUsage}
            watermark={watermark}
            rawResultBlob={rawResultBlob}
            onRawResultChange={setRawResultBlob}
            onToggleWatermarkEnabled={() =>
              handleUpdateWatermark({
                ...watermark,
                enabled: !watermark.enabled,
              })
            }
            onOpenWatermarkSettings={() => setWatermarkOpen(true)}
            onOpenAiPlan={() => setAiPlanOpen(true)}
            onUsageUpdated={() => setDailyUsage(loadDailyUsage())}
            onBackToCapture={() => setCurrentScreen('capture')}
          />
        )}
      </main>

      <UsageGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />

      <WatermarkSettingsModal
        open={watermarkOpen}
        settings={watermark}
        onChange={handleUpdateWatermark}
        onClose={() => setWatermarkOpen(false)}
      />

      <AiPlanModal
        open={aiPlanOpen}
        config={aiConfig}
        dailyUsage={dailyUsage}
        onSave={handleSaveAiPlan}
        onResetUsage={handleResetUsage}
        onClose={() => setAiPlanOpen(false)}
      />

      <CampaignModal
        open={campaignWizardOpen}
        onClose={() => setCampaignWizardOpen(false)}
        onCreateCampaign={handleCreateCampaign}
      />
    </div>
  );
}

export default App;
