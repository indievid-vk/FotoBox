import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Crop,
  Download,
  Share2,
  Sparkles,
  Trash2,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import { SHOOTING_MODE_META } from '../data/presets';
import type { CapturedShot, ShotCritique } from '../types/photo';
import { analyzeSourcePixels } from '../utils/opticalAnalyzer';
import { isMobileTouchDevice, normalizeUploadedImage, saveImageToDevice } from '../utils/saveImageToDevice';

interface GalleryViewProps {
  shots: CapturedShot[];
  isOnline: boolean;
  onDeleteShot: (id: string) => void;
  onUpdateShotCritique: (id: string, critique: ShotCritique) => void;
  onSaveUploadedShot: (shot: CapturedShot) => void;
  onGoToViewfinder: () => void;
}

type CompareMode = 'before' | 'frame' | 'after';

function buildLocalOpticalCritique(imgEl: HTMLImageElement, shot: CapturedShot): ShotCritique {
  const target = { x: 50, y: 40, width: 40, height: 48, label: 'Центр' };
  const metrics = analyzeSourcePixels(imgEl, shot.mode, shot.guide, target, { horizonDeg: 0 });

  const noClearSubject =
    metrics?.subjectPresence === 'none' || metrics?.subjectPresence === 'empty-zone';

  // Compute balanced crop framing centered gently around strongest focal cluster
  const cx = metrics ? metrics.balanceX : 50;
  const cy = metrics ? metrics.balanceY : 45;
  const cropW = 78;
  const cropH = 78;
  const x = Math.max(2, Math.min(100 - cropW - 2, Math.round(cx - cropW * 0.48)));
  const y = Math.max(2, Math.min(100 - cropH - 2, Math.round(cy - cropH * 0.42)));

  const distractions: string[] = [];
  if (noClearSubject) {
    distractions.push('В центре кадра не обнаружен выраженный главный объект — основные детали находятся на фоне или по краям.');
  }
  if (metrics && metrics.highlightClipPct > 12) {
    distractions.push(`Яркие пересветы по краям кадра (${metrics.highlightClipPct}% пикселей).`);
  }
  if (metrics && metrics.shadowClipPct > 18) {
    distractions.push(`Глубокие провалы в тенях (${metrics.shadowClipPct}% кадра).`);
  }
  if (distractions.length === 0) {
    distractions.push('Явных пересветов и жёстких провалов по краям не обнаружено.');
  }

  const improvements = [
    metrics?.liveCompositionTip || 'Поместите главный объект ближе к точке третей и уберите лишнее по краям.',
    metrics?.liveLightingTip || 'Проверьте баланс экспозиции перед спуском затвора.',
  ];

  const strengths = noClearSubject
    ? ['Для полноценного разбора сюжета подключите интернет и нажмите «Разобрать с ИИ».']
    : [
        metrics && metrics.lightingStatus === 'optimal'
          ? 'Сбалансированная базовая яркость кадра без критических пересветов.'
          : `Выбран режим съёмки «${SHOOTING_MODE_META[shot.mode].label}».`,
      ];

  return {
    recommendedCrop: { x, y, width: cropW, height: cropH },
    cropReason: noClearSubject
      ? 'Офлайн-расчёт: явного объекта в центре не найдено, рамка смещена к наиболее контрастной области кадра.'
      : 'Офлайн-расчёт: более плотная обрезка приближает главный контрастный акцент к точкам третей и убирает лишнее по краям.',
    distractions,
    improvements,
    strengths,
    source: 'local',
  };
}

export const GalleryView: React.FC<GalleryViewProps> = ({
  shots,
  isOnline,
  onDeleteShot,
  onUpdateShotCritique,
  onSaveUploadedShot,
  onGoToViewfinder,
}) => {
  const [selectedShotId, setSelectedShotId] = useState<string | null>(null);
  const [compareMode, setCompareMode] = useState<CompareMode>('frame');
  const [isCritiquing, setIsCritiquing] = useState(false);
  const [critiqueError, setCritiqueError] = useState<string | null>(null);
  const [exportToast, setExportToast] = useState<string | null>(null);

  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const previewImgRef = useRef<HTMLImageElement | null>(null);
  const isMobile = isMobileTouchDevice();

  const selectedShot = shots.find((s) => s.id === selectedShotId) ?? null;

  const showExportFeedback = (msg: string) => {
    setExportToast(msg);
    window.setTimeout(() => setExportToast(null), 3500);
  };

  const openShot = (shot: CapturedShot) => {
    setSelectedShotId(shot.id);
    setCompareMode(shot.critique ? 'frame' : 'before');
    setCritiqueError(null);
  };

  const handleUploadForCritique = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      const normalizedDataUrl = await normalizeUploadedImage(reader.result, 1600, 0.88);
      const newShot: CapturedShot = {
        id: `upload-${Date.now()}`,
        dataUrl: normalizedDataUrl,
        createdAt: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
        mode: 'portrait',
        guide: 'thirds',
        poseName: null,
        aperture: '—',
        shutter: '—',
        iso: '—',
        note: 'Загруженное фото для разбора «До / После»',
      };
      onSaveUploadedShot(newShot);
      setSelectedShotId(newShot.id);
      setCompareMode('before');
      setCritiqueError(null);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRunCritique = async (shot: CapturedShot) => {
    setCritiqueError(null);

    if (!isOnline) {
      if (previewImgRef.current && previewImgRef.current.complete) {
        const localCritique = buildLocalOpticalCritique(previewImgRef.current, shot);
        onUpdateShotCritique(shot.id, localCritique);
        setCompareMode('frame');
      } else {
        setCritiqueError('Офлайн-разбор недоступен до полной загрузки изображения.');
      }
      return;
    }

    setIsCritiquing(true);
    try {
      // Compress/normalize image to JPEG base64 before sending to Gemini
      const img = previewImgRef.current;
      let base64 = shot.dataUrl.split(',')[1] || '';
      let mimeType = 'image/jpeg';

      if (img && img.naturalWidth > 0) {
        const maxW = 768;
        const scale = Math.min(1, maxW / img.naturalWidth);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const jpeg = canvas.toDataURL('image/jpeg', 0.82);
          base64 = jpeg.split(',')[1] || base64;
          mimeType = 'image/jpeg';
        }
      }

      const res = await fetch('/api/critique-shot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          mode: shot.mode,
        }),
      });

      if (res.status === 404) {
        setCritiqueError(
          'ИИ-разбор снимка доступен в полной версии с сервером. Съёмка, галерея и офлайн-подсказки работают.'
        );
        return;
      }

      const payload = await res.json();
      if (!res.ok) {
        setCritiqueError(payload?.error || 'Не удалось выполнить ИИ-разбор снимка.');
        return;
      }

      if (payload?.critique) {
        onUpdateShotCritique(shot.id, payload.critique as ShotCritique);
        setCompareMode('frame');
      }
    } catch {
      setCritiqueError('Ошибка соединения при разборе кадра. Попробуйте ещё раз.');
    } finally {
      setIsCritiquing(false);
    }
  };

  const handleDownloadOriginal = async (shot: CapturedShot) => {
    const result = await saveImageToDevice(shot.dataUrl, `kadrmaster-${shot.id}.jpg`, {
      preferNativeShare: true,
      title: 'Снимок из КадрМастер',
    });
    if (result === 'shared') {
      showExportFeedback('Выберите «Сохранить изображение» в системном меню телефона.');
    } else if (result === 'downloaded') {
      showExportFeedback('Снимок сохранён в Загрузки / фотогалерею устройства.');
    } else if (result === 'failed') {
      showExportFeedback('Не удалось сохранить файл. Попробуйте открыть снимок и сохранить повторно.');
    }
  };

  const handleDownloadCropped = async (shot: CapturedShot) => {
    if (!shot.critique || !previewImgRef.current || !previewImgRef.current.naturalWidth) {
      await handleDownloadOriginal(shot);
      return;
    }
    const img = previewImgRef.current;
    const { x, y, width, height } = shot.critique.recommendedCrop;
    const sx = Math.round((x / 100) * img.naturalWidth);
    const sy = Math.round((y / 100) * img.naturalHeight);
    const sw = Math.max(1, Math.round((width / 100) * img.naturalWidth));
    const sh = Math.max(1, Math.round((height / 100) * img.naturalHeight));

    const canvas = document.createElement('canvas');
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

    const croppedUrl = canvas.toDataURL('image/jpeg', 0.92);
    const result = await saveImageToDevice(croppedUrl, `kadrmaster-cropped-${shot.id}.jpg`, {
      preferNativeShare: true,
      title: 'Улучшенный кадр из КадрМастер',
    });
    if (result === 'shared') {
      showExportFeedback('Выберите «Сохранить изображение» в меню телефона.');
    } else if (result === 'downloaded') {
      showExportFeedback('Кроп JPG сохранён в Загрузки / фотогалерею.');
    } else if (result === 'failed') {
      showExportFeedback('Не удалось сохранить файл.');
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1320px] px-3.5 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-8">
        <div className="min-w-0">
          <p className="text-sm font-medium text-[#F2B705]">Локальный фотодневник и разбор</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-[#F4F4F5] sm:text-4xl">
            Сохранённые снимки и «До / После»
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#9A9AA6]">
            Откройте любой снимок или загрузите своё фото, чтобы получить оптимальную рамку кадрирования,
            список отвлекающих деталей и сохранить улучшенную версию в JPG.
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            className="inline-flex min-h-[44px] min-w-[145px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#26262C] bg-[#141418] px-3.5 text-sm font-medium text-[#F4F4F5] whitespace-nowrap transition hover:border-[#3A3A44] sm:min-w-0 sm:flex-initial sm:px-4"
          >
            <Upload className="h-4 w-4 shrink-0 text-[#F2B705]" />
            Загрузить на разбор
          </button>
          <input
            ref={uploadInputRef}
            type="file"
            accept="image/*"
            onChange={handleUploadForCritique}
            className="hidden"
          />

          <button
            type="button"
            onClick={onGoToViewfinder}
            className="inline-flex min-h-[44px] min-w-[145px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#F2B705] px-3.5 text-sm font-semibold text-[#0A0A0C] whitespace-nowrap transition hover:brightness-105 sm:min-w-0 sm:flex-initial sm:px-4"
          >
            <Camera className="h-4 w-4 shrink-0" />
            Сделать новый кадр
          </button>
        </div>
      </div>

      {shots.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#26262C] bg-[#141418] px-6 py-20 text-center">
          <Camera className="mb-4 h-10 w-10 text-[#9A9AA6]" />
          <h2 className="text-lg font-semibold text-[#F4F4F5]">Пока нет сохранённых кадров</h2>
          <p className="mt-2 max-w-md text-sm text-[#9A9AA6]">
            Сделайте кадр в видоискателе или загрузите готовое фото с устройства — приложение покажет
            оптимальный кроп «До / После» и даст конкретные правки.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#26262C] bg-[#0D0D11] px-5 text-sm font-medium text-[#F4F4F5]"
            >
              <Upload className="h-4 w-4 text-[#F2B705]" />
              Загрузить фото
            </button>
            <button
              type="button"
              onClick={onGoToViewfinder}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#F2B705] px-5 text-sm font-semibold text-[#0A0A0C]"
            >
              Перейти в видоискатель
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shots.map((shot) => (
            <article
              key={shot.id}
              className="group overflow-hidden rounded-2xl border border-[#26262C] bg-[#141418] transition hover:border-[#3A3A44]"
            >
              <button
                type="button"
                onClick={() => openShot(shot)}
                className="relative block aspect-[4/3] w-full overflow-hidden bg-[#0A0A0C] text-left"
              >
                <img
                  src={shot.dataUrl}
                  alt={`Учебный кадр — ${SHOOTING_MODE_META[shot.mode].label}`}
                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                />
                {shot.critique && (
                  <div className="absolute bottom-2.5 left-2.5 rounded-lg bg-[#0A0A0C]/85 px-2.5 py-1 text-[11px] font-medium text-[#10B981] backdrop-blur-sm">
                    Разбор «До / После» готов
                  </div>
                )}
              </button>

              <div className="p-4">
                <div className="flex items-center justify-between gap-2 text-xs text-[#9A9AA6]">
                  <span>
                    {SHOOTING_MODE_META[shot.mode].label}
                    {shot.poseName ? ` · ${shot.poseName}` : ''}
                  </span>
                  <span className="font-telemetry">{shot.createdAt}</span>
                </div>

                <div className="mt-2 font-telemetry text-xs text-[#F2B705]">
                  {shot.aperture} · {shot.shutter} · {shot.iso}
                </div>

                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#D4D4DC]">{shot.note}</p>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#26262C] pt-3">
                  <button
                    type="button"
                    onClick={() => openShot(shot)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold text-[#F2B705] hover:underline"
                  >
                    <Crop className="h-3.5 w-3.5" />
                    Разбор и кроп
                  </button>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void handleDownloadOriginal(shot)}
                      className="inline-flex min-h-[38px] items-center gap-1 text-xs font-medium text-[#D4D4DC] hover:text-[#F4F4F5]"
                      title="Сохранить в фотогалерею телефона"
                    >
                      {isMobile ? <Share2 className="h-3.5 w-3.5 text-[#F2B705]" /> : <Download className="h-3.5 w-3.5" />}
                      <span>В телефон</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteShot(shot.id)}
                      className="inline-flex min-h-[38px] items-center gap-1 text-xs font-medium text-[#9A9AA6] hover:text-[#FB7185]"
                      title="Удалить снимок"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Fullscreen Lightbox + Before / After Smart Crop & Critique Studio */}
      {selectedShot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2 backdrop-blur-sm sm:p-5"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedShotId(null)}
        >
          <div
            className="flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#26262C] bg-[#141418]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#26262C] px-3.5 py-3 sm:px-5 sm:py-3.5">
              <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5">
                <span className="text-sm font-semibold text-[#F4F4F5]">
                  Разбор кадра · {SHOOTING_MODE_META[selectedShot.mode].label}
                </span>
                <span className="font-telemetry text-xs text-[#F2B705]">
                  {selectedShot.aperture} · {selectedShot.shutter} · {selectedShot.iso}
                </span>
              </div>

              <div className="flex max-w-full items-center gap-2">
                {selectedShot.critique && (
                  <div className="no-scrollbar inline-flex max-w-full overflow-x-auto rounded-xl border border-[#26262C] bg-[#0A0A0C] p-0.5">
                    {(
                      [
                        { id: 'before', label: 'До' },
                        { id: 'frame', label: 'Рамка кропа' },
                        { id: 'after', label: 'После' },
                      ] as { id: CompareMode; label: string }[]
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setCompareMode(tab.id)}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition ${
                          compareMode === tab.id
                            ? 'bg-[#F2B705] text-[#0A0A0C]'
                            : 'text-[#9A9AA6] hover:text-[#F4F4F5]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedShotId(null)}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#9A9AA6] hover:bg-[#222229] hover:text-[#F4F4F5]"
                  aria-label="Закрыть просмотр"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Body: 2 columns on desktop */}
            <div className="grid flex-1 grid-cols-1 overflow-y-auto overflow-x-hidden lg:grid-cols-12">
              {/* Visual Preview Pane */}
              <div className="flex min-w-0 items-center justify-center bg-[#060608] p-3.5 sm:p-4 lg:col-span-7">
                {(() => {
                  const crop = selectedShot.critique?.recommendedCrop;
                  const showCroppedView = Boolean(crop && compareMode === 'after');
                  const showFrameOverlay = Boolean(crop && compareMode === 'frame');

                  return (
                    <div className="relative w-full max-w-2xl overflow-hidden rounded-xl border border-[#26262C] bg-[#0A0A0C]">
                      <div
                        className="relative w-full overflow-hidden"
                        style={
                          showCroppedView && crop
                            ? {
                                aspectRatio: `${crop.width} / ${crop.height}`,
                              }
                            : undefined
                        }
                      >
                        <img
                          ref={previewImgRef}
                          src={selectedShot.dataUrl}
                          alt="Разбор снимка"
                          className="block w-full select-none transition-all duration-300"
                          style={
                            showCroppedView && crop
                              ? {
                                  width: `${(100 / crop.width) * 100}%`,
                                  maxWidth: 'none',
                                  transform: `translate(-${crop.x}%, -${crop.y}%)`,
                                }
                              : undefined
                          }
                        />

                        {/* Recommended Crop Rectangle Overlay ("Рамка кропа") */}
                        {showFrameOverlay && crop && (
                          <svg
                            viewBox="0 0 100 100"
                            preserveAspectRatio="none"
                            className="pointer-events-none absolute inset-0 h-full w-full"
                            aria-hidden="true"
                          >
                            <defs>
                              <mask id="cropDimMask">
                                <rect x="0" y="0" width="100" height="100" fill="white" />
                                <rect
                                  x={crop.x}
                                  y={crop.y}
                                  width={crop.width}
                                  height={crop.height}
                                  fill="black"
                                />
                              </mask>
                            </defs>
                            {/* Dim outer excess margin */}
                            <rect
                              x="0"
                              y="0"
                              width="100"
                              height="100"
                              fill="rgba(0,0,0,0.62)"
                              mask="url(#cropDimMask)"
                            />
                            {/* Rule of thirds inside crop */}
                            <line
                              x1={crop.x + crop.width / 3}
                              y1={crop.y}
                              x2={crop.x + crop.width / 3}
                              y2={crop.y + crop.height}
                              stroke="rgba(255,255,255,0.35)"
                              strokeWidth="0.25"
                            />
                            <line
                              x1={crop.x + (crop.width * 2) / 3}
                              y1={crop.y}
                              x2={crop.x + (crop.width * 2) / 3}
                              y2={crop.y + crop.height}
                              stroke="rgba(255,255,255,0.35)"
                              strokeWidth="0.25"
                            />
                            <line
                              x1={crop.x}
                              y1={crop.y + crop.height / 3}
                              x2={crop.x + crop.width}
                              y2={crop.y + crop.height / 3}
                              stroke="rgba(255,255,255,0.35)"
                              strokeWidth="0.25"
                            />
                            <line
                              x1={crop.x}
                              y1={crop.y + (crop.height * 2) / 3}
                              x2={crop.x + crop.width}
                              y2={crop.y + (crop.height * 2) / 3}
                              stroke="rgba(255,255,255,0.35)"
                              strokeWidth="0.25"
                            />
                            {/* Golden crop border */}
                            <rect
                              x={crop.x}
                              y={crop.y}
                              width={crop.width}
                              height={crop.height}
                              fill="none"
                              stroke="#F2B705"
                              strokeWidth="0.6"
                            />
                          </svg>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Right Critique & Action Panel */}
              <div className="flex min-w-0 flex-col justify-between gap-5 border-t border-[#26262C] p-4 sm:p-5 lg:col-span-5 lg:border-t-0 lg:border-l">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-[#F4F4F5]">
                      {selectedShot.critique ? 'Рекомендации редактора' : 'Умный разбор «До / После»'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleRunCritique(selectedShot)}
                      disabled={isCritiquing}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#F2B705]/50 bg-[#F2B705]/15 px-3 text-xs font-semibold text-[#F2B705] transition hover:bg-[#F2B705]/25 disabled:opacity-50"
                    >
                      <Sparkles className={`h-3.5 w-3.5 ${isCritiquing ? 'animate-spin' : ''}`} />
                      {isCritiquing
                        ? 'Разбираю...'
                        : selectedShot.critique
                          ? 'Обновить разбор'
                          : isOnline
                            ? 'Разобрать с ИИ'
                            : 'Офлайн-разбор'}
                    </button>
                  </div>

                  {!isOnline && (
                    <div className="flex items-center gap-2 rounded-xl border border-[#26262C] bg-[#0D0D11] px-3 py-2 text-xs text-[#D4D4DC]">
                      <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#F2B705]" />
                      <span>Офлайн: доступен локальный оптический расчёт кропа.</span>
                    </div>
                  )}

                  {critiqueError && (
                    <div className="rounded-xl border border-[#E11D48]/35 bg-[#E11D48]/10 px-3 py-2 text-xs text-[#FCA5A5]">
                      {critiqueError}
                    </div>
                  )}

                  {!selectedShot.critique ? (
                    <div className="space-y-3 rounded-xl border border-[#26262C] bg-[#0D0D11] p-4 text-sm text-[#D4D4DC]">
                      <p className="leading-relaxed">
                        Нажмите <strong className="text-[#F4F4F5]">«Разобрать с ИИ»</strong>, чтобы получить
                        оптимальную рамку кадрирования, выявить отвлекающие детали на фоне и сравнить «До / После».
                      </p>
                      <p className="text-xs text-[#9A9AA6]">Заметка при съёмке: {selectedShot.aiSummary || selectedShot.note}</p>
                    </div>
                  ) : (
                    <div className="space-y-4 text-[13px]">
                      {/* Crop explanation */}
                      <div className="rounded-xl border border-[#F2B705]/30 bg-[#0D0D11] p-3.5">
                        <div className="flex items-center justify-between text-xs font-semibold text-[#F2B705]">
                          <span>Рекомендуемый кроп</span>
                          <span className="font-telemetry text-[#9A9AA6]">
                            {Math.round(selectedShot.critique.recommendedCrop.width)}% ×{' '}
                            {Math.round(selectedShot.critique.recommendedCrop.height)}%
                          </span>
                        </div>
                        <p className="mt-1.5 leading-relaxed text-[#D4D4DC]">{selectedShot.critique.cropReason}</p>
                      </div>

                      {/* Strengths */}
                      {selectedShot.critique.strengths.length > 0 && (
                        <div>
                          <div className="mb-1.5 text-xs font-semibold text-[#10B981]">Что получилось отлично</div>
                          <ul className="space-y-1.5 text-[#D4D4DC]">
                            {selectedShot.critique.strengths.map((s, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]" />
                                <span>{s}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Background distractions */}
                      {selectedShot.critique.distractions.length > 0 && (
                        <div>
                          <div className="mb-1.5 text-xs font-semibold text-[#F2B705]">Фон и края кадра</div>
                          <ul className="space-y-1.5 text-[#D4D4DC]">
                            {selectedShot.critique.distractions.map((d, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F2B705]" />
                                <span>{d}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Actionable improvements */}
                      {selectedShot.critique.improvements.length > 0 && (
                        <div>
                          <div className="mb-1.5 text-xs font-semibold text-[#F4F4F5]">
                            Что улучшить в следующем дубле
                          </div>
                          <ul className="space-y-1.5 text-[#D4D4DC]">
                            {selectedShot.critique.improvements.map((imp, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <span className="font-telemetry text-xs text-[#F2B705]">0{i + 1}.</span>
                                <span>{imp}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Download Actions */}
                <div className="flex flex-wrap gap-2.5 border-t border-[#26262C] pt-4">
                  {selectedShot.critique && (
                    <button
                      type="button"
                      onClick={() => handleDownloadCropped(selectedShot)}
                      className="inline-flex min-h-[44px] min-w-[140px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#F2B705] px-3.5 text-xs font-semibold text-[#0A0A0C] whitespace-nowrap transition hover:brightness-105"
                    >
                      <Crop className="h-4 w-4 shrink-0" />
                      Скачать с кропом JPG
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleDownloadOriginal(selectedShot)}
                    className={`inline-flex min-h-[44px] min-w-[140px] flex-1 items-center justify-center gap-2 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap transition ${
                      selectedShot.critique
                        ? 'border border-[#26262C] bg-[#0D0D11] text-[#F4F4F5] hover:border-[#3A3A44]'
                        : 'bg-[#F2B705] text-[#0A0A0C] hover:brightness-105'
                    }`}
                  >
                    {isMobile ? <Share2 className="h-4 w-4 shrink-0" /> : <Download className="h-4 w-4 shrink-0" />}
                    {isMobile ? 'В фотогалерею телефона' : 'Скачать оригинал'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Export confirmation toast */}
      {exportToast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-[60] flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-xl border border-[#10B981]/45 bg-[#0A0A0C]/95 px-4 py-2.5 text-xs font-medium text-[#F4F4F5] shadow-xl backdrop-blur-md md:bottom-6"
        >
          <Check className="h-4 w-4 shrink-0 text-[#10B981]" />
          <span>{exportToast}</span>
        </div>
      )}
    </div>
  );
};
